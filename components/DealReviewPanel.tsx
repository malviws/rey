'use client';

import { useCallback, useEffect } from 'react';
import { ExternalLink, RefreshCcw } from 'lucide-react';
import { postJson } from '@/lib/clientFetch';
import type {
  DealReview,
  DealReviewMeta,
  DealReviewNextStep,
  DealReviewSignal,
  DealReviewStakeholder,
  StakeholderCategory,
} from '@/lib/dealReview';
import { readableDay } from '@/lib/format';
import { recordUrl } from '@/lib/hubspotLinks';
import { useApp } from './AppContext';
import { buttonClass } from './buttonClass';
import { Button, ErrorNote, Eyebrow, Working } from './ui';
import { useTask } from './useTask';

const SOURCES: Record<DealReview['timeline_read'][number]['source'], string> = {
  email: 'Email',
  call: 'Call',
  meeting: 'Meeting',
  meeting_transcript: 'Recorded call',
  note: 'Note',
  task: 'Task',
  stage_change: 'Stage',
};

/** Everything logged on a deal, read as one story: where it stands and what to do next. */
export function DealReviewPanel({ dealId }: { dealId: string }) {
  const { portal } = useApp();
  const { data, error, busy, run } = useTask<{ review: DealReview; meta: DealReviewMeta }>(true);
  const load = useCallback(
    (refresh: boolean) =>
      run(signal => postJson(`/api/deal-review/${encodeURIComponent(dealId)}${refresh ? '?refresh=1' : ''}`, {}, signal)),
    [dealId, run]
  );
  useEffect(() => {
    void load(false);
  }, [load]);

  if (error && !data) return <ErrorNote error={error} onRetry={() => load(false)} />;
  if (!data) {
    return (
      <div className="rounded-xl border border-line bg-white p-6">
        <Working>Reading every email, call, meeting and note of this deal. This takes up to a minute.</Working>
      </div>
    );
  }

  const { review: r, meta } = data;
  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-line border-l-accent bg-white p-6 [border-left-width:4px]">
        <header className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-bold tracking-tight">{meta.dealName}</h2>
            <p className="mt-0.5 text-sm text-muted">
              {[meta.companyName, meta.pipelineLabel, meta.stageLabel].filter(Boolean).join(', ')}
            </p>
          </div>
          <div className="flex gap-2">
            <a
              href={recordUrl(portal, 'deal', dealId)}
              {...(portal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={buttonClass('secondary')}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Open in HubSpot
            </a>
            <Button Icon={RefreshCcw} busy={busy} onClick={() => load(true)}>
              Review again
            </Button>
          </div>
        </header>
        <p className="leading-relaxed">{r.headline}</p>
        <p className="mt-3 text-xs text-muted">
          Based on {meta.engagementCount} {meta.engagementCount === 1 ? 'entry' : 'entries'} in HubSpot
          {meta.transcriptCount > 0 && ` and ${meta.transcriptCount} recorded ${meta.transcriptCount === 1 ? 'call' : 'calls'}`}.
          Check it before you rely on it.
        </p>
      </section>
      {error && <ErrorNote error={error} />}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Next steps" className="lg:col-span-2" accent>
          <ol className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
            {r.next_steps.map((step, i) => (
              <NextStep key={i} step={step} />
            ))}
          </ol>
        </Card>

        <Card title="Where it stands">
          <p>{r.stage_position.typical_motion}</p>
          <p className="mt-2 text-muted">{r.stage_position.pacing}</p>
        </Card>
        <Card title="People">
          <ul className="space-y-3">
            {r.stakeholder_map.map((s, i) => (
              <Stakeholder key={i} person={s} />
            ))}
          </ul>
        </Card>

        <Card title="Good signs">
          <Signals items={r.positive_signals} empty="None so far." />
        </Card>
        <Card title="Friction">
          <Signals items={r.friction_signals} empty="None in the history." />
        </Card>

        {r.outstanding_threads.length > 0 && (
          <Card title="Still unanswered">
            <Bullets items={r.outstanding_threads} />
          </Card>
        )}
        {r.risks.length > 0 && (
          <Card title="Risks in the next 30 days">
            <Bullets items={r.risks} />
          </Card>
        )}
        {r.could_have_been_done && r.could_have_been_done.length > 0 && (
          <Card title="What could have been done differently" className="lg:col-span-2">
            <Bullets items={r.could_have_been_done} />
          </Card>
        )}

        <Card title="How it went" className="lg:col-span-2">
          <ol className="space-y-3.5">
            {r.timeline_read.map((t, i) => (
              <li key={i} className="grid gap-x-5 sm:grid-cols-[110px_1fr]">
                <p className="text-xs leading-relaxed text-muted">
                  {t.date ? readableDay(t.date) : 'No date'}
                  <span className="block font-medium text-ink">{SOURCES[t.source] ?? t.source}</span>
                </p>
                <div>
                  <p>{t.one_liner}</p>
                  {t.read && <p className="text-muted">{t.read}</p>}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}

function Card({
  title,
  accent = false,
  className = '',
  children,
}: {
  title: string;
  accent?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`rounded-xl border border-line bg-white p-5 text-sm leading-relaxed ${className}`}>
      <Eyebrow className={`mb-3 ${accent ? 'text-accent' : 'text-ink'}`}>{title}</Eyebrow>
      {children}
    </section>
  );
}

const PRIORITY: Record<DealReviewNextStep['priority'], { label: string; style: string }> = {
  now: { label: 'Now', style: 'border-urgent/30 bg-urgent-tint text-urgent' },
  soon: { label: 'Soon', style: 'border-attention/30 bg-attention-tint text-attention' },
  later: { label: 'Later', style: 'border-info/20 bg-info-tint text-info' },
};

function NextStep({ step }: { step: DealReviewNextStep }) {
  const { label, style } = PRIORITY[step.priority];
  return (
    <li>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{step.title}</span>
        <Tag label={label} style={style} />
        {step.when && <span className="text-xs text-muted">{step.when}</span>}
      </div>
      <p className="mt-0.5">{step.detail}</p>
    </li>
  );
}

const CATEGORY: Record<StakeholderCategory, { label: string; style: string }> = {
  decision_maker: { label: 'Decides', style: 'border-accent/40 bg-accent-tint text-accent' },
  champion: { label: 'Champion', style: 'border-good/30 bg-good-tint text-good' },
  supporter: { label: 'Supporter', style: 'border-info/20 bg-info-tint text-info' },
  blocker: { label: 'Against it', style: 'border-urgent/30 bg-urgent-tint text-urgent' },
  unknown: { label: 'Role unclear', style: 'border-line bg-white text-muted' },
};

function Stakeholder({ person: s }: { person: DealReviewStakeholder }) {
  const { label, style } = CATEGORY[s.category] ?? CATEGORY.unknown;
  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold">{s.name}</span>
        {s.role && <span className="text-muted">{s.role}</span>}
        <Tag label={label} style={style} />
      </div>
      <p className="text-muted">{s.presence}</p>
    </li>
  );
}

function Tag({ label, style }: { label: string; style: string }) {
  return (
    <span className={`whitespace-nowrap rounded-full border px-2 text-[11px] font-semibold leading-[18px] ${style}`}>{label}</span>
  );
}

function Signals({ items, empty }: { items: DealReviewSignal[]; empty: string }) {
  if (items.length === 0) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {items.map((s, i) => (
        <li key={i}>
          <p>
            {s.what}
            {s.date && <span className="whitespace-nowrap text-xs text-muted"> {readableDay(s.date)}</span>}
          </p>
          {s.read && <p className="text-muted">{s.read}</p>}
        </li>
      ))}
    </ul>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-4 marker:text-muted">
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );
}
