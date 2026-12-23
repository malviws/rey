import { MeetingBriefCard } from '@/components/MeetingBriefCard';
import { MeetingList } from '@/components/MeetingList';
import { MeetingsAutoRefresh } from '@/components/MeetingsAutoRefresh';
import { PageProblem } from '@/components/PageProblem';
import { Empty, ErrorNote, Eyebrow } from '@/components/ui';
import { logError } from '@/lib/config';
import { friendlyError } from '@/lib/errors';
import { computeTranscriptsSignature, fetchRecentTranscripts, type FirefliesTranscript } from '@/lib/fireflies';
import { getHubSpotClient, type EngagementRecord } from '@/lib/hubspot';
import { recordingItem } from '@/lib/meetingPages';
import { loadPage, requireReady } from '@/lib/page';

export const dynamic = 'force-dynamic';

const DAY_MS = 86_400_000;
const PAST_DAYS = 14;
/** Practically every meeting that is booked. HubSpot's search wants an end date. */
const AHEAD_MS = 5 * 365 * DAY_MS;

export default async function MeetingsPage() {
  const config = await requireReady();
  const { ownerId } = config.hubspot;
  const { data, error } = await loadPage('meetings', async () => {
    const hs = getHubSpotClient();
    const now = Date.now();
    const [ahead, past, recordings] = await Promise.all([
      hs.searchMeetingsInWindow(ownerId, now, now + AHEAD_MS, { customerOnly: true }),
      hs.searchPastMeetingsInWindow(ownerId, PAST_DAYS * DAY_MS, now, { customerOnly: true }),
      config.fireflies ? loadRecordings() : null,
    ]);
    return { ahead: ahead.map(toMeeting), past: past.map(toMeeting), recordings };
  });
  if (error) return <PageProblem error={error} />;

  const { ahead, past, recordings } = data;
  const cutoff = Date.now() - PAST_DAYS * DAY_MS;
  const recent = recordings?.list.filter(r => Date.parse(r.dateString) >= cutoff) ?? [];

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-6 py-6">
      {recordings && !recordings.problem && <MeetingsAutoRefresh signature={computeTranscriptsSignature(recordings.list)} />}

      <section>
        <Eyebrow className="mb-2.5 text-ink">Coming up</Eyebrow>
        {ahead.length > 0 ? <MeetingBriefCard meetings={ahead} showCount={false} /> : <Empty>No customer meetings are booked.</Empty>}
      </section>

      <section>
        <Eyebrow className="mb-2.5 text-ink">Last 14 days</Eyebrow>
        {past.length > 0 ? (
          <MeetingList items={past.map(m => ({ key: m.id, href: `/meetings/${m.id}`, title: m.title, dateIso: m.startTime, note: 'Recap' }))} />
        ) : (
          <Empty>No customer meetings in the last 14 days.</Empty>
        )}
      </section>

      <section>
        <Eyebrow className="mb-2.5 text-ink">Recordings</Eyebrow>
        {!recordings ? (
          <Empty>
            Recordings come from Fireflies. Connect it in{' '}
            <a href="/setup#optional" className="text-accent underline underline-offset-2">
              Settings
            </a>{' '}
            for recaps, updates for your team and follow-up emails.
          </Empty>
        ) : recordings.problem ? (
          <ErrorNote error={recordings.problem} />
        ) : recent.length > 0 ? (
          <MeetingList items={recent.map(r => recordingItem(r, `/meetings/transcript/${encodeURIComponent(r.id)}`))} />
        ) : (
          <Empty>Fireflies recorded no calls in the last 14 days.</Empty>
        )}
      </section>
    </main>
  );
}

/** Meetings and recordings come from different services, so a problem with one must not hide the other. */
async function loadRecordings(): Promise<{ list: FirefliesTranscript[]; problem?: ReturnType<typeof friendlyError> }> {
  try {
    return { list: await fetchRecentTranscripts(50, { refresh: true }) };
  } catch (e) {
    logError('recordings', e);
    return { list: [], problem: friendlyError(e) };
  }
}

function toMeeting(m: EngagementRecord) {
  return {
    id: m.id,
    title: m.properties.hs_meeting_title || '(untitled meeting)',
    startTime: m.properties.hs_meeting_start_time || m.createdAt,
    endTime: m.properties.hs_meeting_end_time || null,
  };
}
