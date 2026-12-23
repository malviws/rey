import { getHubSpotClient, type HubSpotContact } from './hubspot';
import { classifyRegion, type Region } from './regions';
import { getCached, setCached } from './cache';
import { localDateKey } from './dates';

/**
 * Call list by time zone, for contacts in Asia-Pacific and the Americas. No AI
 * involved: every contact with a phone number is sorted into a region and time
 * zone, so overseas calls can be made in one go at a sensible local hour.
 *
 * Whether now is a good time to call is worked out in the browser from the
 * time zone, so it stays right as the day goes on.
 */

export interface RegionalContact {
  id: string;
  name: string;
  company: string;
  role: string;
  email: string | null;
  phone: string;
  region: Exclude<Region, 'OTHER'>;
  /** IANA timezone, e.g. "Asia/Kolkata". */
  tz: string;
  country: string;
  /** Whether the region came from the phone code or the country field. */
  source: 'phone' | 'country';
  lifecycle: string;
  isCustomer: boolean;
  lastContactedIso: string | null;
}

export interface TimezoneCallListPayload {
  apac: RegionalContact[];
  americas: RegionalContact[];
  meta: {
    generatedAt: string;
    consideredContacts: number;
    withPhone: number;
  };
}

interface CacheEntry {
  payload: TimezoneCallListPayload;
  dateKey: string;
}

function contactName(p: HubSpotContact['properties']): string {
  return [p.firstname, p.lastname].filter(Boolean).join(' ') || p.email || 'Unknown contact';
}

export async function generateTimezoneCallList(
  ownerId: number,
  options: { refresh?: boolean } = {}
): Promise<TimezoneCallListPayload> {
  const cacheKey = `${ownerId}-${localDateKey()}`;
  if (!options.refresh) {
    const hit = await getCached<CacheEntry>('timezone-call-list', cacheKey);
    if (hit && hit.dateKey === localDateKey()) return hit.payload;
  }

  const hs = getHubSpotClient();
  const contacts = await hs.searchAllContactsByOwner(ownerId);

  let withPhone = 0;
  const apac: RegionalContact[] = [];
  const americas: RegionalContact[] = [];

  for (const c of contacts) {
    const p = c.properties;
    const phone = p.phone || p.mobilephone || '';
    if (!phone) continue; // can't call without a number
    withPhone++;

    const country = p.country || p.hs_country_region_code || '';
    const cls = classifyRegion(phone, country);
    if (cls.region === 'OTHER') continue;
    if (cls.source === 'none') continue;

    const lifecycle = (p.lifecyclestage || '').toLowerCase();
    const rc: RegionalContact = {
      id: c.id,
      name: contactName(p),
      company: p.company || '',
      role: p.jobtitle || '',
      email: p.email || null,
      phone,
      region: cls.region,
      tz: cls.tz,
      country: cls.country,
      source: cls.source === 'phone' ? 'phone' : 'country',
      lifecycle,
      isCustomer: lifecycle === 'customer',
      lastContactedIso: p.notes_last_contacted || null,
    };
    if (cls.region === 'APAC') apac.push(rc);
    else americas.push(rc);
  }

  // Customers first, then by name. The browser re-sorts by who can be called
  // right now, since it knows the current time.
  const order = (a: RegionalContact, b: RegionalContact) => {
    if (a.isCustomer !== b.isCustomer) return a.isCustomer ? -1 : 1;
    return a.name.localeCompare(b.name);
  };
  apac.sort(order);
  americas.sort(order);

  const payload: TimezoneCallListPayload = {
    apac,
    americas,
    meta: {
      generatedAt: new Date().toISOString(),
      consideredContacts: contacts.length,
      withPhone,
    },
  };

  await setCached('timezone-call-list', cacheKey, { payload, dateKey: localDateKey() });
  return payload;
}
