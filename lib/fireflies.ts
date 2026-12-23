import { memoryMap } from './cache';
import { askClaudeJson } from './claude';
import { getConfig, isSampleMode, redact, ServiceNotConnectedError } from './config';
import { isObject, isStringArray } from './json';
import { firstNameOf, sellerIntro, type SellerProfile } from './profile';
import { MATERIAL_NOTE } from './promptContext';
import { sampleTranscript, sampleTranscripts } from './sample/fireflies';

/** Meeting recordings from Fireflies. Optional: without a key, Rey works without them. */

const ENDPOINT = 'https://api.fireflies.ai/graphql';

export interface FirefliesSummary {
  overview?: string | null;
  short_summary?: string | null;
  bullet_gist?: string | null;
  keywords?: string[] | null;
  action_items?: string | null;
}

export interface FirefliesTranscript {
  id: string;
  title: string;
  dateString: string;
  /** Minutes. Null while Fireflies is still processing the audio. */
  duration: number | null;
  participants: string[];
  organizer_email: string | null;
  host_email: string | null;
  summary: FirefliesSummary | null;
}

export interface FirefliesSentence {
  text: string;
  speaker_name: string | null;
  start_time: number | null;
}

export interface TranscriptDetail extends FirefliesTranscript {
  sentences: FirefliesSentence[];
}

interface GqlResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

async function gql<T>(apiKey: string, query: string, variables?: Record<string, unknown>): Promise<T> {
  if (isSampleMode()) throw new Error('Fireflies is not used with sample data.');
  return send(apiKey, query, variables);
}

/** Without the check above, because a key can be checked in Settings while the sample data is on. */
async function send<T>(apiKey: string, query: string, variables?: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    throw new Error('Fireflies could not be reached. Check your internet connection and try again.');
  }

  let json: GqlResponse<T> = {};
  try {
    json = JSON.parse(await res.text()) as GqlResponse<T>;
  } catch {
    /* handled below: no data */
  }
  if (res.status === 401 || res.status === 403) {
    throw new Error('Fireflies did not accept the API key. Enter a valid one in Settings.');
  }
  if (json.errors && json.errors.length > 0) {
    throw new Error(`Fireflies: ${redact(json.errors.map(e => e.message).join('; ')).slice(0, 300)}`);
  }
  if (!json.data) throw new Error(`Fireflies answered without data (HTTP ${res.status}).`);
  return json.data;
}

function requireKey(): string {
  const key = getConfig().fireflies?.apiKey;
  if (!key) throw new ServiceNotConnectedError('fireflies');
  return key;
}

/** Check a key by asking whose it is. */
export async function checkFirefliesKey(apiKey: string): Promise<{ name: string; email: string }> {
  const data = await send<{ user: { name?: string | null; email?: string | null } | null }>(
    apiKey,
    'query { user { name email } }'
  );
  if (!data.user) throw new Error('Fireflies did not accept the API key.');
  return { name: data.user.name || '', email: data.user.email || '' };
}

const FIELDS = `
  id
  title
  dateString
  duration
  participants
  organizer_email
  host_email
  summary {
    overview
    short_summary
    bullet_gist
    keywords
    action_items
  }
`;

const LIST_QUERY = `
  query Transcripts($limit: Int) {
    transcripts(limit: $limit) { ${FIELDS} }
  }
`;

const DETAIL_QUERY = `
  query Transcript($id: String!) {
    transcript(id: $id) {
      ${FIELDS}
      sentences { text speaker_name start_time }
    }
  }
`;

/** Ten minutes: a recording from this morning should show up the same day. */
const LIST_TTL_MS = 10 * 60 * 1000;

export async function fetchRecentTranscripts(
  limit = 50,
  options: { refresh?: boolean } = {}
): Promise<FirefliesTranscript[]> {
  if (isSampleMode()) return sampleTranscripts();
  const cache = memoryMap<{ data: FirefliesTranscript[]; ts: number }>('fireflies-list');
  const hit = cache.get('list');
  if (!options.refresh && hit && Date.now() - hit.ts < LIST_TTL_MS) return hit.data;
  const data = await gql<{ transcripts: FirefliesTranscript[] | null }>(requireKey(), LIST_QUERY, { limit });
  const entry = { data: data.transcripts ?? [], ts: Date.now() };
  cache.set('list', entry);
  return entry.data;
}

export async function getTranscript(id: string): Promise<TranscriptDetail> {
  if (isSampleMode()) return sampleTranscript(id);
  const cache = memoryMap<TranscriptDetail>('fireflies-detail');
  const hit = cache.get(id);
  if (hit) return hit;
  const data = await gql<{ transcript: TranscriptDetail | null }>(requireKey(), DETAIL_QUERY, { id });
  if (!data.transcript) throw new Error('Fireflies has no such recording.');
  // An unfinished recording has no text yet and must not be remembered that way.
  if (isTranscriptReady(data.transcript)) cache.set(id, data.transcript);
  return data.transcript;
}

/**
 * Fireflies lists a recording before it has finished processing it. Title,
 * date and participants are there, the text isn't, and there is nothing to
 * write a recap from.
 */
export function isTranscriptReady(t: Pick<TranscriptDetail, 'sentences' | 'summary'>): boolean {
  if (Array.isArray(t.sentences) && t.sentences.length > 0) return true;
  const s = t.summary;
  return Boolean(s && (s.overview || s.short_summary || s.bullet_gist));
}

/**
 * A short string that changes when a recording is added or finishes
 * processing. The meetings page polls it to know when to refresh.
 */
