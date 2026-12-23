import { createHash } from 'crypto';
import { NextResponse } from 'next/server';
import { apiRoute, badRequest, readJson } from '@/lib/api';
import { memoryMap } from '@/lib/cache';
import { ServiceNotConnectedError } from '@/lib/config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const REPEAT_WINDOW_MS = 5 * 60_000;

/**
 * Posts an update that has been read and confirmed on screen.
 *
 * - It posts exactly the text it receives and writes nothing new, so the channel
 *   gets what was on the screen when the button was pressed.
 * - It wants `confirmed: true`, which only the second click sends.
 * - It refuses the same text within five minutes. Slack has no undo, and a
 *   double click happens easily.
 */
export const POST = apiRoute('slack post', async (req, { config }) => {
  if (!config.slack) throw new ServiceNotConnectedError('slack');

  const body = await readJson(req);
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return badRequest('There is no text to post.');
  if (body.confirmed !== true) return badRequest('Please confirm the text first.');

  if (config.mode === 'sample') return NextResponse.json({ posted: false, sample: true });

  const now = Date.now();
  const posted = memoryMap<number>('slack-posts');
  for (const [key, at] of posted) if (now - at > REPEAT_WINDOW_MS) posted.delete(key);

  const key = createHash('sha256').update(text).digest('hex');
  if (posted.has(key)) {
    return NextResponse.json(
      { error: 'This exact text was posted a moment ago, so it was not posted again.' },
      { status: 409 }
    );
  }
  // Noted before the request goes out. If only the answer gets lost, the message
  // is in the channel, and a second try would post it twice.
  posted.set(key, now);

  let res: Response;
  try {
    res = await fetch(config.slack.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Plain text: Slack would otherwise read an underscore or asterisk in a
      // company name as formatting. It reads & < > as its own signs even then, for
      // example <!channel>, so they are escaped. The channel shows them as typed.
      body: JSON.stringify({
        text: text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
        mrkdwn: false,
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return NextResponse.json(
      { error: 'Slack did not answer. Look in the channel before you try again, the message may have arrived.' },
      { status: 502 }
    );
  }
  if (!res.ok) {
    posted.delete(key);
    return NextResponse.json(
      {
        error: `Slack refused the message (${res.status}). The webhook may have been removed. You can enter a new one in Settings.`,
        setupUrl: '/setup#optional',
      },
      { status: 502 }
    );
  }
  return NextResponse.json({ posted: true });
});
