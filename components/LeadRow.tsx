'use client';

import Link from 'next/link';
import { formatEngagementType, leadDisplayName, leadStageName, relativeTime } from '@/lib/format';
import { awaitsYourReply, stuckInStage } from '@/lib/insights';
import type { ScoredLead } from '@/lib/score';
import { Pill, ScoreBadge } from './Badge';

/** One lead in a list: score, person, company, stage and last activity. */
export function LeadRow({ scored, stages }: { scored: ScoredLead; stages: Record<string, string> }) {
  const { lead, score, lastActivityIso } = scored;
  const p = lead.properties;
  const stuck = stuckInStage(lead);
  const type = p.hs_last_engagement_type;
  const detail = [p.hs_contact_job_title, p.hs_associated_contact_email].filter(Boolean).join(', ');

  return (
    <Link
      href={`/leads/${lead.id}`}
      className="grid grid-cols-[96px_1.3fr_1fr_150px_150px] items-center gap-4 border-b border-line px-6 py-2.5 transition last:border-b-0 hover:bg-soft"
    >
      <span className="flex flex-col gap-1">
        <ScoreBadge score={score} />
        {awaitsYourReply(lead) && <Pill variant="awaits-reply" label="Reply owed" />}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{leadDisplayName(p)}</span>
        <span className="block truncate text-xs text-muted">{detail}</span>
      </span>
      <span className="truncate text-sm text-ink">
        {p.hs_associated_company_name || p.hs_associated_company_domain || '-'}
      </span>
      <span className="flex min-w-0 flex-col gap-1 text-xs text-muted">
        <span className="truncate">{leadStageName(p, stages)}</span>
        {stuck.stuck && <Pill variant="stuck" label={`Stuck for ${stuck.daysInStage} days`} />}
      </span>
      <span className="text-right text-xs text-muted">
        {type && <span className="block">{formatEngagementType(type)}</span>}
        <span className="block text-muted">{relativeTime(lastActivityIso)}</span>
      </span>
    </Link>
  );
}
