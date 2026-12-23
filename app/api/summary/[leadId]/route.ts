import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { getHubSpotClient } from '@/lib/hubspot';
import { getMatchingTranscripts } from '@/lib/promptContext';
import { generateSummary } from '@/lib/summary';
import { buildTimeline } from '@/lib/timeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export const POST = apiRoute<{ leadId: string }>('summary', async (req, { params }) => {
  const refresh = req.nextUrl.searchParams.get('refresh') === '1';
  const detail = await getHubSpotClient().getLeadDetail(params.leadId);
  const timeline = buildTimeline(detail.engagements);
  const transcripts = await getMatchingTranscripts(detail);
  const { summary, cached, usage } = await generateSummary(params.leadId, detail, timeline, {
    refresh,
    transcripts,
  });
  return NextResponse.json({
    summary,
    meta: { cached, usage, engagementCount: timeline.length, transcriptCount: transcripts.length },
  });
});
