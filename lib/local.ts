/**
 * Rey has no login, so it only answers requests from this computer.
 *
 * The servers bind to 127.0.0.1. These checks add what binding alone can't do:
 * they stop a website open in the same browser from sending requests to Rey
 * (Origin and content type), from loading anything from it (Sec-Fetch-Site and
 * Sec-Purpose) and from reaching it through a domain that points at 127.0.0.1
 * (Host).
 *
 * Used by proxy.ts for every request, and again by the route wrapper in lib/api.ts.
 */

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

export interface RequestHeaders {
  get(name: string): string | null;
}

export type LocalCheck = { ok: true } | { ok: false; status: 403 | 415; message: string };

function parseHost(host: string | null): URL | null {
  if (!host || /[\s/\\@?#]/.test(host)) return null;
  try {
    return new URL(`http://${host}`);
  } catch {
    return null;
  }
}

export function isLocalHost(host: string | null): boolean {
  const url = parseHost(host);
  return url !== null && LOCAL_HOSTNAMES.has(url.hostname);
}

/** The Origin must be local and the very address Rey itself was opened at. */
function isOwnOrigin(origin: string, host: string | null): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false; // "null" and other opaque origins
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (!LOCAL_HOSTNAMES.has(url.hostname)) return false;
  return url.host === parseHost(host)?.host;
}

export function checkLocalRequest(
  method: string,
  headers: RequestHeaders,
  isApi: boolean
): LocalCheck {
  const host = headers.get('host');
  if (!isLocalHost(host)) {
    return { ok: false, status: 403, message: 'Rey only answers requests from this computer.' };
  }
  const site = headers.get('sec-fetch-site');
  if (method === 'GET' || method === 'HEAD') {
    // A link on another website may open Rey. Loading something from it, for
    // example as an image, is refused. So is loading a page in advance, which
    // another website can ask the browser for without anyone seeing it. Old
    // browsers don't send these headers.
    const foreign = site === 'cross-site' || site === 'same-site';
    const opensPage = headers.get('sec-fetch-mode') === 'navigate' && headers.get('sec-fetch-dest') === 'document';
    const inAdvance = headers.get('sec-purpose')?.startsWith('prefetch');
    if ((foreign && !opensPage) || inAdvance) {
      return { ok: false, status: 403, message: 'Rey does not accept requests from other websites.' };
    }
    return { ok: true };
  }

  const origin = headers.get('origin');
  if (
    (origin !== null && !isOwnOrigin(origin, host)) ||
    (site !== null && site !== 'same-origin' && site !== 'none')
  ) {
    return { ok: false, status: 403, message: 'Rey does not accept requests from other websites.' };
  }
  if (!isApi) return { ok: true };

  const type = (headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') {
    return {
      ok: false,
      status: 415,
      message: 'This request needs the content type application/json.',
    };
  }
  return { ok: true };
}
