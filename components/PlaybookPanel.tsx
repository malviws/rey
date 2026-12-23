'use client';

import { useCallback, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Calendar,
  Lightbulb,
  ListChecks,
  Mail,
  Phone,
  RefreshCcw,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { postJson } from '@/lib/clientFetch';
import type { Playbook, PlaybookPick } from '@/lib/playbook';
import { ErrorNote, Eyebrow, Spinner } from './ui';
import { useTask } from './useTask';

const ICONS: Record<PlaybookPick['type'], LucideIcon> = {
  meeting: Calendar,
  reply: Mail,
  call: Phone,
  sequence: ListChecks,
  unfreeze: ArrowUpRight,
  breakup: XCircle,
  other: Lightbulb,
};

/** The briefing for the day with the six to ten things to do first. */
export function PlaybookPanel() {
  const { data, error, busy, run } = useTask<{ playbook: Playbook }>(true);

  const load = useCallback(
    (refresh: boolean) => run(signal => postJson(`/api/playbook${refresh ? '?refresh=1' : ''}`, {}, signal)),
    [run]
  );
  useEffect(() => {
    void load(false);
  }, [load]);

  const playbook = data?.playbook;
  return (
    <section className="space-y-3" aria-busy={busy}>
      <div className="rounded-xl border border-line border-l-accent bg-white p-5 [border-left-width:4px]">
        <header className="mb-2 flex items-center justify-between">
          <Eyebrow className="text-accent">Your day</Eyebrow>
          <button
            type="button"
            onClick={() => load(true)}
            disabled={busy}
            className="rounded-md p-1.5 text-muted transition hover:bg-soft hover:text-ink"
            title="Write it again"
            aria-label="Write it again"
          >
            {busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCcw className="h-3.5 w-3.5" />}
          </button>
        </header>
        {error ? (
          <ErrorNote error={error} onRetry={() => load(false)} />
        ) : playbook ? (
          <p className="text-[15px] leading-relaxed">{playbook.brief}</p>
        ) : (
          <div role="status" className="space-y-2">
            <span className="sr-only">Rey is planning your day</span>
            {['w-full', 'w-5/6', 'w-4/6'].map(width => (
              <div key={width} className={`h-4 animate-pulse rounded bg-soft ${width}`} />
            ))}
          </div>
        )}
      </div>

      {playbook ? (
        <ol className="overflow-hidden rounded-xl border border-line bg-white">
          {playbook.picks.map((pick, i) => (
            <PickRow key={i} pick={pick} number={i + 1} />
          ))}
        </ol>
      ) : (
        !error && <div className="h-[448px] animate-pulse rounded-xl border border-line bg-white" />
      )}
    </section>
  );
}

function PickRow({ pick, number }: { pick: PlaybookPick; number: number }) {
  const Icon = ICONS[pick.type];
  return (
    <li className="border-b border-line last:border-b-0">
      <Link
        href={pick.href}
        className="group grid grid-cols-[20px_32px_1fr_56px] items-center gap-3.5 px-5 py-2.5 transition hover:bg-soft"
      >
        <span className="text-right text-sm tabular-nums text-muted">{number}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-soft text-ink transition group-hover:bg-accent group-hover:text-white">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{pick.action}</span>
          <span className="block truncate text-xs text-muted">{pick.reason}</span>
        </span>
        <span className="text-right text-xs tabular-nums text-muted">{pick.estimateMin} min</span>
      </Link>
    </li>
  );
}
