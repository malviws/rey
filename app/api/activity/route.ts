import { NextResponse } from 'next/server';
import { fetchRecentActivity } from '@/lib/activity';
import { apiRoute } from '@/lib/api';

export const dynamic = 'force-dynamic';

export const GET = apiRoute('activity', async (req, { config }) => {
  const refresh = req.nextUrl.searchParams.get('refresh') === '1';
  return NextResponse.json({ events: await fetchRecentActivity(config.hubspot.ownerId, { refresh }) });
});
