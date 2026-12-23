import { NextResponse, type NextRequest } from 'next/server';
import { withPresentSettings } from './cache';
import { getConfig, logError, type AppConfig } from './config';
import { friendlyError } from './errors';
import { checkLocalRequest } from './local';

/**
 * Every API route goes through one of these two wrappers. They repeat the
 * local-only check of proxy.ts, so a route stays protected even if that is ever
 * skipped, and turn errors into a plain message without keys.
 */

interface RouteContext<P> {
  params: Promise<P>;
}

type Handler<P> = (
  req: NextRequest,
  args: { params: P; config: AppConfig }
) => Promise<Response> | Response;

export function errorResponse(e: unknown, scope: string): Response {
  const { status, message, setupUrl } = friendlyError(e);
  // A missing setup or an optional key isn't worth a line in the log.
  if (status !== 409) logError(scope, e);
  return NextResponse.json({ error: message, ...(setupUrl ? { setupUrl } : {}) }, { status });
}

function guard(req: NextRequest): Response | null {
  const check = checkLocalRequest(req.method, req.headers, true);
  return check.ok ? null : NextResponse.json({ error: check.message }, { status: check.status });
}

/** A route that needs complete settings. Answers 409 when they are missing. */
export function apiRoute<P = Record<string, string>>(scope: string, handler: Handler<P>) {
  return async (req: NextRequest, ctx: RouteContext<P>): Promise<Response> => {
    const blocked = guard(req);
    if (blocked) return blocked;
    try {
      return await withPresentSettings(async () => handler(req, { params: await ctx.params, config: getConfig() }));
    } catch (e) {
      return errorResponse(e, scope);
    }
  };
}

/** A route of the setup page, which has to work before anything is configured. */
export function setupRoute(scope: string, handler: (req: NextRequest) => Promise<Response> | Response) {
  return async (req: NextRequest): Promise<Response> => {
    const blocked = guard(req);
    if (blocked) return blocked;
    try {
      return await handler(req);
    } catch (e) {
      return errorResponse(e, scope);
    }
  };
}

/** Request body as an object. Anything else counts as empty. */
export async function readJson(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await req.json();
    return body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function badRequest(message: string): Response {
  return NextResponse.json({ error: message }, { status: 400 });
}
