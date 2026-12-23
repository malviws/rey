import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { generateCompanyCallList, getCachedCompanyCallList } from '@/lib/companyCallList';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Today's list, or 204 if it hasn't been written yet. */
export const GET = apiRoute('call-list companies', async (_req, { config }) => {
  const payload = await getCachedCompanyCallList(config.hubspot.ownerId);
  return payload ? NextResponse.json(payload) : new Response(null, { status: 204 });
});

/** Writes today's list. Slow, because it reads many histories. */
export const POST = apiRoute('call-list companies', async (req, { config }) => {
  const refresh = req.nextUrl.searchParams.get('refresh') === '1';
  return NextResponse.json(await generateCompanyCallList(config.hubspot.ownerId, { refresh }));
});
