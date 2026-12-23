import { NextResponse } from 'next/server';
import { apiRoute, badRequest, readJson } from '@/lib/api';
import { getHubSpotClient } from '@/lib/hubspot';
import { polishNote } from '@/lib/quicklog';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * `?action=polish` turns shorthand into a clean note and saves nothing.
 * `?action=save` creates the note in HubSpot, with the text as it was edited.
 */
export const POST = apiRoute('quicklog note', async (req, { config }) => {
  const action = req.nextUrl.searchParams.get('action');
  const { leadId, contactId, keyphrase, body } = await readJson(req);
  const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  if (action === 'polish') {
    if (!text(leadId) || !text(keyphrase)) return badRequest('Type a few words first.');
    const detail = await getHubSpotClient().getLeadDetail(text(leadId));
    return NextResponse.json(await polishNote(detail, text(keyphrase)));
  }
  if (action === 'save') {
    if (!text(contactId)) return badRequest('This lead has no contact in HubSpot, so there is nowhere to save the note.');
    if (!text(body)) return badRequest('The note is empty.');
    const { id } = await getHubSpotClient().createNote(text(contactId), text(body));
    return NextResponse.json({ id, sample: config.mode === 'sample' });
  }
  return badRequest('Unknown action.');
});
