import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { generateSlackUpdate } from '@/lib/slackUpdate';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

/** Writes the team update for Slack. Nothing is posted here. */
export const POST = apiRoute<{ transcriptId: string }>('meeting-slack', async (req, { params, config }) => {
  const refresh = req.nextUrl.searchParams.get('refresh') === '1';
  const { text, cached, usage } = await generateSlackUpdate(params.transcriptId, { refresh });
  return NextResponse.json({ text, canPost: config.slack !== null, meta: { cached, usage } });
});
