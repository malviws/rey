import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { loadDayPlan } from '@/lib/dayPlan';
import { generatePlaybook, getCachedPlaybook } from '@/lib/playbook';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

/** The briefing is written once a day. `?refresh=1` writes it again. */
export const POST = apiRoute('playbook', async (req, { config }) => {
  const { ownerId } = config.hubspot;
  if (req.nextUrl.searchParams.get('refresh') !== '1') {
    const hit = await getCachedPlaybook(ownerId);
    if (hit) return NextResponse.json({ playbook: hit.playbook, meta: { cached: true, usage: hit.usage } });
  }
  const { playbook, usage } = await generatePlaybook(ownerId, await loadDayPlan(ownerId));
  return NextResponse.json({ playbook, meta: { cached: false, usage } });
});
