import Link from 'next/link';
import { ArrowLeft, ExternalLink, Mail, Phone } from 'lucide-react';
import { portalRef } from '@/lib/config';
import { formatEngagementType, leadDisplayName, leadStageName, relativeTime } from '@/lib/format';
import { recordUrl } from '@/lib/hubspotLinks';
import type { HubSpotContact } from '@/lib/hubspot';
import { awaitsYourReply, stuckInStage } from '@/lib/insights';
import type { ScoredLead } from '@/lib/score';
import type { TimelineSummary } from '@/lib/timeline';
import { Pill, ScoreBadge } from './Badge';
import { buttonClass } from './buttonClass';

/** Who the lead is, how to reach them, and the state of the conversation at a glance. */
export function LeadHeader({
  scored,
  contact,
  summary,
  stages,
}: {
  scored: ScoredLead;
  contact: HubSpotContact | null;
  summary: TimelineSummary;
  stages: Record<string, string>;
}) {
  const { lead, score, lastActivityIso } = scored;
  const p = lead.properties;
  const email = contact?.properties.email || p.hs_associated_contact_email || '';
  const phones = [...new Set([contact?.properties.phone, contact?.properties.mobilephone].filter((n): n is string => !!n))];
  const jobTitle = contact?.properties.jobtitle || p.hs_contact_job_title || '';
  const stuck = stuckInStage(lead);
  const lastContact = p.hs_last_engagement_type
    ? `${formatEngagementType(p.hs_last_engagement_type)}, ${relativeTime(lastActivityIso)}`
    : relativeTime(lastActivityIso);

  return (
    <div className="border-b border-line bg-white">
      <div className="mx-auto max-w-7xl px-6 pb-4 pt-4">
        <Link href="/leads" className="inline-flex items-center gap-1 text-xs text-muted transition hover:text-ink">
          <ArrowLeft className="h-3 w-3" aria-hidden /> All leads
        </Link>

        <div className="mt-2 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold tracking-tight">{leadDisplayName(p)}</h2>
              <ScoreBadge score={score} />
              {awaitsYourReply(lead) && <Pill variant="awaits-reply" label="Reply owed" />}
              {stuck.stuck && <Pill variant="stuck" label={`Stuck for ${stuck.daysInStage} days`} />}
            </div>
            <p className="mt-0.5 text-sm text-muted">
              {[jobTitle, p.hs_associated_company_name || p.hs_associated_company_domain].filter(Boolean).join(', ')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {phones.map(n => (
              <a key={n} href={`tel:${n.replace(/[^\d+]/g, '')}`} className={buttonClass('secondary')}>
                <Phone className="h-3.5 w-3.5" aria-hidden /> {n}
              </a>
            ))}
            {email && (
              <a href={`mailto:${email}`} className={buttonClass('secondary')}>
                <Mail className="h-3.5 w-3.5" aria-hidden /> {email}
              </a>
            )}
            {contact && (
              <a
                href={recordUrl(portalRef(), 'contact', contact.id)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass('secondary')}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Open in HubSpot
              </a>
            )}
          </div>
        </div>

        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <Stat label="Stage" value={leadStageName(p, stages)} />
          <Stat label="Last contact" value={lastContact} />
          <Stat label="Emails" value={summary.emails} />
          <Stat label="Calls" value={summary.calls} />
          <Stat label="Meetings" value={summary.meetings} />
          <Stat label="Notes" value={summary.notes} />
          <Stat label="Tasks" value={summary.tasks} />
        </dl>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
