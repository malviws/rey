import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { getHubSpotClient } from '@/lib/hubspot';
import { getMatchingTranscripts } from '@/lib/promptContext';
import { generateSequence } from '@/lib/sequence';
import { buildTimeline } from '@/lib/timeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export const POST = apiRoute<{ leadId: string }>('sequence', async (_req, { params }) => {
  const detail = await getHubSpotClient().getLeadDetail(params.leadId);
  const timeline = buildTimeline(detail.engagements);
  const transcripts = await getMatchingTranscripts(detail);
  const { sequence, usage } = await generateSequence(detail, timeline, { transcripts });
  return NextResponse.json({
    sequence,
    meta: { usage, engagementCount: timeline.length, transcriptCount: transcripts.length },
  });
});
