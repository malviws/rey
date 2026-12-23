'use client';

import { useCallback, useEffect } from 'react';
import { Building2, ExternalLink, HelpCircle, ListOrdered, RefreshCcw, Swords, Trophy, type LucideIcon } from 'lucide-react';
import { postJson, postJsonOrNull } from '@/lib/clientFetch';
import { readableDay } from '@/lib/format';
import type { AccountBrief, AgendaPhase, CompetitorIntel, SimilarMeeting } from '@/lib/prep';
import { useApp } from './AppContext';
import { Button, ErrorNote, Eyebrow, Spinner, Working } from './ui';
import { useTask } from './useTask';

/** The longer preparation, in sections that are written one by one on request. */
export function MeetingPrep({ meetingId }: { meetingId: string }) {
  const { fireflies } = useApp();
  return (
    <div className="space-y-4">
      <PrepSection<AgendaPhase[]>
        meetingId={meetingId}
        section="agenda"
        title="Agenda"
        Icon={ListOrdered}
        about="Phases that fit the length of the meeting, each with a goal and talking points."
        render={agenda => <Agenda agenda={agenda} />}
      />
      <PrepSection<string[]>
        meetingId={meetingId}
        section="questions"
        title="Questions to ask"
        Icon={HelpCircle}
        about="Three to five questions that build on what this lead has said so far."
        render={questions => (
          <ol className="list-decimal space-y-1.5 pl-5 marker:text-muted">
            {questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ol>
        )}
      />
      <PrepSection<CompetitorIntel[]>
        meetingId={meetingId}
        section="competitors"
        title="Competitors"
        Icon={Swords}
        about="Competitors that came up with this lead, with your angle on each."
        empty="No competitor has come up with this lead."
        render={list => (
          <ul className="space-y-3">
            {list.map((c, i) => (
              <li key={i}>
                <p>
                  <span className="font-semibold">{c.competitor}</span>
                  {c.first_mentioned && <span className="text-muted"> since {readableDay(c.first_mentioned)}</span>}
                </p>
                <p className="text-muted">{c.context}</p>
                <p className="mt-1">
                  <span className="font-medium text-accent">Your angle: </span>
                  {c.our_angle}
                </p>
              </li>
            ))}
          </ul>
        )}
      />
      {fireflies ? (
        <PrepSection<SimilarMeeting[]>
          meetingId={meetingId}
          section="similar"
          title="What worked in similar calls"
          Icon={Trophy}
          about="Lessons from your recorded calls with a similar title."
          empty="Fireflies has no recorded calls with a similar title."
          render={list => (
            <ul className="space-y-3">
              {list.map((m, i) => (
                <li key={i}>
                  <p>
                    <span className="font-semibold">{m.title}</span>
                    <span className="text-muted"> {[m.date && readableDay(m.date), m.attendees.join(', ')].filter(Boolean).join(', ')}</span>
                  </p>
                  <ul className="list-disc space-y-0.5 pl-4 marker:text-muted">
                    {m.key_takeaways.map((t, j) => (
                      <li key={j}>{t}</li>
                    ))}
                  </ul>
                  {m.what_worked && (
                    <p className="mt-1">
                      <span className="font-medium text-good">What worked: </span>
                      {m.what_worked}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        />
      ) : (
        <Shell title="What worked in similar calls" Icon={Trophy} about="Lessons from your recorded calls with a similar title.">
          <p className="text-sm text-muted">
            This needs Fireflies. You can connect it in{' '}
            <a href="/setup#optional" className="text-accent underline underline-offset-2">
              Settings
            </a>
            .
          </p>
        </Shell>
      )}
      <PrepSection<AccountBrief>
        meetingId={meetingId}
        section="account-brief"
        title="The company"
        Icon={Building2}
        about="What the company does and what has happened there lately, searched on the web. Takes up to a minute."
        isEmpty={b => !b.company_overview && b.recent_signals.length === 0}
        empty="The web search found nothing useful about this company."
        render={brief => <CompanyBrief brief={brief} />}
      />
    </div>
  );
}

function PrepSection<T>({
  meetingId,
  section,
  title,
  about,
  Icon,
  empty,
  isEmpty = (data: T) => Array.isArray(data) && data.length === 0,
  render,
}: {
  meetingId: string;
  section: string;
  title: string;
  about: string;
  Icon: LucideIcon;
  empty?: string;
  isEmpty?: (data: T) => boolean;
  render: (data: T) => React.ReactNode;
}) {
  const { mode } = useApp();
  const { data, error, busy, run } = useTask<{ data: T }>(true);
  const url = `/api/prep/${meetingId}/${section}`;

  // Sections written before show right away; with sample data all of them do.
  useEffect(() => {
    void run(signal => (mode === 'sample' ? postJson(url, {}, signal) : postJsonOrNull(`${url}?peek=1`, {}, signal)));
  }, [mode, run, url]);
  const write = useCallback(() => run(signal => postJson(`${url}${data ? '?refresh=1' : ''}`, {}, signal)), [run, url, data]);

  return (
    <Shell
      title={title}
      Icon={Icon}
      about={about}
      action={
        data ? (
          <button
            type="button"
            onClick={write}
            disabled={busy}
            className="rounded-md p-1.5 text-muted transition hover:bg-soft hover:text-ink"
            title="Write it again"
            aria-label={`Write "${title}" again`}
          >
            {busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCcw className="h-3.5 w-3.5" />}
          </button>
        ) : (
          !busy && !error && <Button onClick={write}>Write it</Button>
        )
      }
    >
      {error && <ErrorNote error={error} onRetry={write} />}
      {busy && !data && <Working>{section === 'account-brief' ? 'Searching the web' : 'Writing'}</Working>}
      {data && (isEmpty(data.data) ? <p className="text-sm text-muted">{empty}</p> : render(data.data))}
    </Shell>
  );
}

function Shell({
  title,
  about,
  Icon,
  action,
  children,
}: {
  title: string;
  about: string;
  Icon: LucideIcon;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <header className="flex items-start justify-between gap-4">
        <div>
          <Eyebrow className="flex items-center gap-2 text-accent">
            <Icon className="h-3.5 w-3.5" aria-hidden /> {title}
          </Eyebrow>
          <p className="mt-0.5 text-xs text-muted">{about}</p>
        </div>
        {action}
      </header>
      {children && <div className="mt-3 text-sm leading-relaxed empty:hidden">{children}</div>}
    </section>
  );
}

function Agenda({ agenda }: { agenda: AgendaPhase[] }) {
  const total = agenda.reduce((sum, p) => sum + p.duration_min, 0);
  return (
    <>
      <ol className="space-y-3">
        {agenda.map((p, i) => (
          <li key={i} className="grid grid-cols-[56px_1fr] gap-3">
            <span className="pt-px text-right tabular-nums text-muted">{p.duration_min} min</span>
            <div>
              <p>
                <span className="font-semibold">{p.phase}</span>
                <span className="text-muted">: {p.goal}</span>
              </p>
              <ul className="list-disc space-y-0.5 pl-4 marker:text-muted">
                {p.talking_points.map((t, j) => (
                  <li key={j}>{t}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted">{total} minutes in total</p>
    </>
  );
}

function CompanyBrief({ brief }: { brief: AccountBrief }) {
  const { mode } = useApp();
  return (
    <>
      <p>{brief.company_overview}</p>
      {brief.recent_signals.length > 0 && (
        <ul className="mt-3 space-y-2">
          {brief.recent_signals.map((s, i) => (
            <li key={i}>
              <span className="font-medium">{s.headline}</span>
              {s.date && <span className="text-muted"> ({readableDay(s.date)})</span>}
              <span className="block text-muted">{s.relevance}</span>
              {s.url &&
                (mode === 'live' ? (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 break-all text-xs text-accent underline underline-offset-2"
                  >
                    {hostOf(s.url)} <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                  </a>
                ) : (
                  <span className="text-xs text-muted">{hostOf(s.url)}</span>
                ))}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
