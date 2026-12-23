import { NextResponse, type NextRequest } from 'next/server';
import { checkLocalRequest } from '@/lib/local';

/**
 * First gate for every request: local addresses only, and nothing that changes
 * something may come from another website. The API routes repeat the check, see
 * lib/api.ts.
 */
export function middleware(req: NextRequest) {
  const isApi = req.nextUrl.pathname.startsWith('/api/');
  const check = checkLocalRequest(req.method, req.headers, isApi);
  if (check.ok) return NextResponse.next();
  return isApi
    ? NextResponse.json({ error: check.message }, { status: check.status })
    : new NextResponse(check.message, { status: check.status });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
