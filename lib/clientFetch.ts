/** Fetch helpers for the browser. The server only accepts JSON, see lib/local.ts. */

export class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
    public setupUrl?: string
  ) {
    super(message);
    this.name = 'RequestError';
  }
}

async function toError(res: Response): Promise<RequestError> {
  let message = `The request failed (${res.status}).`;
  let setupUrl: string | undefined;
  try {
    const body = (await res.json()) as { error?: unknown; setupUrl?: unknown };
    if (typeof body.error === 'string' && body.error) message = body.error;
    if (typeof body.setupUrl === 'string') setupUrl = body.setupUrl;
  } catch {
    /* no JSON body */
  }
  return new RequestError(message, res.status, setupUrl);
}

async function send(url: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store', ...init });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new RequestError('Rey is not answering. Is the terminal window with Rey still open?', 0);
  }
  if (!res.ok) throw await toError(res);
  return res;
}

function jsonInit(method: 'POST' | 'PATCH', body: unknown, signal?: AbortSignal): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
    signal,
  };
}

/** GET. Null when there is nothing yet (204). */
export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  const res = await send(url, { signal });
  return res.status === 204 ? null : ((await res.json()) as T);
}

/** POST. Null when there is nothing yet (204). */
export async function postJsonOrNull<T>(
  url: string,
  body?: unknown,
  signal?: AbortSignal
): Promise<T | null> {
  const res = await send(url, jsonInit('POST', body, signal));
  return res.status === 204 ? null : ((await res.json()) as T);
}

export async function postJson<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const data = await postJsonOrNull<T>(url, body, signal);
  if (data === null) throw new RequestError('The answer was empty.', 204);
  return data;
}

export async function patchJson<T>(url: string, body?: unknown): Promise<T> {
  const res = await send(url, jsonInit('PATCH', body));
  return (await res.json()) as T;
}

/** POST whose answer is read as a stream. */
export async function postStream(url: string, body: unknown, signal?: AbortSignal): Promise<Response> {
  return send(url, jsonInit('POST', body, signal));
}

export interface UiError {
  message: string;
  setupUrl?: string;
}

export function toUiError(e: unknown): UiError {
  if (e instanceof RequestError) return { message: e.message, setupUrl: e.setupUrl };
  return { message: e instanceof Error ? e.message : String(e) };
}
