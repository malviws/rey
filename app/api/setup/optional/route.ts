import { NextResponse } from 'next/server';
import { badRequest, readJson, setupRoute } from '@/lib/api';
import { publicSettings, saveFireflies, saveGoals, saveSlack } from '@/lib/config';
import { checkFirefliesKey } from '@/lib/fireflies';
import type { OptionalAnswer } from '@/lib/setupTypes';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Slack's own hosts only, so that updates can't be sent anywhere else by mistake. */
function isSlackWebhook(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      (url.hostname === 'hooks.slack.com' || url.hostname === 'hooks.slack-gov.com') &&
      url.pathname.split('/').filter(Boolean).length >= 3
    );
  } catch {
    return false;
  }
}

/**
 * Any of `fireflies` (key), `slack` (webhook address) and `goals`. A key set to
 * null is removed, and one that is left out stays as it is.
 */
export const POST = setupRoute('setup optional', async req => {
  const { fireflies, slack, goals } = await readJson(req);
  let firefliesUser: OptionalAnswer['firefliesUser'];

  if (fireflies === null) saveFireflies(null);
  else if (typeof fireflies === 'string') {
    const key = fireflies.trim();
    if (!key) return badRequest('Paste your Fireflies API key first.');
    try {
      firefliesUser = await checkFirefliesKey(key);
    } catch (e) {
      return badRequest(e instanceof Error ? e.message : 'Fireflies could not check the key.');
    }
    saveFireflies(key);
  }

  if (slack === null) saveSlack(null);
  else if (typeof slack === 'string') {
    const url = slack.trim();
    if (!isSlackWebhook(url)) {
      return badRequest('This does not look like a Slack webhook address. It starts with https://hooks.slack.com/ and has three parts after that.');
    }
    saveSlack(url);
  }

  if (goals !== undefined) saveGoals(goals);

  const answer: OptionalAnswer = { settings: publicSettings(), firefliesUser };
  return NextResponse.json(answer);
});
