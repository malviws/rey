import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { fetchActivity, weeklyGoals, type ActivityResponse } from '@/lib/goals';
import type { DailyGoals } from '@/lib/profile';

export const dynamic = 'force-dynamic';

export interface GoalsPayload extends ActivityResponse {
  goals: { today: DailyGoals; week: DailyGoals };
}

export const GET = apiRoute('goals', async (_req, { config }) => {
  const payload: GoalsPayload = {
    ...(await fetchActivity(config.hubspot.ownerId)),
    goals: { today: config.goals, week: weeklyGoals(config.goals) },
  };
  return NextResponse.json(payload);
});
