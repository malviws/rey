import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { restartDailyCallList } from '@/lib/dailyCallList';
import { loadDayPlan } from '@/lib/dayPlan';

export const dynamic = 'force-dynamic';

/** Counts today's 20 as worked through and picks 20 others, if there are any. */
export const POST = apiRoute('call-list shuffle', async (_req, { config }) => {
  const { ownerId } = config.hubspot;
  const before = await restartDailyCallList(ownerId);
  const { categorised } = await loadDayPlan(ownerId);
  return NextResponse.json({ changed: categorised.callList.some(s => !before.has(s.lead.id)) });
});
