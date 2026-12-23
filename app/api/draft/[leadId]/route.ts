import { NextResponse } from 'next/server';
import { apiRoute, badRequest } from '@/lib/api';
import { generateDraft, generateDraftFromTemplate } from '@/lib/draft';
import { getHubSpotClient } from '@/lib/hubspot';
import { getTemplate } from '@/lib/templates';
import { buildTimeline } from '@/lib/timeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

/**
 * Recordings are left out on purpose. They are matched by the email address of
 * anyone who attended, so one with several companies in it could put facts about
 * another customer into this email.
 */
export const POST = apiRoute<{ leadId: string }>('draft', async (req, { params }) => {
  const templateId = req.nextUrl.searchParams.get('template');
  const template = templateId ? getTemplate(templateId) : null;
  if (templateId && !template) return badRequest('There is no such email template.');

  const detail = await getHubSpotClient().getLeadDetail(params.leadId);
  const timeline = buildTimeline(detail.engagements);
  const { draft, usage } = template
    ? await generateDraftFromTemplate(detail, timeline, template)
    : await generateDraft(detail, timeline);
  return NextResponse.json({ draft, meta: { usage, engagementCount: timeline.length, templateId } });
});
