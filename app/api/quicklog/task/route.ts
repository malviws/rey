import { NextResponse } from 'next/server';
import { apiRoute, badRequest, readJson } from '@/lib/api';
import { getHubSpotClient } from '@/lib/hubspot';
import { polishTask } from '@/lib/quicklog';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * `?action=polish` turns shorthand into a task and saves nothing.
 * `?action=save` creates the task in HubSpot, as it was edited on screen.
 */
export const POST = apiRoute('quicklog task', async (req, { config }) => {
  const action = req.nextUrl.searchParams.get('action');
  const { leadId, contactId, keyphrase, subject, body, priority, due_iso } = await readJson(req);
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  if (action === 'polish') {
    if (!text(leadId) || !text(keyphrase)) return badRequest('Type a few words first.');
    const detail = await getHubSpotClient().getLeadDetail(text(leadId));
    return NextResponse.json(await polishTask(detail, text(keyphrase)));
  }
  if (action === 'save') {
    if (!text(contactId)) return badRequest('This lead has no contact in HubSpot, so there is nowhere to save the task.');
    if (!text(subject)) return badRequest('The task needs a title.');
    const { id } = await getHubSpotClient().createTask(text(contactId), {
      subject: text(subject),
      body: text(body),
      priority: priority === 'HIGH' || priority === 'LOW' ? priority : 'MEDIUM',
      due_iso: /^\d{4}-\d{2}-\d{2}$/.test(text(due_iso)) ? text(due_iso) : undefined,
      ownerId: config.hubspot.ownerId,
    });
    return NextResponse.json({ id, sample: config.mode === 'sample' });
  }
  return badRequest('Unknown action.');
});
