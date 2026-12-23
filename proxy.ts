import { NextResponse, type NextRequest } from 'next/server';
import { checkLocalRequest } from '@/lib/local';

/**
 * First gate for every request: local addresses only, and another website may
 * link to Rey but not load or change anything. The API routes repeat the check,
 * see lib/api.ts.
 */
export function proxy(req: NextRequest) {
  const isApi = req.nextUrl.pathname.startsWith('/api/');
  const check = checkLocalRequest(req.method, req.headers, isApi);
  if (check.ok) return NextResponse.next();
  return isApi
    ? NextResponse.json({ error: check.message }, { status: check.status })
    : new NextResponse(check.message, { status: check.status });
}

export const config = {
  // All but Rey's program files, which hold no data.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
