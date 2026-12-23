import { NextResponse } from 'next/server';
import { badRequest, readJson, setupRoute } from '@/lib/api';
import { publicSettings, saveProfile } from '@/lib/config';
import { cleanProfile, missingProfileFields } from '@/lib/profile';
import type { SetupAnswer } from '@/lib/setupTypes';

export const dynamic = 'force-dynamic';

export const POST = setupRoute('setup profile', async req => {
  const profile = cleanProfile(await readJson(req));
  const missing = missingProfileFields(profile);
  if (missing.length > 0) return badRequest(`Please fill in: ${missing.map(f => f.label).join(', ')}.`);
  saveProfile(profile);
  const answer: SetupAnswer = { settings: publicSettings() };
  return NextResponse.json(answer);
});
