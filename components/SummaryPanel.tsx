'use client';

import { useCallback, useEffect } from 'react';
import { CircleDot, RefreshCcw } from 'lucide-react';
import { postJson } from '@/lib/clientFetch';
import { readableDay } from '@/lib/format';
import type { Sentiment, Summary } from '@/lib/summary';
import { ErrorNote, Eyebrow, Spinner, Working } from './ui';
import { useTask } from './useTask';

const SENTIMENT: Record<Sentiment, { label: string; style: string }> = {
  high: { label: 'High interest', style: 'border-good/30 bg-good-tint text-good' },
  medium: { label: 'Some interest', style: 'border-attention/30 bg-attention-tint text-attention' },
  low: { label: 'Low interest', style: 'border-info/20 bg-info-tint text-info' },
  unknown: { label: 'Interest unclear', style: 'border-info/20 bg-info-tint text-info' },
};

interface Meta {
  engagementCount: number;
  transcriptCount: number;
}

/** What happened so far with this lead, what is owed, and what to do next. */
export function SummaryPanel({ leadId }: { leadId: string }) {
  const { data, error, busy, run } = useTask<{ summary: Summary; meta: Meta }>(true);
  const load = useCallback(
    (refresh: boolean) =>
      run(signal => postJson(`/api/summary/${leadId}${refresh ? '?refresh=1' : ''}`, {}, signal)),
    [leadId, run]
  );
  useEffect(() => {
    void load(false);
  }, [load]);

  const s = data?.summary;
  return (
    <section className="rounded-xl border border-line bg-white p-5" aria-busy={busy}>
      <header className="mb-3 flex items-center justify-between gap-3">
        <Eyebrow className="text-accent">Summary</Eyebrow>
        <div className="flex items-center gap-2">
          {s && (
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4 ${SENTIMENT[s.sentiment].style}`}
              title="Judged from the tone of the last messages, not measured"
            >
              {SENTIMENT[s.sentiment].label}
            </span>
          )}
          <button
            type="button"
            onClick={() => load(true)}
            disabled={busy}
            className="rounded-md p-1.5 text-muted transition hover:bg-soft hover:text-ink"
            title="Write it again"
            aria-label="Write the summary again"
          >
            {busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCcw className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {error ? (
        <ErrorNote error={error} onRetry={() => load(false)} />
      ) : !s ? (
        <Working>Reading the emails, calls and notes</Working>
      ) : (
        <div className="space-y-4 text-sm leading-relaxed">
          <ul className="list-disc space-y-1 pl-4 marker:text-muted">
            {s.summary.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
          <div className="grid gap-3 sm:grid-cols-2 wide:grid-cols-1">
            <div className="rounded-lg bg-soft p-3.5">
              <Eyebrow className="mb-1 text-muted">Next step</Eyebrow>
              <p className="font-medium">{s.suggested_action}</p>
            </div>
            {s.you_owe.length > 0 && (
              <div className="rounded-lg border border-attention/30 bg-attention-tint p-3.5">
                <Eyebrow className="mb-1 text-attention">You owe them</Eyebrow>
                <ul className="space-y-1">
                  {s.you_owe.map((o, i) => (
                    <li key={i} className="flex gap-2">
                      <CircleDot className="mt-1 h-3 w-3 shrink-0 text-attention" aria-hidden />
                      <span>{o}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {s.competitor_mentions.length > 0 && (
            <div>
              <Eyebrow className="mb-1.5 text-muted">Competitors that came up</Eyebrow>
              <ul className="space-y-1.5">
                {s.competitor_mentions.map((m, i) => (
                  <li key={i}>
                    <span className="font-medium">{m.competitor}</span>
                    {m.when && <span className="text-muted"> ({readableDay(m.when)})</span>}
                    <span className="text-ink">: {m.context}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.meta.engagementCount + data.meta.transcriptCount > 0 && (
            <p className="text-xs text-muted">
              From {data.meta.engagementCount} {data.meta.engagementCount === 1 ? 'entry' : 'entries'} in HubSpot
              {data.meta.transcriptCount > 0 &&
                ` and ${data.meta.transcriptCount} recorded ${data.meta.transcriptCount === 1 ? 'meeting' : 'meetings'}`}
              . Check it before you rely on it.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
