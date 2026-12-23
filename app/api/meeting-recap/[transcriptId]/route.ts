import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { generateMeetingRecap, hasSavedRecap } from '@/lib/meetingRecap';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

/** `?peek=1` only returns a recap written before and answers 204 otherwise. `?refresh=1` writes it again. */
export const POST = apiRoute<{ transcriptId: string }>('meeting-recap', async (req, { params }) => {
  if (req.nextUrl.searchParams.get('peek') === '1' && !(await hasSavedRecap(params.transcriptId))) {
    return new Response(null, { status: 204 });
  }
  const refresh = req.nextUrl.searchParams.get('refresh') === '1';
  const { recap, transcript, cached, usage } = await generateMeetingRecap(params.transcriptId, { refresh });
  return NextResponse.json({
    recap,
    meta: {
      cached,
      usage,
      title: transcript.title,
      dateString: transcript.dateString,
      duration: transcript.duration,
      participants: transcript.participants,
    },
  });
});
