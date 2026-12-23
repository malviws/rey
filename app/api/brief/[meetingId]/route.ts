import { NextResponse } from 'next/server';
import { apiRoute, badRequest } from '@/lib/api';
import { generateBrief } from '@/lib/brief';
import { findTranscriptsForContactEmail } from '@/lib/fireflies';
import { getHubSpotClient } from '@/lib/hubspot';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export const POST = apiRoute<{ meetingId: string }>('brief', async (req, { params }) => {
  const refresh = req.nextUrl.searchParams.get('refresh') === '1';
  const hs = getHubSpotClient();
  const meeting = await hs.getMeeting(params.meetingId);
  const contactId = meeting.associations?.contacts?.results?.[0]?.id;
  if (!contactId) {
    return badRequest('This meeting has no contact in HubSpot. Add one there, then try again.');
  }

  const { contact, engagements } = await hs.getContactEngagementsFull(contactId);
  const transcripts = await findTranscriptsForContactEmail(contact.properties.email ?? '');
  const { brief, cached, usage } = await generateBrief(
    { meeting, contact, engagements },
    { transcripts, refresh }
  );
  return NextResponse.json({ brief, meta: { cached, usage, transcriptCount: transcripts.length } });
});
