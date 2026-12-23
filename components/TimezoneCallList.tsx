'use client';

import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Mail, Phone } from 'lucide-react';
import { recordUrl } from '@/lib/hubspotLinks';
import type { RegionalContact, TimezoneCallListPayload } from '@/lib/timezoneCallList';
import { useApp } from './AppContext';
import { buttonClass } from './buttonClass';
import { Empty, Eyebrow } from './ui';

type Moment = 'good' | 'edge' | 'off';

interface LocalTime {
  /** "14:32" */
  time: string;
  /** "Mon" */
  weekday: string;
  moment: Moment;
}

/** The time at the contact's end, and whether it is a good moment to call. */
function localTime(timeZone: string, now: Date): LocalTime {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    }).formatToParts(now);
    const get = (type: string) => parts.find(p => p.type === type)?.value ?? '';
    const weekday = get('weekday');
    const hour = Number(get('hour'));
    let moment: Moment = 'off';
    if (weekday !== 'Sat' && weekday !== 'Sun') {
      if (hour >= 9 && hour < 17) moment = 'good';
      else if (hour === 8 || hour === 17 || hour === 18) moment = 'edge';
    }
    return { time: `${get('hour')}:${get('minute')}`, weekday, moment };
  } catch {
    return { time: '--:--', weekday: '', moment: 'off' };
  }
}

const MOMENTS: Record<Moment, { order: number; label: string; style: string }> = {
  good: { order: 0, label: 'Good time to call', style: 'border-good/30 bg-good-tint text-good' },
  edge: { order: 1, label: 'Early or late there', style: 'border-attention/30 bg-attention-tint text-attention' },
  off: { order: 2, label: 'Outside office hours', style: 'border-info/20 bg-info-tint text-info' },
};

export function TimezoneCallList({ data, serverNow }: { data: TimezoneCallListPayload; serverNow: number }) {
  // Starts with the server's time, so the first render is the same on both sides.
  const [now, setNow] = useState(() => new Date(serverNow));
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="space-y-8">
      <Region title="Asia-Pacific" contacts={data.apac} now={now} />
      <Region title="Americas" contacts={data.americas} now={now} />
      <p className="text-xs text-muted">
        Found {data.apac.length + data.americas.length} of your {data.meta.withPhone} contacts with a phone number in these regions.
        The region comes from the country code of the number, or from the country in HubSpot. A good time to call is 9:00 to 17:00
        there, on a weekday.
      </p>
    </div>
  );
}

function Region({ title, contacts, now }: { title: string; contacts: RegionalContact[]; now: Date }) {
  const rows = useMemo(
    () =>
      contacts
        .map(contact => ({ contact, local: localTime(contact.tz, now) }))
        .sort(
          (a, b) =>
            MOMENTS[a.local.moment].order - MOMENTS[b.local.moment].order ||
            Number(b.contact.isCustomer) - Number(a.contact.isCustomer) ||
            a.contact.name.localeCompare(b.contact.name)
        ),
    [contacts, now]
  );
  const good = rows.filter(r => r.local.moment === 'good').length;

  return (
    <section>
      <div className="mb-2 flex items-baseline gap-3">
        <Eyebrow className="text-ink">{title}</Eyebrow>
        <span className="text-xs text-muted">
          {contacts.length} {contacts.length === 1 ? 'contact' : 'contacts'}, {good} at a good time to call
        </span>
      </div>
      {rows.length === 0 ? (
        <Empty>No contact with a phone number there.</Empty>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-line bg-white">
          {rows.map(({ contact, local }) => (
            <ContactRow key={contact.id} contact={contact} local={local} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ContactRow({ contact: c, local }: { contact: RegionalContact; local: LocalTime }) {
  const { portal } = useApp();
  const { label, style } = MOMENTS[local.moment];
  return (
    <li className="grid grid-cols-[132px_1fr_auto] items-center gap-5 border-b border-line px-5 py-3 last:border-b-0">
      <div>
        <p className="text-lg font-semibold tabular-nums leading-tight">{local.time}</p>
        <p className="text-xs text-muted">
          {local.weekday}, {c.country}
        </p>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{c.name}</span>
          <span className={`rounded-full border px-2 text-[11px] font-semibold leading-[18px] ${style}`}>{label}</span>
          {c.isCustomer && (
            <span className="rounded-full border border-line bg-white px-2 text-[11px] font-semibold leading-[18px] text-muted">
              Customer
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-sm text-muted">
          {[c.role, c.company].filter(Boolean).join(', ')}
          {c.source === 'country' && <span title="The number has no country code"> (time zone from the country)</span>}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`} className={buttonClass('secondary')}>
          <Phone className="h-3.5 w-3.5" aria-hidden /> {c.phone}
        </a>
        {c.email && (
          <a href={`mailto:${c.email}`} className={buttonClass('secondary')} title={c.email} aria-label={`Email ${c.name}`}>
            <Mail className="h-3.5 w-3.5" aria-hidden />
          </a>
        )}
        <a
          href={recordUrl(portal, 'contact', c.id)}
          {...(portal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className={buttonClass('secondary')}
          title="Open in HubSpot"
          aria-label={`Open ${c.name} in HubSpot`}
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      </div>
    </li>
  );
}
