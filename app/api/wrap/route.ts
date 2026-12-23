import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { getCached, setCached } from '@/lib/cache';
import type { Usage } from '@/lib/claude';
import { localDateKey } from '@/lib/dates';
import { loadDayPlan } from '@/lib/dayPlan';
import { fetchTodayActivity, type DailyActivity } from '@/lib/goals';
import { fetchStageMovementsToday, generateWrap, type StageMovement, type Wrap } from '@/lib/wrap';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export interface WrapPayload {
  wrap: Wrap;
  activity: DailyActivity;
  movements: StageMovement[];
  pending: { replies: number; callList: number; goingCold: number };
  meta: { generatedAt: string; usage: Usage };
}

/** The wrap is kept for the rest of the day. `?refresh=1` writes it again with the latest numbers. */
export const POST = apiRoute('wrap', async (req, { config }) => {
  const { ownerId } = config.hubspot;
  const key = `${ownerId}-${localDateKey()}`;
  if (req.nextUrl.searchParams.get('refresh') !== '1') {
    const hit = await getCached<WrapPayload>('wrap', key);
    if (hit) return NextResponse.json(hit);
  }

  const { categorised, stages } = await loadDayPlan(ownerId);
  const [activity, movements] = await Promise.all([
    fetchTodayActivity(ownerId),
    fetchStageMovementsToday(ownerId, stages),
  ]);
  const pending = {
    replies: categorised.awaitsReply.length,
    callList: categorised.callList.length,
    goingCold: categorised.goingCold.length,
  };
  const { wrap, usage } = await generateWrap({
    activity,
    movements,
    pendingReplies: pending.replies,
    callListSize: pending.callList,
    goingColdSize: pending.goingCold,
  });

  const payload: WrapPayload = {
    wrap,
    activity,
    movements,
    pending,
    meta: { generatedAt: new Date().toISOString(), usage },
  };
  await setCached('wrap', key, payload);
  return NextResponse.json(payload);
});
