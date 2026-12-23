'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, ExternalLink, FileText, Mail, Mic, Phone, RefreshCcw, Target } from 'lucide-react';
import type { Brief } from '@/lib/brief';
import { postJson } from '@/lib/clientFetch';
import { useApp } from './AppContext';
import { BriefContent } from './BriefContent';
import { MeetingList, type MeetingListItem } from './MeetingList';
import { MeetingPrep } from './MeetingPrep';
import { MeetingRecap } from './MeetingRecap';
import { buttonClass } from './buttonClass';
import { ErrorNote, Eyebrow, Spinner, Working } from './ui';
import { useTask } from './useTask';

export interface MeetingInfo {
  id: string;
  title: string;
  startTime: string;
  endTime: string | null;
}

export interface ContactInfo {
  name: string;
  company: string;
  role: string;
  email: string;
  phones: string[];
  hubSpotUrl: string;
}

/** A meeting ahead: brief or full preparation. A past one: the recap of its recording. */
export function MeetingDetail({
  meeting,
  contact,
  isPast,
  recordingId,
  recordings,
  prepFirst,
}: {
  meeting: MeetingInfo;
  contact: ContactInfo | null;
  isPast: boolean;
  /** The recording that belongs to this meeting, chosen by Rey or by the user. */
  recordingId: string | null;
  /** Recent recordings to choose from. */
  recordings: MeetingListItem[];
  prepFirst: boolean;
}) {
  const [tab, setTab] = useState<'brief' | 'prep'>(prepFirst ? 'prep' : 'brief');

  return (
    <div className="space-y-5">
      <Link href="/meetings" className="inline-flex items-center gap-1 text-xs text-muted transition hover:text-ink">
        <ArrowLeft className="h-3 w-3" aria-hidden /> All meetings
      </Link>
      <MeetingHeader meeting={meeting} contact={contact} />

      {isPast ? (
        <PastMeeting
          recordingId={recordingId}
          recordings={recordings}
          contactEmail={contact?.email ?? ''}
        />
      ) : (
        <>
          <div role="tablist" className="flex gap-1 rounded-lg bg-soft p-1">
            <Tab active={tab === 'brief'} onClick={() => setTab('brief')} Icon={FileText}>
              Brief
            </Tab>
            <Tab active={tab === 'prep'} onClick={() => setTab('prep')} Icon={Target}>
              Full preparation
            </Tab>
          </div>
          {tab === 'brief' ? <BriefPanel meetingId={meeting.id} /> : <MeetingPrep meetingId={meeting.id} />}
        </>
      )}
    </div>
  );
}

function MeetingHeader({ meeting, contact }: { meeting: MeetingInfo; contact: ContactInfo | null }) {
  const start = new Date(meeting.startTime);
  const end = meeting.endTime ? new Date(meeting.endTime) : null;
  const time = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return (
    <section className="rounded-xl border border-line bg-white p-6">
      <Countdown start={start.getTime()} />
      <h2 className="mt-1.5 text-2xl font-bold tracking-tight">{meeting.title}</h2>
      <p className="mt-1 flex items-center gap-2 text-sm text-muted">
        <Calendar className="h-4 w-4" aria-hidden />
        {start.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, {time(start)}
        {end && end > start && ` to ${time(end)}`}
      </p>
      {contact && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-sm">
            <span className="font-semibold">{contact.name}</span>
            {[contact.role, contact.company].filter(Boolean).length > 0 && (
              <span className="text-muted">, {[contact.role, contact.company].filter(Boolean).join(', ')}</span>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {contact.phones.map(n => (
              <a key={n} href={`tel:${n.replace(/[^\d+]/g, '')}`} className={buttonClass()}>
                <Phone className="h-3.5 w-3.5" aria-hidden /> {n}
              </a>
            ))}
            {contact.email && (
              <a href={`mailto:${contact.email}`} className={buttonClass()}>
                <Mail className="h-3.5 w-3.5" aria-hidden /> {contact.email}
              </a>
            )}
            <a href={contact.hubSpotUrl} target="_blank" rel="noopener noreferrer" className={buttonClass()}>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Open in HubSpot
            </a>
          </div>
        </div>
      )}
    </section>
  );
}

/** "Starts in 2 h 10 min". Counts on while the page is open. */
function Countdown({ start }: { start: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const minutes = Math.round((start - now) / 60_000);
  const span = (m: number) => {
    if (m < 60) return `${m} min`;
    if (m < 24 * 60) return `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim();
    const days = Math.round(m / (24 * 60));
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  };
  const text = minutes > 0 ? `Starts in ${span(minutes)}` : minutes === 0 ? 'Starts now' : `Started ${span(-minutes)} ago`;
  return (
    // The server and the browser can be a minute apart.
    <p suppressHydrationWarning className={`text-sm font-medium ${minutes >= 0 && minutes < 60 ? 'text-urgent' : 'text-muted'}`}>
      {text}
    </p>
  );
}

function Tab({
  active,
  onClick,
  Icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  Icon: typeof FileText;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition ${
        active ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
      }`}
    >
      <Icon className="h-4 w-4" aria-hidden /> {children}
    </button>
  );
}

function BriefPanel({ meetingId }: { meetingId: string }) {
  const { data, error, busy, run } = useTask<{ brief: Brief }>(true);
  const load = useCallback(
    (refresh: boolean) => run(signal => postJson(`/api/brief/${meetingId}${refresh ? '?refresh=1' : ''}`, {}, signal)),
    [meetingId, run]
  );
  useEffect(() => {
    void load(false);
  }, [load]);

  return (
    <section className="rounded-xl border border-line bg-white p-6" aria-busy={busy}>
      {error && <ErrorNote error={error} onRetry={() => load(false)} />}
      {busy && !data && <Working>Reading the history and writing your brief</Working>}
      {data && (
        <div className="relative">
          <button
            type="button"
            onClick={() => load(true)}
            disabled={busy}
            className="absolute -right-2 -top-2 rounded-md p-1.5 text-muted transition hover:bg-soft hover:text-ink"
            title="Write it again"
            aria-label="Write the brief again"
          >
            {busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCcw className="h-3.5 w-3.5" />}
          </button>
          <BriefContent brief={data.brief} />
        </div>
      )}
    </section>
  );
}

function PastMeeting({
  recordingId,
  recordings,
  contactEmail,
}: {
  recordingId: string | null;
  recordings: MeetingListItem[];
  contactEmail: string;
}) {
  const { fireflies } = useApp();
  if (!fireflies) {
    return (
      <section className="rounded-xl border border-line bg-white p-6 text-sm">
        <p>
          For past meetings, Rey reads the recording in Fireflies: a recap with decisions and next steps, an update for your team
          and an email to the customer. Connect Fireflies in{' '}
          <a href="/setup#optional" className="text-accent underline underline-offset-2">
            Settings
          </a>
          .
        </p>
      </section>
    );
  }
  return (
    <>
      {recordingId ? (
        <MeetingRecap key={recordingId} transcriptId={recordingId} contactEmail={contactEmail} />
      ) : (
        <section className="flex items-start gap-3 rounded-xl border border-line bg-white p-5 text-sm">
          <Mic className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
          <p>
            Rey found no recording with this contact. If the call ended a short while ago, Fireflies may still be processing it.
            Otherwise choose the recording below.
          </p>
        </section>
      )}
      {recordings.length > 0 && (
        <section>
          <Eyebrow className="mb-2">{recordingId ? 'Not this recording? Choose another' : 'Recent recordings'}</Eyebrow>
          <MeetingList items={recordings} />
        </section>
      )}
    </>
  );
}
