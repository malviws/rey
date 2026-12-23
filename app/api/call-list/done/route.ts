import { NextResponse } from 'next/server';
import { apiRoute, badRequest, readJson } from '@/lib/api';
import { setMarkedDone } from '@/lib/dailyDone';

export const dynamic = 'force-dynamic';

/** Tick a lead off today's call list, or undo that. Rey remembers it; HubSpot isn't changed. */
export const POST = apiRoute('call-list done', async (req, { config }) => {
  const { leadId, done } = await readJson(req);
  if (typeof leadId !== 'string' || !leadId) return badRequest('Which lead is meant? leadId is missing.');
  const ids = await setMarkedDone(config.hubspot.ownerId, leadId, done !== false);
  return NextResponse.json({ doneLeadIds: [...ids] });
});
