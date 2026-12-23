'use client';

import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { leadDisplayName } from '@/lib/format';
import { awaitsYourReply } from '@/lib/insights';
import type { Score, ScoredLead } from '@/lib/score';
import { LeadRow } from './LeadRow';

const SCORES: Score[] = ['hot', 'warm', 'cold'];

/** All leads with a search box and filters by score, open reply and stage. */
export function FilterableLeadList({
  scored,
  stages,
  stageNames,
  initialQuery = '',
}: {
  scored: ScoredLead[];
  /** Stages that at least one lead is in, in pipeline order. */
  stages: string[];
  stageNames: Record<string, string>;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [scores, setScores] = useState<ReadonlySet<Score>>(new Set());
  const [stageFilter, setStageFilter] = useState<ReadonlySet<string>>(new Set());
  const [replyOnly, setReplyOnly] = useState(false);

  // An empty filter means everything, so one click on "Hot" shows just the hot ones.
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return scored.filter(({ lead, score }) => {
      const p = lead.properties;
      if (scores.size > 0 && !scores.has(score)) return false;
      if (stageFilter.size > 0 && !stageFilter.has(p.hs_pipeline_stage ?? '')) return false;
      if (replyOnly && !awaitsYourReply(lead)) return false;
      if (!words) return true;
      return [leadDisplayName(p), p.hs_associated_company_name, p.hs_associated_contact_email]
        .filter((v): v is string => !!v)
        .some(v => v.toLowerCase().includes(words));
    });
  }, [scored, query, scores, stageFilter, replyOnly]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Name, company or email"
            aria-label="Search leads"
            className="w-64 rounded-lg border border-line bg-white py-1.5 pl-8 pr-8 text-sm placeholder:text-muted"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear the search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {SCORES.map(s => (
            <Chip key={s} active={scores.has(s)} onClick={() => setScores(toggled(scores, s))}>
              <span className="capitalize">{s}</span>
            </Chip>
          ))}
          <Chip active={replyOnly} onClick={() => setReplyOnly(r => !r)}>
            Reply owed
          </Chip>
        </div>
        {stages.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {stages.map(id => (
              <Chip key={id} active={stageFilter.has(id)} onClick={() => setStageFilter(toggled(stageFilter, id))}>
                {stageNames[id] ?? id}
              </Chip>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="grid grid-cols-[96px_1.3fr_1fr_150px_150px] gap-4 border-b border-line bg-ground px-6 py-2 text-xs text-muted">
          <span>Score</span>
          <span>Lead</span>
          <span>Company</span>
          <span>Stage</span>
          <span className="text-right">Last contact</span>
        </div>
        {shown.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted">No leads match these filters.</p>
        ) : (
          shown.map(s => <LeadRow key={s.lead.id} scored={s} stages={stageNames} />)
        )}
      </div>
      {shown.length < scored.length && (
        <p className="text-xs text-muted">
          {shown.length} of {scored.length} leads shown
        </p>
      )}
    </div>
  );
}

function toggled<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
        active ? 'border-accent bg-accent-tint text-accent' : 'border-line bg-white text-muted hover:border-ink hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}
