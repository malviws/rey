import { MeetingDetail, type ContactInfo } from '@/components/MeetingDetail';
import { PageProblem } from '@/components/PageProblem';
import { logError, portalRef } from '@/lib/config';
import { fetchRecentTranscripts, findTranscriptsForContactEmail } from '@/lib/fireflies';
import { getHubSpotClient, type HubSpotContact } from '@/lib/hubspot';
import { recordUrl } from '@/lib/hubspotLinks';
import { pickRecording, recordingItem } from '@/lib/meetingPages';
import { loadPage, requireReady } from '@/lib/page';

export const dynamic = 'force-dynamic';

const CHOICES = 12;

export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { mode?: string; recording?: string };
}) {
  const config = requireReady();
  const { data, error } = await loadPage('meeting', async () => {
    const hs = getHubSpotClient();
    const m = await hs.getMeeting(params.id);
    const contactId = m.associations?.contacts?.results?.[0]?.id;
    const contact = contactId ? await hs.getContact(contactId) : null;
    const startTime = m.properties.hs_meeting_start_time || m.createdAt;
    const isPast = Date.parse(startTime) < Date.now();

    let recordingId = typeof searchParams.recording === 'string' ? searchParams.recording : null;
    let recordings: Awaited<ReturnType<typeof fetchRecentTranscripts>> = [];
    if (isPast && config.fireflies) {
      try {
        // Asked again on purpose: a call that just ended should show up here.
        recordings = await fetchRecentTranscripts(50, { refresh: true });
        const email = contact?.properties.email;
        if (!recordingId && email) {
          recordingId = pickRecording(await findTranscriptsForContactEmail(email), Date.parse(startTime));
        }
      } catch (e) {
        // The recap itself says what is wrong with Fireflies.
        logError('recordings', e);
      }
    }
    return {
      meeting: {
        id: m.id,
        title: m.properties.hs_meeting_title || '(untitled meeting)',
        startTime,
        endTime: m.properties.hs_meeting_end_time || null,
      },
      contact: contact && toContactInfo(contact),
      isPast,
      recordingId,
      recordings,
    };
  });
  if (error) return <PageProblem error={error} />;

  const { recordingId, recordings, ...rest } = data;
  return (
    <main className="mx-auto max-w-4xl px-6 py-5">
      <MeetingDetail
        {...rest}
        recordingId={recordingId}
        recordings={recordings
          .slice(0, CHOICES)
          .map(r => recordingItem(r, `/meetings/${params.id}?recording=${encodeURIComponent(r.id)}`, r.id === recordingId))}
        prepFirst={searchParams.mode === 'prep'}
      />
    </main>
  );
}

function toContactInfo(c: HubSpotContact): ContactInfo {
  const p = c.properties;
  return {
    name: [p.firstname, p.lastname].filter(Boolean).join(' ') || p.email || 'Unknown contact',
    company: p.company || '',
    role: p.jobtitle || '',
    email: p.email || '',
    phones: [...new Set([p.phone, p.mobilephone].filter((n): n is string => !!n))],
    hubSpotUrl: recordUrl(portalRef(), 'contact', c.id),
  };
}
