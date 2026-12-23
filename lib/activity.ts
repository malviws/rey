import { memoryMap } from './cache';
import { leadDisplayName } from './format';
import { getHubSpotClient } from './hubspot';

export type ActivityType = 'reply' | 'open' | 'click' | 'meeting' | 'call';

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  timestamp: string;
  fromEmail: string;
  subject: string;
  preview: string;
  leadId?: string;
  leadName?: string;
  company?: string;
  durationMin?: number;
  disposition?: string;
}

interface CacheEntry {
  events: ActivityEvent[];
  ts: number;
}
const CACHE_TTL_MS = 30_000;

const WINDOW_HOURS = 48;
const RESULT_CAP = 50;

interface RawEmail {
  id: string;
  properties: Record<string, string | null | undefined>;
}

interface RawObject {
  id: string;
  properties: Record<string, string | null | undefined>;
}

export async function fetchRecentActivity(
  ownerId: number,
  options: { refresh?: boolean } = {}
): Promise<ActivityEvent[]> {
  const cache = memoryMap<CacheEntry>('activity');
  const cacheKey = String(ownerId);
  if (!options.refresh) {
    const hit = cache.get(cacheKey);
    if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.events;
  }

  const hs = getHubSpotClient();
  const sinceMs = Date.now() - WINDOW_HOURS * 60 * 60 * 1000;
  const ownerFilter = {
    propertyName: 'hubspot_owner_id',
    operator: 'EQ',
    value: String(ownerId),
  };

  const emailProps = [
    'hs_email_subject',
    'hs_email_text',
    'hs_email_from_email',
    'hs_email_to_email',
    'hs_email_direction',
    'hs_email_status',
    'hs_timestamp',
    'hs_email_last_open_date',
    'hs_email_last_click_date',
  ];

  const searchEmails = (filters: object[]) =>
    hs.request<{ results: RawEmail[] }>('/crm/v3/objects/emails/search', {
      method: 'POST',
      body: JSON.stringify({
        filterGroups: [{ filters }],
        properties: emailProps,
        sorts: [{ propertyName: 'hs_timestamp', direction: 'DESCENDING' }],
        limit: 30,
      }),
    });

  const [replies, opens, clicks, meetings, calls, leads] = await Promise.all([
    searchEmails([
      ownerFilter,
      { propertyName: 'hs_timestamp', operator: 'GTE', value: String(sinceMs) },
      { propertyName: 'hs_email_direction', operator: 'EQ', value: 'INCOMING_EMAIL' },
    ]),
    searchEmails([
      ownerFilter,
      { propertyName: 'hs_email_direction', operator: 'EQ', value: 'EMAIL' },
      {
        propertyName: 'hs_email_last_open_date',
        operator: 'GTE',
        value: String(sinceMs),
      },
    ]),
    searchEmails([
      ownerFilter,
      { propertyName: 'hs_email_direction', operator: 'EQ', value: 'EMAIL' },
      {
        propertyName: 'hs_email_last_click_date',
        operator: 'GTE',
        value: String(sinceMs),
      },
    ]),
    hs
      .request<{ results: RawObject[] }>('/crm/v3/objects/meetings/search', {
        method: 'POST',
        body: JSON.stringify({
          filterGroups: [
            {
              filters: [
                ownerFilter,
                { propertyName: 'hs_createdate', operator: 'GTE', value: String(sinceMs) },
              ],
            },
          ],
          properties: ['hs_meeting_title', 'hs_meeting_start_time', 'hs_createdate'],
          sorts: [{ propertyName: 'hs_createdate', direction: 'DESCENDING' }],
          limit: 30,
        }),
      }),
    hs
      .request<{ results: RawObject[] }>('/crm/v3/objects/calls/search', {
        method: 'POST',
        body: JSON.stringify({
          filterGroups: [
            {
              filters: [
                ownerFilter,
                { propertyName: 'hs_timestamp', operator: 'GTE', value: String(sinceMs) },
              ],
            },
          ],
          properties: ['hs_call_title', 'hs_call_duration', 'hs_call_disposition', 'hs_timestamp'],
          sorts: [{ propertyName: 'hs_timestamp', direction: 'DESCENDING' }],
          limit: 30,
        }),
      }),
    hs.searchAllLeadsByOwner(ownerId),
  ]);

  // Find the lead behind an email address
  const leadByEmail = new Map<string, { id: string; name: string; company: string }>();
  for (const lead of leads) {
    const email = lead.properties.hs_associated_contact_email?.toLowerCase();
    if (email) {
      leadByEmail.set(email, {
        id: lead.id,
        name: leadDisplayName(lead.properties),
        company: lead.properties.hs_associated_company_name || '',
      });
    }
  }

  const eventByEmail = new Map<string, ActivityEvent>(); // a click counts more than an open of the same email
  const events: ActivityEvent[] = [];

  // Replies
  for (const r of replies.results) {
    const fromEmail = (r.properties.hs_email_from_email || '').toLowerCase();
    const lead = leadByEmail.get(fromEmail);
    const text = (r.properties.hs_email_text || '').replace(/\s+/g, ' ').trim();
    events.push({
      id: 'reply-' + r.id,
      type: 'reply',
      timestamp: r.properties.hs_timestamp || new Date().toISOString(),
      fromEmail: r.properties.hs_email_from_email || '',
      subject: r.properties.hs_email_subject || '(no subject)',
      preview: text.slice(0, 160),
      leadId: lead?.id,
      leadName: lead?.name,
      company: lead?.company,
    });
  }

  // Clicks (precedence over opens on the same email)
  for (const c of clicks.results) {
    const toEmail = (c.properties.hs_email_to_email || '').toLowerCase();
    const lead = leadByEmail.get(toEmail);
    const ts =
      c.properties.hs_email_last_click_date ||
      c.properties.hs_email_last_open_date ||
      c.properties.hs_timestamp ||
      new Date().toISOString();
    const event: ActivityEvent = {
      id: 'click-' + c.id,
      type: 'click',
      timestamp: ts,
      fromEmail: c.properties.hs_email_to_email || '',
      subject: c.properties.hs_email_subject || '(no subject)',
      preview: 'Clicked a link in your email',
      leadId: lead?.id,
      leadName: lead?.name,
      company: lead?.company,
    };
    eventByEmail.set(c.id, event);
    events.push(event);
  }

  // Opens (skip if already a click for the same email)
  for (const o of opens.results) {
    if (eventByEmail.has(o.id)) continue;
    const toEmail = (o.properties.hs_email_to_email || '').toLowerCase();
    const lead = leadByEmail.get(toEmail);
    const ts =
      o.properties.hs_email_last_open_date ||
      o.properties.hs_timestamp ||
      new Date().toISOString();
    events.push({
      id: 'open-' + o.id,
      type: 'open',
      timestamp: ts,
      fromEmail: o.properties.hs_email_to_email || '',
      subject: o.properties.hs_email_subject || '(no subject)',
      preview: 'Opened your email',
      leadId: lead?.id,
      leadName: lead?.name,
      company: lead?.company,
    });
  }

  // Meetings (booked / created in window)
  for (const m of meetings.results) {
    events.push({
      id: 'meeting-' + m.id,
      type: 'meeting',
      timestamp: m.properties.hs_createdate || new Date().toISOString(),
      fromEmail: '',
      subject: m.properties.hs_meeting_title || 'Meeting booked',
      preview: m.properties.hs_meeting_start_time
        ? `Scheduled for ${new Date(m.properties.hs_meeting_start_time).toLocaleString()}`
        : '',
    });
  }

  // Calls
  for (const c of calls.results) {
    const durationMs = c.properties.hs_call_duration ? Number(c.properties.hs_call_duration) : 0;
    events.push({
      id: 'call-' + c.id,
      type: 'call',
      timestamp: c.properties.hs_timestamp || new Date().toISOString(),
      fromEmail: '',
      subject: c.properties.hs_call_title || 'Call logged',
      preview: '',
      durationMin: durationMs ? Math.round(durationMs / 60_000) : undefined,
      disposition: c.properties.hs_call_disposition || undefined,
    });
  }

  events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  const capped = events.slice(0, RESULT_CAP);

  cache.set(cacheKey, { events: capped, ts: Date.now() });
  return capped;
}
