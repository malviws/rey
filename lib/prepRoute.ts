import { NextResponse } from 'next/server';
import { apiRoute } from './api';
import type { PrepInput, SectionResult } from './prep';
import { getPrepContext } from './prepContext';

type Generate<T> = (
  input: PrepInput,
  options: { refresh?: boolean; peekOnly?: boolean }
) => Promise<SectionResult<T> | null>;

/**
 * One section of the meeting preparation. `?peek=1` only returns what has been
 * written before and answers 204 otherwise, `?refresh=1` writes it again.
 */
export function prepRoute<T>(scope: string, generate: Generate<T>) {
  return apiRoute<{ meetingId: string }>(scope, async (req, { params }) => {
    const query = req.nextUrl.searchParams;
    const result = await generate(await getPrepContext(params.meetingId), {
      refresh: query.get('refresh') === '1',
      peekOnly: query.get('peek') === '1',
    });
    return result
      ? NextResponse.json({ data: result.data, meta: { cached: result.cached, usage: result.usage } })
      : new Response(null, { status: 204 });
  });
}
