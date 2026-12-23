import { NextResponse } from 'next/server';
import { badRequest, readJson, setupRoute } from '@/lib/api';
import { deleteAllSettings, publicSettings, setSampleMode } from '@/lib/config';
import { forgetPendingHubSpot } from '@/lib/pendingHubSpot';
import type { SetupAnswer } from '@/lib/setupTypes';

export const dynamic = 'force-dynamic';

/** Deletes the keys, the profile and all saved answers from this computer. */
export const POST = setupRoute('setup reset', async req => {
  const { confirm } = await readJson(req);
  if (confirm !== true) return badRequest('Please confirm first.');
  deleteAllSettings();
  forgetPendingHubSpot();
  setSampleMode(false);
  const answer: SetupAnswer = { settings: publicSettings() };
  return NextResponse.json(answer);
});
