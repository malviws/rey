import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { computeTranscriptsSignature, fetchRecentTranscripts } from '@/lib/fireflies';

export const dynamic = 'force-dynamic';

/**
 * Asked regularly by the meetings page. The signature changes when a recording
 * is new or has just been processed, so the page only reloads when it has to.
 */
export const GET = apiRoute('fireflies signature', async () => {
  const list = await fetchRecentTranscripts(50, { refresh: true });
  return NextResponse.json({ signature: computeTranscriptsSignature(list), count: list.length });
});
