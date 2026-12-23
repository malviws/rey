import { NextResponse } from 'next/server';
import { apiRoute, badRequest, readJson } from '@/lib/api';
import { getHubSpotClient } from '@/lib/hubspot';

export const dynamic = 'force-dynamic';

/** Moves the lead to another pipeline stage in HubSpot. */
export const PATCH = apiRoute<{ id: string }>('lead stage', async (req, { params }) => {
  const { stageId } = await readJson(req);
  if (typeof stageId !== 'string' || !stageId) return badRequest('Which stage is meant? stageId is missing.');
  await getHubSpotClient().updateLead(params.id, { hs_pipeline_stage: stageId });
  return NextResponse.json({ updated: true });
});
