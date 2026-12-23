'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { RefreshCcw } from 'lucide-react';
import type { GoalsPayload } from '@/app/api/goals/route';
import { getJson } from '@/lib/clientFetch';

const ROWS = [
  { key: 'calls', label: 'Calls' },
  { key: 'emails', label: 'Emails' },
  { key: 'meetings', label: 'Meetings' },
] as const;

/** Calls, emails and meetings logged in HubSpot, against the daily goals. */
export function GoalTracker() {
  const pathname = usePathname();
  const [data, setData] = useState<GoalsPayload | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  const load = useCallback(async () => {
    setState('loading');
    try {
      setData(await getJson<GoalsPayload>('/api/goals'));
      setState('ready');
    } catch {
      // The pages next to it already say what is wrong with the connection.
      setState('failed');
    }
  }, []);

  // Counts change while working, so they are read again when changing pages.
  useEffect(() => {
    void load();
  }, [load, pathname]);

  return (
    <div className="border-t border-line px-5 py-3">
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Goals</div>
        <button
          type="button"
          onClick={load}
          className="rounded p-1 text-muted transition hover:bg-white hover:text-ink"
          title="Count again"
          aria-label="Count again"
        >
          <RefreshCcw className={`h-3 w-3 ${state === 'loading' ? 'animate-spin' : ''}`} />
        </button>
      </div>
      {state === 'failed' ? (
        <p className="mt-1 text-xs text-muted">The numbers could not be loaded.</p>
      ) : (
        <div className="mt-1 grid grid-cols-2 gap-x-4">
          <Column title="Today" counts={data?.today} goals={data?.goals.today} bar="bg-accent" />
          <Column title="This week" counts={data?.week} goals={data?.goals.week} bar="bg-info" />
        </div>
      )}
    </div>
  );
}

type Counts = Record<(typeof ROWS)[number]['key'], number>;

function Column({ title, counts, goals, bar }: { title: string; counts?: Counts; goals?: Counts; bar: string }) {
  return (
    <div>
      <div className="text-xs font-medium">{title}</div>
      {ROWS.map(({ key, label }) => {
        const count = counts?.[key] ?? 0;
        const goal = goals?.[key] ?? 0;
        const percent = goal > 0 ? Math.min(100, (count / goal) * 100) : 0;
        return (
          <div key={key} className="mt-1.5">
            <div className="flex items-baseline justify-between text-[11px] leading-4">
              <span className="text-muted">{label}</span>
              <span className="tabular-nums">
                {counts ? count : '-'}
                <span className="text-muted">/{goals ? goal : '-'}</span>
              </span>
            </div>
            <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-line">
              <div className={`h-full transition-all duration-300 ${bar}`} style={{ width: `${percent}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
