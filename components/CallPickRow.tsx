import { Mail, Phone } from 'lucide-react';
import { daysAgo } from '@/lib/dates';

export interface CallPerson {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  email: string | null;
  /** False if the name is the title of the row already. */
  showName?: boolean;
}

/** One suggested call: who, why now, a first sentence, and how to reach them. */
export function CallPickRow({
  number,
  title,
  subtitle,
  priority,
  guess,
  daysSince,
  reason,
  opener,
  people,
  link,
}: {
  number: number;
  title: string;
  subtitle: string;
  priority: 'high' | 'medium' | 'low';
  /** The reason is Rey's guess rather than something from the history. */
  guess: boolean;
  daysSince: number | null;
  reason: string;
  opener: string;
  people: CallPerson[];
  link: { href: string; label: string; external: boolean };
}) {
  const since = daysSince === null ? 'no contact yet' : `last contact ${daysAgo(daysSince)}`;
  return (
    <li className="grid grid-cols-[24px_1fr] gap-x-3 border-b border-line py-3.5 pl-4 pr-5 last:border-b-0 lg:grid-cols-[24px_1fr_300px] lg:gap-x-5">
      <span className="pt-px text-right text-sm font-semibold tabular-nums text-muted">{number}</span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="font-semibold">{title}</h3>
          <PriorityPill priority={priority} />
          {guess && (
            <span
              className="rounded-full border border-info/20 bg-info-tint px-2 text-[11px] font-semibold leading-[18px] text-info"
              title="There is little history, so this reason is a guess"
            >
              Guess
            </span>
          )}
          <span className="text-xs text-muted">{[subtitle, since].filter(Boolean).join(', ')}</span>
          <a
            href={link.href}
            {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="text-xs font-medium text-accent hover:underline hover:underline-offset-2"
          >
            {link.label}
          </a>
        </div>
        <p className="mt-1 text-sm leading-relaxed">{reason}</p>
        {opener && <p className="text-sm leading-relaxed text-muted">&ldquo;{opener}&rdquo;</p>}
      </div>
      <ul className="col-start-2 mt-3 space-y-2 lg:col-start-3 lg:mt-0">
        {people.map(p => (
          <li key={p.id} className="text-sm leading-snug">
            {(p.showName ?? true) && (
              <p>
                <span className="font-medium">{p.name}</span>
                {p.role && <span className="text-muted">, {p.role}</span>}
              </p>
            )}
            <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1">
              {p.phone && (
                <a href={`tel:${p.phone.replace(/[^\d+]/g, '')}`} className={CONTACT_LINK}>
                  <Phone className="h-3.5 w-3.5" aria-hidden /> {p.phone}
                </a>
              )}
              {p.email && (
                <a href={`mailto:${p.email}`} className={CONTACT_LINK} title={p.email} aria-label={`Email ${p.name}`}>
                  <Mail className="h-3.5 w-3.5" aria-hidden /> Email
                </a>
              )}
              {!p.phone && !p.email && <span className="text-xs text-muted">No phone number or email in HubSpot</span>}
            </p>
          </li>
        ))}
      </ul>
    </li>
  );
}

const CONTACT_LINK = 'inline-flex items-center gap-1.5 text-[13px] font-medium text-accent hover:underline hover:underline-offset-2';

function PriorityPill({ priority }: { priority: 'high' | 'medium' | 'low' }) {
  const style = {
    high: 'border-urgent/30 bg-urgent-tint text-urgent',
    medium: 'border-attention/30 bg-attention-tint text-attention',
    low: 'border-info/20 bg-info-tint text-info',
  }[priority];
  return (
    <span className={`rounded-full border px-2 text-[11px] font-semibold capitalize leading-[18px] ${style}`}>{priority}</span>
  );
}
