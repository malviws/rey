'use client';

import Link from 'next/link';
import { ChevronUp, FileText, Target } from 'lucide-react';
import type { Brief } from '@/lib/brief';
import { postJson } from '@/lib/clientFetch';
import type { UpcomingMeeting } from '@/lib/dayPlan';
import { BriefContent } from './BriefContent';
import { buttonClass } from './buttonClass';
import { Button, ErrorNote, Eyebrow, Working } from './ui';
import { useTask } from './useTask';

/** The meetings of the next seven days, each with a brief one click away. */
export function MeetingBriefCard({ meetings, showCount = true }: { meetings: UpcomingMeeting[]; showCount?: boolean }) {
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      {showCount && (
        <header className="flex items-center justify-between px-5 py-3.5">
          <Eyebrow className="text-ink">Upcoming meetings</Eyebrow>
          <span className="text-xs text-muted">{meetings.length} in the next 7 days</span>
        </header>
      )}
      <ul>
        {meetings.map((m, i) => (
          <MeetingItem key={m.id} meeting={m} divider={showCount || i > 0} />
        ))}
      </ul>
    </section>
  );
}

function MeetingItem({ meeting, divider }: { meeting: UpcomingMeeting; divider: boolean }) {
  const { data, error, busy, run, setData } = useTask<{ brief: Brief }>();
  const load = () => run(signal => postJson(`/api/brief/${meeting.id}`, {}, signal));

  const start = new Date(meeting.startTime);
  return (
    <li className={divider ? 'border-t border-line' : ''}>
      <div className="flex items-center gap-4 px-5 py-2.5">
        <div className="w-20 shrink-0 text-xs">
          <div className="font-medium">
            {start.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
          </div>
          <div className="tabular-nums text-muted">
            {start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
        <Link href={`/meetings/${meeting.id}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:text-accent">
          {meeting.title}
        </Link>
        {data ? (
          <Button variant="quiet" Icon={ChevronUp} onClick={() => setData(null)}>
            Close
          </Button>
        ) : (
          <div className="flex shrink-0 gap-2">
            <Button Icon={FileText} busy={busy} onClick={load}>
              Brief me
            </Button>
            <Link
              href={`/meetings/${meeting.id}?mode=prep`}
              className={buttonClass('secondary')}
              title="Agenda, the company, competitors, open questions and similar past meetings"
            >
              <Target className="h-3.5 w-3.5" aria-hidden /> Prep me
            </Link>
          </div>
        )}
      </div>
      {(busy || error || data) && (
        <div className="border-t border-line bg-ground px-5 py-4">
          {error ? (
            <ErrorNote error={error} onRetry={load} />
          ) : busy ? (
            <Working>Reading the history and writing your brief</Working>
          ) : (
            data && <BriefContent brief={data.brief} />
          )}
        </div>
      )}
    </li>
  );
}
