import Anthropic from '@anthropic-ai/sdk';
import { NotConfiguredError, redact, ServiceNotConnectedError } from './config';
import { HubSpotError } from './hubspot';
import { isObject } from './json';

export interface FriendlyError {
  status: number;
  message: string;
  /** Set when the setup page is where the problem gets fixed. */
  setupUrl?: string;
}

/** Turn whatever went wrong into one plain sentence. Never contains a key. */
export function friendlyError(e: unknown): FriendlyError {
  if (e instanceof NotConfiguredError) {
    return { status: 409, message: e.message, setupUrl: '/setup' };
  }
  if (e instanceof ServiceNotConnectedError) {
    return { status: 409, message: e.message, setupUrl: '/setup#optional' };
  }
  if (e instanceof HubSpotError) return hubSpotMessage(e);
  if (e instanceof Anthropic.APIError) return claudeMessage(e);
  if (e instanceof Anthropic.AnthropicError) {
    return { status: 502, message: 'The answer from Claude broke off. Try again.' };
  }
  const text = e instanceof Error ? e.message : String(e);
  return { status: 500, message: redact(text) || 'Something went wrong.' };
}

function hubSpotMessage(e: HubSpotError): FriendlyError {
  if (e.status === 401) {
    return {
      status: 502,
      message: 'HubSpot did not accept the key. It may have been rotated or deleted. Enter a new one in Settings.',
      setupUrl: '/setup#hubspot',
    };
  }
  if (e.status === 403) {
    const scopes = e.missingScopes;
    return {
      status: 502,
      message:
        scopes.length > 0
          ? `Your HubSpot key is missing a permission. Add one of these scopes to it: ${scopes.join(', ')}.`
          : 'HubSpot refused the request. Your key is probably missing a permission; the README lists the scopes Rey needs.',
      setupUrl: '/setup#hubspot',
    };
  }
  if (e.status === 404) {
    return { status: 404, message: 'HubSpot has no such record, or your key may not see it.' };
  }
  if (e.status === 429) {
    return { status: 429, message: 'HubSpot is limiting requests right now. Wait a few seconds and try again.' };
  }
  if (e.status >= 500) {
    return { status: 502, message: 'HubSpot has a problem right now. Try again in a minute.' };
  }
  return { status: 502, message: redact(e.message) };
}

function claudeMessage(e: InstanceType<typeof Anthropic.APIError>): FriendlyError {
  if (e instanceof Anthropic.AuthenticationError) {
    return {
      status: 502,
      message: 'Claude did not accept the API key. Enter a valid one in Settings.',
      setupUrl: '/setup#claude',
    };
  }
  if (e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError) {
    return {
      status: 502,
      message: 'Your Claude API key has no access to the chosen model. Pick another model in Settings.',
      setupUrl: '/setup#claude',
    };
  }
  if (e instanceof Anthropic.RateLimitError) {
    return {
      status: 429,
      message: 'Your Claude account has reached its rate limit. Wait a minute and try again.',
    };
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return { status: 502, message: 'Claude could not be reached. Check your internet connection and try again.' };
  }
  // An error in the middle of an answer comes without a status.
  if (e.status === undefined || e.status >= 500) {
    return { status: 502, message: 'Claude is overloaded or has a problem right now. Try again in a minute.' };
  }
  if (/credit balance/i.test(e.message)) {
    return {
      status: 502,
      message: 'Your Claude account has run out of credit. Top it up in the Claude Console, then try again.',
    };
  }
  if (/web.?search/i.test(e.message) && /enabled|disabled/i.test(e.message)) {
    return {
      status: 502,
      message:
        'Web search is switched off in your Claude account. An administrator can switch it on in the Claude Console, under Settings and then Capabilities.',
    };
  }
  if (/retention/i.test(e.message)) {
    return {
      status: 502,
      message:
        'The chosen Claude model needs an account that keeps data for 30 days. With zero data retention, choose Claude Opus 5.5 in Settings.',
      setupUrl: '/setup#claude',
    };
  }
  const detail = isObject(e.error) && isObject(e.error.error) ? e.error.error.message : null;
  const reason = typeof detail === 'string' ? detail : e.message;
  return { status: 502, message: `Claude rejected the request: ${redact(reason).slice(0, 400)}` };
}
