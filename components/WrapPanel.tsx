'use client';

import { useCallback, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Check, Mail, Phone, RefreshCcw, type LucideIcon } from 'lucide-react';
import type { WrapPayload } from '@/app/api/wrap/route';
import { postJson } from '@/lib/clientFetch';
import { Button, ErrorNote, Eyebrow, Working } from './ui';
import { useTask } from './useTask';

/** What got done today, what moved, and where to start tomorrow. */
export function WrapPanel() {
  const { data, error, busy, run } = useTask<WrapPayload>(true);
  const load = useCallback(
    (refresh: boolean) => run(signal => postJson(`/api/wrap${refresh ? '?refresh=1' : ''}`, {}, signal)),
    [run]
  );
  useEffect(() => {
    void load(false);
  }, [load]);

  if (error && !data) return <ErrorNote error={error} onRetry={() => load(false)} />;
  if (!data) {
    return (
      <div className="rounded-xl border border-line bg-white p-6">
        <Working>Looking back at your day</Working>
      </div>
    );
  }

  const { wrap, activity, movements, pending, meta } = data;
  const written = new Date(meta.generatedAt);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {written.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, as of{' '}
          {written.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
        </p>
        <Button Icon={RefreshCcw} busy={busy} onClick={() => load(true)}>
          Update
        </Button>
      </div>
      {error && <ErrorNote error={error} />}

      <section className="grid grid-cols-3 gap-4">
        <Count Icon={Phone} label="Calls" value={activity.calls} />
        <Count Icon={Mail} label="Emails sent" value={activity.emails} />
        <Count Icon={Calendar} label="Meetings" value={activity.meetings} />
      </section>

      <section className="rounded-xl border border-line bg-white p-6">
        <Eyebrow className="mb-2 text-accent">Today</Eyebrow>
        <p className="leading-relaxed">{wrap.summary}</p>
        {wrap.highlights.length > 0 && (
          <ul className="mt-4 space-y-1.5 text-sm">
            {wrap.highlights.map((h, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-hidden />
                <span>{h}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {movements.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-line bg-white">
          <Eyebrow className="border-b border-line px-6 py-3 text-ink">Moved to another stage ({movements.length})</Eyebrow>
          <ul>
            {movements.map(m => (
              <li key={m.leadId} className="border-b border-line last:border-b-0">
                <Link
                  href={`/leads/${m.leadId}`}
                  className="flex items-center justify-between gap-4 px-6 py-2.5 text-sm transition hover:bg-soft"
                >
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{m.leadName}</span>
                    {m.company && <span className="text-muted">, {m.company}</span>}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden /> {m.newStage}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-line border-l-accent bg-white p-6 [border-left-width:4px]">
        <Eyebrow className="mb-2 text-accent">Tomorrow</Eyebrow>
        <p className="leading-relaxed">{wrap.tomorrows_focus}</p>
        <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4">
          <Waiting label="Replies owed" value={pending.replies} />
          <Waiting label="On the call list" value={pending.callList} />
          <Waiting label="Going cold" value={pending.goingCold} />
        </dl>
      </section>
    </div>
  );
}

function Count({ Icon, label, value }: { Icon: LucideIcon; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-white px-5 py-4">
      <p className="flex items-center gap-2 text-xs text-muted">
        <Icon className="h-3.5 w-3.5 text-accent" aria-hidden /> {label}
      </p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Waiting({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