export function computeTranscriptsSignature(
  list: Array<{ id: string; duration: number | null }>
): string {
  return list.map(t => `${t.id}:${t.duration ?? 0}`).join('|');
}

/**
 * The beginning and the end of a transcript, for a prompt.
 *
 * The end matters as much as the beginning: that is where next steps are
 * agreed. The gap in a long call is marked, so the model doesn't take it for
 * the end of the recording. A short transcript comes back whole.
 */
export function buildTranscriptExcerpt(
  sentences: FirefliesSentence[],
  opts: { headSentences: number; tailSentences: number; charCap: number }
): string {
  const line = (s: FirefliesSentence) => (s.speaker_name ? `${s.speaker_name}: ${s.text}` : s.text);

  const whole = sentences.map(line).join('\n');
  if (whole.length <= opts.charCap && sentences.length <= opts.headSentences + opts.tailSentences) {
    return whole;
  }

  const head = sentences.slice(0, opts.headSentences).map(line).join('\n');
  const tail = sentences.slice(-opts.tailSentences).map(line).join('\n');
  const marker =
    '\n\n[... part of the middle of the call left out here for length. The lines below are the actual end of the recording ...]\n\n';
  // 60% of the space for the beginning, the rest for the end.
  const headBudget = Math.floor(opts.charCap * 0.6);
  const tailBudget = Math.max(0, opts.charCap - headBudget - marker.length);
  return head.slice(0, headBudget) + marker + tail.slice(-tailBudget);
}

/**
 * Recordings in which this email address took part. Empty without Fireflies or
 * when it can't be reached, so a lead page never fails because of it.
 */
export async function findTranscriptsForContactEmail(email: string): Promise<FirefliesTranscript[]> {
  if (!email || !getConfig().fireflies) return [];
  const wanted = email.toLowerCase();
  try {
    const all = await fetchRecentTranscripts();
    return all.filter(t => (t.participants || []).some(p => p.toLowerCase() === wanted));
  } catch {
    return [];
  }
}

/** Words that say nothing about what a meeting was about. */
const TITLE_STOP_WORDS = [
  'call', 'with', 'and', 'the', 'for', 'meeting', 'sync', 'session', 'intro', 'follow', 'weekly', 'team',
];

function titleWords(title: string, exclude: string[]): string[] {
  const { profile } = getConfig();
  const split = (s: string) => s.toLowerCase().split(/[\s\-/,()&+|:]+/);
  const skip = new Set([
    ...TITLE_STOP_WORDS,
    ...split(profile.company),
    ...split(profile.name),
    ...exclude.flatMap(split),
  ]);
  return split(title).filter(w => w.length >= 3 && !skip.has(w));
}

/**
 * Past recordings with a similar title: for an upcoming "Acme product demo",
 * other product demos.
 */
export async function findSimilarMeetingsByTitle(
  upcomingTitle: string,
  options: { excludeIds?: Set<string>; excludeWords?: string[]; limit?: number } = {}
): Promise<FirefliesTranscript[]> {
  const words = titleWords(upcomingTitle, options.excludeWords ?? []);
  if (words.length === 0 || !getConfig().fireflies) return [];
  try {
    const all = await fetchRecentTranscripts();
    const time = (t: FirefliesTranscript) => Date.parse(t.dateString || '') || 0;
    return all
      .filter(t => !options.excludeIds?.has(t.id))
      .map(t => {
        const title = (t.title || '').toLowerCase();
        return { t, score: words.filter(w => title.includes(w)).length };
      })
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score || time(b.t) - time(a.t))
      .slice(0, options.limit ?? 4)
      .map(s => s.t);
  } catch {
    return [];
  }
}

// ----- Action items -----

export interface ExtractedActions {
  /** What the user promised. */
  mine: string[];
  /** What the customer's side promised. */
  lead: string[];
  /** Questions that stayed open. */
  questions: string[];
}

function actionsPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You extract action items from the transcript of a sales call between ${sellerIntro(p)} and one or more people on the customer's side.

${MATERIAL_NOTE}

The transcript can be in any language. Output JSON exactly:
{
  "mine": [string],       // what ${me} promised to do, in English
  "lead": [string],       // what the customer's side promised to do, in English
  "questions": [string]   // questions that stayed open, in English
}

Rules:
- Each item: one short imperative or factual sentence, at most 15 words.
- Empty array if there are none of that kind.
- Don't make anything up. If the transcript is too short to extract anything, return three empty arrays.

Output ONLY valid JSON. No markdown fences.`;
}

function validateActions(x: unknown): x is ExtractedActions {
  return isObject(x) && isStringArray(x.mine) && isStringArray(x.lead) && isStringArray(x.questions);
}

export async function extractActionItems(transcriptId: string): Promise<ExtractedActions> {
  const cache = memoryMap<ExtractedActions>('call-actions');
  const hit = cache.get(transcriptId);
  if (hit) return hit;

  const t = await getTranscript(transcriptId);
  const { data } = await askClaudeJson(
    {
      feature: 'call-actions',
      subject: transcriptId,
      system: actionsPrompt(getConfig().profile),
      user: [
        `Title: ${t.title}`,
        `Date: ${t.dateString}`,
        `Participants: ${(t.participants || []).join(', ')}`,
        '',
        'TRANSCRIPT:',
        buildTranscriptExcerpt(t.sentences ?? [], { headSentences: 180, tailSentences: 120, charCap: 24_000 }),
      ].join('\n'),
      effort: 'low',
    },
    validateActions
  );
  cache.set(transcriptId, data);
  return data;
}
