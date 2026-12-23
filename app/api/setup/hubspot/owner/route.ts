import { NextResponse } from 'next/server';
import { badRequest, readJson, setupRoute } from '@/lib/api';
import { publicSettings, saveHubSpot } from '@/lib/config';
import { takePendingHubSpot } from '@/lib/pendingHubSpot';
import type { SetupAnswer } from '@/lib/setupTypes';

export const dynamic = 'force-dynamic';

/** Saves the checked key together with the user who was chosen. */
export const POST = setupRoute('setup hubspot owner', async req => {
  const { ownerId } = await readJson(req);
  const pending = typeof ownerId === 'string' ? takePendingHubSpot(ownerId) : null;
  if (!pending) return badRequest('Check the HubSpot key again, then choose yourself from the list.');
  saveHubSpot(pending.token, pending.account, pending.owner);
  const answer: SetupAnswer = { settings: publicSettings() };
  return NextResponse.json(answer);
});
