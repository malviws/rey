'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, MailOpen, MousePointerClick, Phone, RefreshCcw, Reply, type LucideIcon } from 'lucide-react';
import type { ActivityEvent, ActivityType } from '@/lib/activity';
import { callResultLabel } from '@/lib/callResults';
import { getJson, toUiError, type UiError } from '@/lib/clientFetch';
import { ErrorNote, Eyebrow, Spinner } from './ui';

const ICONS: Record<ActivityType, LucideIcon> = {
  reply: Reply,
  open: MailOpen,
  click: MousePointerClick,
  meeting: Calendar,
  call: Phone,
};

const POLL_MS = 60_000;

function shortAge(iso: string): string {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(minutes)) return '';
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}

/** Replies, opens, clicks, calls and meetings of the last 48 hours. */
export function ActivityFeed() {
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<UiError | null>(null);

  const load = useCallback(async (refresh: boolean) => {
    setBusy(true);
    try {
      const res = await getJson<{ events: ActivityEvent[] }>(`/api/activity${refresh ? '?refresh=1' : ''}`);
      setEvents(res?.events ?? []);
      setError(null);
    } catch (e) {
      setError(toUiError(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
    // Nobody is looking at a tab in the background, so it doesn't have to ask.
    const timer = setInterval(() => {
      if (!document.hidden) void load(false);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <header className="flex items-center justify-between px-4 py-3">
        <Eyebrow className="text-ink">Activity, last 48 hours</Eyebrow>
        <button
          type="button"
          onClick={() => load(true)}
          className="rounded p-1 text-muted transition hover:bg-soft hover:text-ink"
          title="Load again"
          aria-label="Load the activity again"
        >
          {busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCcw className="h-3.5 w-3.5" />}
        </button>
      </header>
      {error && (
        <div className="px-4 pb-4">
          <ErrorNote error={error} />
        </div>
      )}
      {events?.length === 0 && !error && (
        <p className="border-t border-line px-4 py-6 text-center text-xs text-muted">
          Nothing in the last 48 hours.
        </p>
      )}
      {events && events.length > 0 && (
        <ul className="max-h-[348px] overflow-y-auto">
          {events.map(e => (
            <ActivityRow key={e.id} event={e} />
          ))}
        </ul>
      )}
      {!events && !error && <div className="h-[348px] animate-pulse border-t border-line bg-ground" />}
    </section>
  );
}

function ActivityRow({ event }: { event: ActivityEvent }) {
  const Icon = ICONS[event.type];
  const who = event.leadName || event.fromEmail;
  const title = who ? [who, event.company].filter(Boolean).join(', ') : event.subject;
  const result = event.type === 'call' ? callResultLabel(event.disposition) : '';
  const detail =
    event.type === 'call'
      ? [result, event.durationMin ? `${event.durationMin} min` : ''].filter(Boolean).join(', ') || (who ? event.subject : '')
      : who
        ? event.subject
        : '';
  const href =
    event.type === 'meeting'
      ? `/meetings/${event.id.replace('meeting-', '')}`
      : event.leadId
        ? `/leads/${event.leadId}`
        : null;

  const content = (
    <>
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          event.type === 'reply' ? 'bg-accent text-white' : 'bg-soft text-ink'
        }`}
      >
        <Icon className="h-3.5 w-3.5" aria-label={event.type} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-xs font-medium">{title}</span>
          <span className="shrink-0 text-[11px] tabular-nums text-muted">{shortAge(event.timestamp)}</span>
        </span>
        {detail && <span className="block truncate text-xs text-muted">{detail}</span>}
      </span>
    </>
  );
  return (
    <li className="border-t border-line">
      {href ? (
        <Link href={href} className="flex items-center gap-2.5 px-4 py-2 transition hover:bg-soft">
          {content}
        </Link>
      ) : (
        <div className="flex items-center gap-2.5 px-4 py-2">{content}</div>
      )}
    </li>
  );
}
