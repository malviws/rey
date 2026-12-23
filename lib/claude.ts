import { createHash } from 'crypto';
import Anthropic from '@anthropic-ai/sdk';
import type {
  BetaMessage,
  BetaMessageParam,
  MessageCreateParamsStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { memoryMap } from './cache';
import { getConfig, isSampleMode } from './config';
import { CLAUDE_MODELS, findModel, type ClaudeModel } from './claudeModels';
import { AnswerFormatError, parseJsonOutput } from './json';
import { sampleAnswer, type SampleFeature } from './sample/answers';

/**
 * The one place that talks to the Claude API (Ask Rey's tool loop in
 * lib/askRey.ts uses the same client and request settings).
 *
 * About the request settings: the models on offer always think before they
 * answer, and that thinking counts toward max_tokens, so the limits here are
 * far above the length of any answer. How much they think is set with `effort`.
 */

let cachedClient: { apiKey: string; client: Anthropic } | null = null;

/**
 * The address and the key are set explicitly, so Claude settings that other
 * tools have left in this computer's environment play no part.
 */
function newClient(apiKey: string, options: { maxRetries?: number; timeout?: number } = {}): Anthropic {
  return new Anthropic({
    apiKey,
    authToken: null,
    baseURL: 'https://api.anthropic.com',
    fetchOptions: { cache: 'no-store' },
    ...options,
  });
}

export function getClaude(): Anthropic {
  if (isSampleMode()) throw new Error('Claude is not used with sample data.');
  const { apiKey } = getConfig().claude;
  if (cachedClient?.apiKey !== apiKey) {
    cachedClient = { apiKey, client: newClient(apiKey) };
  }
  return cachedClient.client;
}

export type Effort = 'low' | 'medium' | 'high';

/**
 * Settings that go into every request. With `fallbacks`, a request declined by
 * a safety classifier is re-run on another model within the same call. The
 * installed SDK passes the field through but doesn't have a type for it yet.
 */
export function requestSettings(effort: Effort): Record<string, unknown> {
  const { model } = getConfig().claude;
  const withFallbacks = findModel(model)?.fallbacks ?? false;
  return {
    model,
    output_config: { effort },
    ...(withFallbacks
      ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }
      : {}),
  };
}

export interface Usage {
  input_tokens: number;
  output_tokens: number;
}

export const NO_USAGE: Usage = { input_tokens: 0, output_tokens: 0 };

/** Claude answered, but not with something usable. The message is shown as is. */
export class ClaudeAnswerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClaudeAnswerError';
  }
}

/**
 * True if an answer had begun and then broke off, or came with a tool input
 * that can't be read. The SDK repeats requests that get no answer at all, but
 * not these.
 */
export function brokeOff(e: unknown): boolean {
  if (e instanceof Anthropic.APIConnectionError || e instanceof Anthropic.APIUserAbortError) return false;
  // An error reported in the middle of an answer has no HTTP status.
  if (e instanceof Anthropic.APIError) return e.status === undefined;
  return e instanceof Anthropic.AnthropicError;
}

/** Throws unless the answer is complete. */
export function assertComplete(res: Pick<BetaMessage, 'stop_reason'>): void {
  switch (res.stop_reason as string | null) {
    case 'refusal':
      throw new ClaudeAnswerError('Claude declined to answer this request. Try again, or change the input.');
    case 'max_tokens':
      throw new ClaudeAnswerError('The answer ran out of room before it was finished. Try again.');
    case 'model_context_window_exceeded':
      throw new ClaudeAnswerError('There is too much material for one request.');
    case 'pause_turn':
      throw new ClaudeAnswerError('The research took too long and was stopped. Try again.');
  }
}

/**
 * The text of the answer. Text written before a tool call is a progress note,
 * so only what follows the last tool block counts.
 */
function answerText(res: BetaMessage): string {
  let text = '';
  for (const block of res.content) {
    if (block.type === 'text') text += block.text;
    else if (block.type !== 'thinking' && block.type !== 'redacted_thinking') text = '';
  }
  return text.trim();
}

interface AskOptions {
  /** Which sample answer to use when Rey runs on sample data. */
  feature: SampleFeature;
  /** The record the question is about, for example a lead ID. */
  subject?: string;
  /** Instructions. Stable per feature and profile, so they are cached. */
  system: string;
  /** Everything that differs from call to call. */
  user: string;
  effort?: Effort;
  maxTokens?: number;
  /** Lets Claude search the web, at most this many times. */
  webSearches?: number;
}

