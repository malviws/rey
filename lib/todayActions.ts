import { memoryMap } from './cache';
import { logError } from './config';
import { getHubSpotClient } from './hubspot';

const ASSOC_LIMIT = 100;

interface SearchResult {
  results: Array<{ id: string }>;
}

interface AssocResult {
  results: Array<{
    from: { id: string };
    to: Array<{ toObjectId: string | number }>;
  }>;
}

export interface TodayRepActions {
  /** Contact IDs that had a rep-action engagement today (calls/emails/notes/tasks). */
  contactIds: Set<string>;
  /** Lead IDs whose any associated contact is in `contactIds` — the "done today" set. */
  leadIds: Set<string>;
}

/**
 * Who has been worked today: the contacts with a call, sent email, note or
 * task from today, and the leads those contacts belong to.
 *
 * Going from contact to lead matters because a lead can have several contacts
 * and the one who was called isn't always the primary one.
 *
 * The engagement records are read directly, because HubSpot's derived
 * `hs_last_engagement_*` properties can lag behind by half an hour or more.
 *
 * Results are shared for 30 seconds, so opening a few pages in a row doesn't
 * repeat the ten or so requests.
 */
interface Entry {
  data: TodayRepActions;
  ts: number;
}
const TTL_MS = 30_000;

export async function fetchTodayRepActions(ownerId: number): Promise<TodayRepActions> {
  const cache = memoryMap<Entry>('today-actions');
  const hit = cache.get(String(ownerId));
  if (hit && Date.now() - hit.ts < TTL_MS) return hit.data;

  const hs = getHubSpotClient();
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).getTime();

  const ownerFilter = { propertyName: 'hubspot_owner_id', operator: 'EQ', value: String(ownerId) };
  const todayFilter = {
    propertyName: 'hs_timestamp',
    operator: 'GTE',
    value: String(startOfDay),
  };

  const search = (objectType: string, extraFilters: object[] = []) =>
    hs
      .request<SearchResult>(`/crm/v3/objects/${objectType}/search`, {
        method: 'POST',
        body: JSON.stringify({
          filterGroups: [{ filters: [ownerFilter, todayFilter, ...extraFilters] }],
          properties: ['hs_object_id'],
          limit: 100,
        }),
      })
      .catch(e => {
        logError(`today: ${objectType}`, e);
        return { results: [] };
      });

  const [calls, emails, notes, tasks] = await Promise.all([
    search('calls'),
    search('emails', [{ propertyName: 'hs_email_direction', operator: 'EQ', value: 'EMAIL' }]),
    search('notes'),
    search('tasks'),
  ]);

  const contactIds = new Set<string>();
  await Promise.all([
    resolveEngagementContacts(hs, 'calls', calls.results.map(r => r.id), contactIds),
    resolveEngagementContacts(hs, 'emails', emails.results.map(r => r.id), contactIds),
    resolveEngagementContacts(hs, 'notes', notes.results.map(r => r.id), contactIds),
    resolveEngagementContacts(hs, 'tasks', tasks.results.map(r => r.id), contactIds),
  ]);

  const leadIds = await resolveContactsToLeads(hs, Array.from(contactIds));

  const data: TodayRepActions = { contactIds, leadIds };
  cache.set(String(ownerId), { data, ts: Date.now() });
  return data;
}

async function resolveEngagementContacts(
  hs: ReturnType<typeof getHubSpotClient>,
  fromType: string,
  ids: string[],
  target: Set<string>
): Promise<void> {
  if (ids.length === 0) return;
  for (let i = 0; i < ids.length; i += ASSOC_LIMIT) {
    const batch = ids.slice(i, i + ASSOC_LIMIT);
    try {
      const res = await hs.request<AssocResult>(
        `/crm/v4/associations/${fromType}/contacts/batch/read`,
        {
          method: 'POST',
          body: JSON.stringify({ inputs: batch.map(id => ({ id })) }),
        }
      );
      for (const row of res.results) {
        for (const t of row.to) target.add(String(t.toObjectId));
      }
    } catch (e) {
      logError(`today: contacts of ${fromType}`, e);
    }
  }
}

async function resolveContactsToLeads(
  hs: ReturnType<typeof getHubSpotClient>,
  contactIds: string[]
): Promise<Set<string>> {
  const leads = new Set<string>();
  if (contactIds.length === 0) return leads;
  for (let i = 0; i < contactIds.length; i += ASSOC_LIMIT) {
    const batch = contactIds.slice(i, i + ASSOC_LIMIT);
    try {
      const res = await hs.request<AssocResult>(
        `/crm/v4/associations/contacts/leads/batch/read`,
        {
          method: 'POST',
          body: JSON.stringify({ inputs: batch.map(id => ({ id })) }),
        }
      );
      for (const row of res.results) {
        for (const t of row.to) leads.add(String(t.toObjectId));
      }
    } catch (e) {
      logError('today: leads of contacts', e);
    }
  }
  return leads;
}
