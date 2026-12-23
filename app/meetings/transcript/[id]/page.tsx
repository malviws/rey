import Link from 'next/link';
import { ArrowLeft, Calendar, Hourglass, Users } from 'lucide-react';
import { MeetingRecap } from '@/components/MeetingRecap';
import { PageProblem } from '@/components/PageProblem';
import { getTranscript, isTranscriptReady } from '@/lib/fireflies';
import { customerEmail } from '@/lib/meetingPages';
import { loadPage, requireReady } from '@/lib/page';

export const dynamic = 'force-dynamic';

/** A recorded call without a matching meeting in HubSpot: the recap works on the recording alone. */
export default async function RecordingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const config = await requireReady();
  const { data: recording, error } = await loadPage('recording', () => getTranscript(id));
  if (error) return <PageProblem error={error} />;

  const start = recording.dateString ? new Date(recording.dateString) : null;
  const participants = recording.participants ?? [];
  return (
    <main className="mx-auto max-w-4xl space-y-5 px-6 py-5">
      <Link href="/meetings" className="inline-flex items-center gap-1 text-xs text-muted transition hover:text-ink">
        <ArrowLeft className="h-3 w-3" aria-hidden /> All meetings
      </Link>

      <section className="rounded-xl border border-line bg-white p-6">
        <p className="text-sm font-medium text-muted">Recorded call</p>
        <h2 className="mt-1.5 text-2xl font-bold tracking-tight">{recording.title || '(untitled recording)'}</h2>
        {start && Number.isFinite(start.getTime()) && (
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            <Calendar className="h-4 w-4" aria-hidden />
            {start.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })},{' '}
            {start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            {typeof recording.duration === 'number' && recording.duration > 0 && `, ${Math.round(recording.duration)} min`}
          </p>
        )}
        {participants.length > 0 && (
          <p className="mt-3 flex items-start gap-2 border-t border-line pt-3 text-sm">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
            {participants.join(', ')}
          </p>
        )}
      </section>

      {isTranscriptReady(recording) ? (
        <MeetingRecap
          transcriptId={recording.id}
          contactEmail={customerEmail(participants, config.hubspot.owner.email)}
        />
      ) : (
        <section className="flex items-start gap-3 rounded-xl border border-attention/30 bg-attention-tint p-5 text-sm">
          <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-attention" aria-hidden />
          <p>
            Fireflies has the recording but hasn&apos;t written it down yet, so there is nothing to read. This usually takes a few
            minutes. If the call was more than an hour ago, look at it in Fireflies.
          </p>
        </section>
      )}
    </main>
  );
}