/** Streamed only to keep long answers from running into a timeout. One that breaks off is asked for once more. */
async function send(client: Anthropic, params: MessageCreateParamsStreaming): Promise<BetaMessage> {
  try {
    return await client.beta.messages.stream(params).finalMessage();
  } catch (e) {
    if (!brokeOff(e)) throw e;
    return client.beta.messages.stream(params).finalMessage();
  }
}

/** How often a paused web-research turn is picked up again. */
const MAX_RESUMES = 5;

async function ask(opts: AskOptions): Promise<{ text: string; usage: Usage }> {
  const client = getClaude();
  const messages: BetaMessageParam[] = [{ role: 'user', content: opts.user }];
  const usage: Usage = { ...NO_USAGE };
  let container: string | undefined;

  for (let resumes = 0; ; resumes++) {
    const params = {
      ...requestSettings(opts.effort ?? 'medium'),
      max_tokens: opts.maxTokens ?? 32_000,
      system: [{ type: 'text', text: opts.system, cache_control: { type: 'ephemeral' } }],
      messages,
      ...(opts.webSearches
        ? {
            tools: [
              {
                type: 'web_search_20260318',
                name: 'web_search',
                max_uses: opts.webSearches,
                ...(findModel(getConfig().claude.model)?.directSearch ? { allowed_callers: ['direct'] } : {}),
              },
            ],
          }
        : {}),
      ...(container ? { container } : {}),
    } as unknown as MessageCreateParamsStreaming;

    const res = await send(client, params);
    usage.input_tokens +=
      res.usage.input_tokens +
      (res.usage.cache_read_input_tokens ?? 0) +
      (res.usage.cache_creation_input_tokens ?? 0);
    usage.output_tokens += res.usage.output_tokens;

    if (res.stop_reason === 'pause_turn' && resumes < MAX_RESUMES) {
      // The API paused a long research turn. Sending its answer back unchanged,
      // with no new user message, lets it carry on where it stopped.
      messages.push({ role: 'assistant', content: res.content as BetaMessageParam['content'] });
      container = res.container?.id ?? container;
      continue;
    }
    assertComplete(res);
    return { text: answerText(res), usage };
  }
}

const SAMPLE_DELAY_MS = 350;

/**
 * Ask for a JSON answer and check its shape. An answer that can't be read is
 * asked for once more before the error reaches the user.
 */
export async function askClaudeJson<T>(
  opts: AskOptions,
  validate: (x: unknown) => x is T
): Promise<{ data: T; usage: Usage }> {
  if (isSampleMode()) {
    await new Promise(r => setTimeout(r, SAMPLE_DELAY_MS));
    const text = JSON.stringify(sampleAnswer(opts.feature, opts.subject));
    return { data: parseJsonOutput(text, validate), usage: { ...NO_USAGE } };
  }

  // The same question asked twice at once, by a double click or a page opened
  // in two tabs, is sent and paid for once.
  const running = memoryMap<Promise<{ data: unknown; usage: Usage }>>('claude-running');
  const key = createHash('sha256').update(JSON.stringify(opts)).digest('hex');
  const hit = running.get(key);
  if (hit) return hit as Promise<{ data: T; usage: Usage }>;
  const answer = askWithRetry(opts, validate).finally(() => running.delete(key));
  running.set(key, answer);
  return answer;
}

/** One question, asked a second time if the answer isn't in the agreed format. */
async function askWithRetry<T>(
  opts: AskOptions,
  validate: (x: unknown) => x is T
): Promise<{ data: T; usage: Usage }> {
  const first = await ask(opts);
  try {
    return { data: parseJsonOutput(first.text, validate), usage: first.usage };
  } catch (e) {
    if (!(e instanceof AnswerFormatError)) throw e;
    const second = await ask(opts);
    return {
      data: parseJsonOutput(second.text, validate),
      usage: {
        input_tokens: first.usage.input_tokens + second.usage.input_tokens,
        output_tokens: first.usage.output_tokens + second.usage.output_tokens,
      },
    };
  }
}

/**
 * Check a key by listing the models it may use. This request is free.
 * Returns the offered models that the key has access to.
 */
export async function checkClaudeKey(apiKey: string): Promise<ClaudeModel[]> {
  const client = newClient(apiKey, { maxRetries: 1, timeout: 20_000 });
  const available = new Set<string>();
  for await (const model of client.models.list({ limit: 100 })) available.add(model.id);
  return CLAUDE_MODELS.filter(m => available.has(m.id));
}
