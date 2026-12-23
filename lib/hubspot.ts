import { getConfig, logError, type HubSpotAccount, type HubSpotOwnerRef } from './config';
import { memoryMap } from './cache';
import { leadStageName, stageLabels } from './format';
import { sampleHubSpotRequest } from './sample/hubspot';

/**
 * HubSpot client. All paths of the HubSpot API start here or in the few
 * modules that call request() directly: activity, goals and todayActions.
 *
 * With sample data, request() is answered by lib/sample/hubspot.ts and nothing
 * leaves the computer.
 */

const BASE = 'https://api.hubapi.com';

export class HubSpotError extends Error {
  constructor(
    public status: number,
    public body: string
  ) {
    super(`HubSpot ${status}: ${readableBody(body)}`);
    this.name = 'HubSpotError';
  }

  /** Scopes HubSpot names when a key lacks a permission. Any one of them is enough. */
  get missingScopes(): string[] {
    try {
      const parsed = JSON.parse(this.body) as {
        errors?: Array<{ context?: Record<string, unknown> }>;
      };
      const scopes = (parsed.errors ?? []).flatMap(e =>
        Object.entries(e.context ?? {})
          .filter(([key]) => /scopes?$/i.test(key))
          .flatMap(([, value]) => (Array.isArray(value) ? value.map(String) : []))
      );
      return Array.from(new Set(scopes)).slice(0, 4);
    } catch {
      return [];
    }
  }
}

function readableBody(body: string): string {
  try {
    const parsed = JSON.parse(body) as { message?: unknown };
    if (typeof parsed.message === 'string') return parsed.message.slice(0, 300);
  } catch {
    /* not JSON */
  }
  return body.slice(0, 200);
}

export interface HubSpotContact {
  id: string;
  properties: Record<string, string | null | undefined>;
  createdAt: string;
  updatedAt: string;
}

export interface HubSpotLead {
  id: string;
  properties: Record<string, string | null | undefined>;
  createdAt: string;
  updatedAt: string;
  associations?: Record<string, { results: Array<{ id: string; type: string }> }>;
}

export interface SearchResponse<T> {
  total: number;
  results: T[];
  paging?: { next?: { after: string } };
}

export interface EngagementRecord {
  id: string;
  properties: Record<string, string | null | undefined>;
  createdAt: string;
  updatedAt: string;
}

export interface HubSpotPipelineStage {
  id: string;
  label: string;
  displayOrder: number;
  metadata?: Record<string, unknown>;
}

export interface HubSpotPipeline {
  id: string;
  label: string;
  stages: HubSpotPipelineStage[];
}

const PIPELINES_TTL_MS = 60 * 60 * 1000;

const REQUEST_TIMEOUT_MS = 30_000;

/** For a write that got no clear answer. HubSpot may have saved it. */
const UNCONFIRMED = 'HubSpot did not confirm this. Look in HubSpot whether it was saved before you try again.';

/** For records that were deleted or merged in the meantime. Any other failure still counts as one. */
function nullIfGone(e: unknown): null {
  if (e instanceof HubSpotError && e.status === 404) return null;
  throw e;
}

function emptyEngagementIdSet(): Record<EngagementType, string[]> {
  return { emails: [], notes: [], calls: [], meetings: [], tasks: [] };
}

export type EngagementType = 'emails' | 'notes' | 'calls' | 'meetings' | 'tasks';

export interface HubSpotDeal {
  id: string;
  properties: Record<string, string | null | undefined>;
  createdAt: string;
  updatedAt: string;
  associations?: Record<string, { results: Array<{ id: string; type: string }> }>;
}

export interface HubSpotCompany {
  id: string;
  properties: Record<string, string | null | undefined>;
  createdAt: string;
  updatedAt: string;
}

/** Composite bundle for the Deal Review feature. */
export interface DealReviewBundle {
  deal: HubSpotDeal;
  company: HubSpotCompany | null;
  contacts: HubSpotContact[];
  engagements: Record<EngagementType, EngagementRecord[]>;
  pipeline: HubSpotPipeline | null;
  stage: HubSpotPipelineStage | null;
}

export interface LeadDetail {
  lead: HubSpotLead;
  /** The pipeline stage as it is called in HubSpot. */
  stageName: string;
  contact: HubSpotContact | null;
  engagements: Record<EngagementType, EngagementRecord[]>;
}

/** Properties we always fetch for the dashboard view. */
export const LEAD_DASHBOARD_PROPERTIES = [
  'hs_lead_name',
  'hs_associated_contact_firstname',
  'hs_associated_contact_lastname',
  'hs_associated_contact_email',
  'hs_associated_company_name',
  'hs_associated_company_domain',
  'hs_contact_job_title',
  'hs_pipeline',
  'hs_pipeline_stage',
  'hs_pipeline_stage_category_v2',
  'hs_last_activity_date',
  'hs_last_engagement_timestamp',
  'hs_last_engagement_type',
  'hs_lead_email_count',
  'hs_lead_is_disqualified',
  'hs_lead_is_open',
  'hs_v2_date_entered_current_stage',
  'hs_createdate',
  'hs_lastmodifieddate',
  'hs_primary_contact_id',
  'hs_primary_company_id',
];

const CONTACT_PROPERTIES = [
  'firstname',
  'lastname',
  'email',
  'phone',
  'mobilephone',
  'jobtitle',
  'company',
  'website',
  'lifecyclestage',
  'hs_lead_status',
  'lastmodifieddate',
  'createdate',
  'notes_last_contacted',
  'num_associated_deals',
  'hubspot_owner_id',
];

/** Default deal properties pulled for the Deal Review feature. */
export const DEAL_REVIEW_PROPERTIES = [
  'dealname',
  'pipeline',
  'dealstage',
  'amount',
  'deal_currency_code',
  'closedate',
  'createdate',
  'hs_lastmodifieddate',
  'hs_deal_stage_probability',
  'dealtype',
  'hubspot_owner_id',
  'hs_analytics_source',
  'hs_priority',
  'hs_num_associated_contacts',
  'closed_lost_reason',
  'closed_won_reason',
  'description',
  'hs_next_step',
];

/** Default company properties for the Deal Review feature. */
export const COMPANY_REVIEW_PROPERTIES = [
  'name',
  'domain',
  'website',
  'industry',
  'country',
  'city',
  'lifecyclestage',
  'hs_lead_status',
  'description',
  'numberofemployees',
  'annualrevenue',
  'createdate',
  'hs_lastmodifieddate',
  'hubspot_owner_id',
];

export const ENGAGEMENT_PROPERTIES: Record<EngagementType, string[]> = {
  emails: [
    'hs_email_subject',
    'hs_email_text',
    'hs_email_html',
    'hs_email_direction',
    'hs_email_status',
    'hs_email_from_email',
    'hs_email_to_email',
    'hs_email_cc_email',
    'hs_email_bcc_email',
    'hs_timestamp',
    'hs_createdate',
    'hubspot_owner_id',
  ],
  notes: ['hs_note_body', 'hs_timestamp', 'hs_createdate', 'hubspot_owner_id'],
  calls: [
    'hs_call_title',
    'hs_call_body',
    'hs_call_duration',
    'hs_call_direction',
    'hs_call_disposition',
    'hs_call_status',
    'hs_timestamp',
    'hs_createdate',
    'hubspot_owner_id',
  ],
  meetings: [
    'hs_meeting_title',
    'hs_meeting_body',
    'hs_meeting_outcome',
    'hs_meeting_start_time',
    'hs_meeting_end_time',
    'hs_timestamp',
    'hs_createdate',
    'hubspot_owner_id',
  ],
  tasks: [
    'hs_task_subject',
    'hs_task_body',
    'hs_task_status',
    'hs_task_priority',
    'hs_task_completion_date',
    'hs_timestamp',
    'hs_createdate',
    'hubspot_owner_id',
  ],
};

/**
 * Stay below HubSpot's rate limits instead of running into them: about 100
 * requests per ten seconds overall, and five per second for searches.
 *
 * The retry on 429 further down only reacts afterwards, which isn't enough for
 * the expensive reads: collecting the history of a company with N contacts
 * takes roughly 5(N+1)+N+7 requests, so a handful of companies in parallel is
 * over the limit at once. Callers that treat a failed read as "no data" would
 * then show an account without history. The budget is shared by the whole
 * process.
 */
class RateWindow {
  private slots: number[] = [];

  constructor(
    private windowMs: number,
    private max: number
  ) {}

  async acquire(): Promise<void> {
    for (;;) {
      const now = Date.now();
      this.slots = this.slots.filter(t => now - t < this.windowMs);
      if (this.slots.length < this.max) {
        this.slots.push(now);
        return;
      }
      // Wait until the oldest slot ages out, plus a small margin.
      const wait = this.windowMs - (now - this.slots[0]) + 25;
      await new Promise(r => setTimeout(r, Math.max(wait, 25)));
    }
  }
}

const rateHolder = globalThis as unknown as { __reyRate?: { all: RateWindow; search: RateWindow } };
const rate = (rateHolder.__reyRate ??= {
  all: new RateWindow(10_000, 85),
  search: new RateWindow(1_000, 4),
});

/** HubSpot's record IDs consist of digits. Anything else in the address bar is not a record. */
function recordId(id: string): string {
  if (!/^\d+$/.test(id)) throw new HubSpotError(404, 'No such record.');
  return id;
}

export class HubSpotClient {
  /** `null` instead of a key means sample data. */
  constructor(private token: string | null) {}

  /**
   * One HubSpot request, with throttling and up to three retries: when HubSpot
   * asks to slow down (429), and for reads also after a dropped connection or a
   * server error. Writes are not repeated then, because HubSpot may have carried
   * them out already, and a repeat would create a second note or task.
   */
  async request<T>(path: string, init: RequestInit = {}, attempt = 0): Promise<T> {
    // Record IDs come from the address bar. None of them may lead to another path.
    if (/\.\.|\/\/|\\|%2f|%5c/i.test(path.split('?')[0])) throw new HubSpotError(404, 'No such record.');
    if (this.token === null) return sampleHubSpotRequest(path, init) as T;

    const isWrite = init.method === 'PATCH' || (init.method === 'POST' && !/\/(search|batch\/read)$/.test(path));
    const again = async (ms: number): Promise<T> => {
      await new Promise(r => setTimeout(r, ms * 2 ** attempt + Math.floor(Math.random() * 300)));
      return this.request<T>(path, init, attempt + 1);
    };

    if (path.endsWith('/search')) await rate.search.acquire();
    await rate.all.acquire();
    let res: Response;
    let body: string;
    try {
      res = await fetch(`${BASE}${path}`, {
        ...init,
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        // Besides the time limit, the signal keeps Next.js from answering a second
        // attempt with the failed first one: it remembers equal GET requests while
        // it renders a page, except those with a signal.
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      body = await res.text();
    } catch (e) {
      if (attempt < 3 && !isWrite) return again(600);
      logError('hubspot', e);
      throw new Error(isWrite ? UNCONFIRMED : 'HubSpot could not be reached. Check your internet connection and try again.');
    }
    if (res.status === 429 && attempt < 3) {
      const seconds = Number(res.headers.get('retry-after'));
      return again(seconds > 0 ? seconds * 1000 : 500);
    }
    if (res.status >= 500 && attempt < 3 && !isWrite) return again(600);
    if (!res.ok) {
      const error = new HubSpotError(res.status, body);
      if (res.status < 500 || !isWrite) throw error;
      logError('hubspot', error);
      throw new Error(UNCONFIRMED);
    }
    return JSON.parse(body) as T;
  }

  // ----- Account and owners (setup) -----

  /** Portal ID, app host, time zone and currency of the account behind the key. */
  async getAccount(): Promise<HubSpotAccount> {
    const d = await this.request<{
      portalId: number;
      uiDomain?: string;
      portalName?: string;
      timeZone?: string;
      companyCurrency?: string;
    }>('/account-info/v3/details');
    return {
      portalId: String(d.portalId),
      uiDomain: /^[a-z0-9.-]+\.hubspot\.com$/i.test(d.uiDomain ?? '') ? d.uiDomain! : 'app.hubspot.com',
      name: d.portalName || null,
      timeZone: d.timeZone || null,
      currency: d.companyCurrency || null,
    };
  }

  /** Every active HubSpot user who can own records, sorted by name. */
  async listOwners(): Promise<HubSpotOwnerRef[]> {
    interface RawOwner {
      id: string;
      email?: string | null;
      firstName?: string | null;
      lastName?: string | null;
      type?: string;
      archived?: boolean;
    }
    const all: HubSpotOwnerRef[] = [];
    let after: string | undefined;
    for (let i = 0; i < 20; i++) {
      const page = await this.request<{
        results: RawOwner[];
        paging?: { next?: { after: string } };
      }>(`/crm/v3/owners?limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`);
      for (const o of page.results) {
        if (o.archived || (o.type && o.type !== 'PERSON')) continue;
        all.push({
          id: String(o.id),
          email: o.email || '',
          firstName: o.firstName || '',
          lastName: o.lastName || '',
        });
      }
      after = page.paging?.next?.after;
      if (!after) break;
    }
    const label = (o: HubSpotOwnerRef) => `${o.firstName} ${o.lastName}`.trim() || o.email;
    return all.sort((a, b) => label(a).localeCompare(label(b)));
  }

  // ----- Contacts -----

  async getContact(contactId: string, properties: string[] = CONTACT_PROPERTIES): Promise<HubSpotContact> {
    const p = encodeURIComponent(properties.join(','));
    return this.request<HubSpotContact>(`/crm/v3/objects/contacts/${contactId}?properties=${p}`);
  }

  /** Every contact owned by ownerId, page by page. */
  async searchAllContactsByOwner(ownerId: number): Promise<HubSpotContact[]> {
    const all: HubSpotContact[] = [];
    let after: string | undefined;
    for (let i = 0; i < 30; i++) {
      const body: Record<string, unknown> = {
        filterGroups: [
          { filters: [{ propertyName: 'hubspot_owner_id', operator: 'EQ', value: String(ownerId) }] },
        ],
        properties: [
          'firstname',
          'lastname',
          'email',
          'company',
          'jobtitle',
          'phone',
          'mobilephone',
          'country',
          'hs_country_region_code',
          'lifecyclestage',
          'hs_lead_status',
          'notes_last_contacted',
          'notes_last_activity_date',
          'num_associated_deals',
          'createdate',
          'lastmodifieddate',
          'hubspot_owner_id',
        ],
        limit: 100,
        sorts: [{ propertyName: 'lastmodifieddate', direction: 'DESCENDING' }],
      };
      if (after) body.after = after;
      const page = await this.request<SearchResponse<HubSpotContact>>(
        `/crm/v3/objects/contacts/search`,
        { method: 'POST', body: JSON.stringify(body) }
      );
      all.push(...page.results);
      if (!page.paging?.next?.after) break;
      after = page.paging.next.after;
    }
    return all;
  }

  // ----- Leads -----

  /** Paginates through every lead owned by ownerId. */
  async searchAllLeadsByOwner(
    ownerId: number,
    properties: string[] = LEAD_DASHBOARD_PROPERTIES
  ): Promise<HubSpotLead[]> {
    const all: HubSpotLead[] = [];
    let after: string | undefined;
    for (let i = 0; i < 20; i++) {
      const body: Record<string, unknown> = {
        filterGroups: [
          { filters: [{ propertyName: 'hubspot_owner_id', operator: 'EQ', value: String(ownerId) }] },
        ],
        properties,
        limit: 100,
        sorts: [{ propertyName: 'hs_lastmodifieddate', direction: 'DESCENDING' }],
      };
      if (after) body.after = after;

      const page = await this.request<SearchResponse<HubSpotLead>>(`/crm/v3/objects/leads/search`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      all.push(...page.results);
      if (!page.paging?.next?.after) break;
      after = page.paging.next.after;
    }
    return all;
  }

  /**
   * Every company in the account, whoever owns it. Prospect research uses this
   * to leave out companies the team already knows. Name, domain and website only.
   */
  async searchAllCompanies(): Promise<
    Array<{ id: string; properties: { name?: string; domain?: string; website?: string } }>
  > {
    interface CompanyLite {
      id: string;
      properties: { name?: string; domain?: string; website?: string };
    }
    const all: CompanyLite[] = [];
    let after: string | undefined;
    // 10,000 records is as far as a HubSpot search goes.
    for (let i = 0; i < 100; i++) {
      const body: Record<string, unknown> = {
        properties: ['name', 'domain', 'website'],
        limit: 100,
        sorts: [{ propertyName: 'hs_lastmodifieddate', direction: 'DESCENDING' }],
      };
      if (after) body.after = after;
      const page = await this.request<SearchResponse<CompanyLite>>(
        `/crm/v3/objects/companies/search`,
        { method: 'POST', body: JSON.stringify(body) }
      );
      all.push(...page.results);
      if (!page.paging?.next?.after) break;
      after = page.paging.next.after;
    }
    return all;
  }

  /** Paginated companies owned by ownerId, with properties for call-list scoring. */
  async searchCompaniesByOwner(ownerId: number): Promise<HubSpotCompany[]> {
    const all: HubSpotCompany[] = [];
    let after: string | undefined;
    for (let i = 0; i < 30; i++) {
      const body: Record<string, unknown> = {
        filterGroups: [
          { filters: [{ propertyName: 'hubspot_owner_id', operator: 'EQ', value: String(ownerId) }] },
        ],
        properties: [
          'name',
          'domain',
          'website',
          'country',
          'industry',
          'lifecyclestage',
          'hs_lead_status',
          'notes_last_contacted',
          'notes_last_activity_date',
          'num_associated_contacts',
          'num_associated_deals',
          'phone',
          'createdate',
          'hs_lastmodifieddate',
          'hubspot_owner_id',
        ],
        limit: 100,
        sorts: [{ propertyName: 'hs_lastmodifieddate', direction: 'DESCENDING' }],
      };
      if (after) body.after = after;
      const page = await this.request<SearchResponse<HubSpotCompany>>(
        `/crm/v3/objects/companies/search`,
        { method: 'POST', body: JSON.stringify(body) }
      );
      all.push(...page.results);
      if (!page.paging?.next?.after) break;
      after = page.paging.next.after;
    }
    return all;
  }

  async getLead(leadId: string, properties: string[] = LEAD_DASHBOARD_PROPERTIES): Promise<HubSpotLead> {
    const p = encodeURIComponent(properties.join(','));
    return this.request<HubSpotLead>(
      `/crm/v3/objects/leads/${recordId(leadId)}?properties=${p}&associations=contacts,companies`
    );
  }

  // ----- Associations / engagements -----

  async listAssociations(
    fromObjectType: string,
    fromObjectId: string,
    toObjectType: EngagementType
  ): Promise<string[]> {
    const res = await this.request<{
      results: Array<{ toObjectId: number }>;
      paging?: { next?: { after: string } };
    }>(`/crm/v4/objects/${fromObjectType}/${fromObjectId}/associations/${toObjectType}?limit=500`);
    return res.results.map(r => String(r.toObjectId));
  }

  async batchReadEngagements(type: EngagementType, ids: string[]): Promise<EngagementRecord[]> {
    if (ids.length === 0) return [];
    const properties = ENGAGEMENT_PROPERTIES[type];
    const chunks: string[][] = [];
    for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));

    const results: EngagementRecord[] = [];
    for (const chunk of chunks) {
      const res = await this.request<{ results: EngagementRecord[] }>(
        `/crm/v3/objects/${type}/batch/read`,
        {
          method: 'POST',
          body: JSON.stringify({ inputs: chunk.map(id => ({ id })), properties }),
        }
      );
      results.push(...res.results);
    }
    return results;
  }

  /** Composite: lead + primary contact + all engagements on that contact, fetched in 2 parallel rounds. */
  async getLeadDetail(leadId: string): Promise<LeadDetail> {
    // Without the pipelines, the general category of the stage has to do.
    const [lead, pipelines] = await Promise.all([this.getLead(leadId), this.getLeadPipelines().catch(() => [])]);
    const stageName = leadStageName(lead.properties, stageLabels(pipelines));

    const contactAssoc = lead.associations?.contacts?.results ?? [];
    const contactIds = Array.from(new Set(contactAssoc.map(a => a.id)));
    const primaryContactId = contactIds[0];

    if (!primaryContactId) {
      return {
        lead,
        stageName,
        contact: null,
        engagements: { emails: [], notes: [], calls: [], meetings: [], tasks: [] },
      };
    }

    const [contact, emailIds, noteIds, callIds, meetingIds, taskIds] = await Promise.all([
      this.getContact(primaryContactId),
      this.listAssociations('contacts', primaryContactId, 'emails'),
      this.listAssociations('contacts', primaryContactId, 'notes'),
      this.listAssociations('contacts', primaryContactId, 'calls'),
      this.listAssociations('contacts', primaryContactId, 'meetings'),
      this.listAssociations('contacts', primaryContactId, 'tasks'),
    ]);

    const [emails, notes, calls, meetings, tasks] = await Promise.all([
      this.batchReadEngagements('emails', emailIds),
      this.batchReadEngagements('notes', noteIds),
      this.batchReadEngagements('calls', callIds),
      this.batchReadEngagements('meetings', meetingIds),
      this.batchReadEngagements('tasks', taskIds),
    ]);

    return {
      lead,
      stageName,
      contact,
      engagements: { emails, notes, calls, meetings, tasks },
    };
  }

  // ----- Lead writes -----

  /** Update arbitrary properties on a lead. Requires `crm.objects.leads.write` scope. */
  async updateLead(leadId: string, properties: Record<string, string>): Promise<HubSpotLead> {
    return this.request<HubSpotLead>(`/crm/v3/objects/leads/${recordId(leadId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ properties }),
    });
  }

  /** Lead pipelines and their stages. Kept in memory for an hour. */
  async getLeadPipelines(): Promise<HubSpotPipeline[]> {
    return this.getPipelines('leads');
  }

  private async getPipelines(objectType: 'leads' | 'deals'): Promise<HubSpotPipeline[]> {
    const cache = memoryMap<{ ts: number; data: Promise<HubSpotPipeline[]> }>('pipelines');
    const hit = cache.get(objectType);
    if (hit && Date.now() - hit.ts < PIPELINES_TTL_MS) return hit.data;
    // The running request is remembered, so a page that needs them twice asks once.
    const data = this.request<{ results: HubSpotPipeline[] }>(`/crm/v3/pipelines/${objectType}`).then(r => r.results);
    cache.set(objectType, { ts: Date.now(), data });
    data.catch(() => cache.delete(objectType));
    return data;
  }

  // ----- Meetings -----

  /**
   * Returns meetings owned by ownerId whose hs_meeting_start_time falls in
   * [fromMs, toMs). Sorted ascending by start time.
   *
   * HubSpot accepts BETWEEN with millisecond timestamps for datetime fields.
   *
   * Reads every page: callers leave out people who already have a meeting
   * booked, and an incomplete list would let some of them through.
   */
  async searchMeetingsInWindow(
    ownerId: number,
    fromMs: number,
    toMs: number,
    options: { customerOnly?: boolean } = {}
  ): Promise<EngagementRecord[]> {
    const all: EngagementRecord[] = [];
    let after: string | undefined;
    for (let i = 0; i < 30; i++) {
      const body: Record<string, unknown> = {
        filterGroups: [
          {
            filters: [
              { propertyName: 'hubspot_owner_id', operator: 'EQ', value: String(ownerId) },
              {
                propertyName: 'hs_meeting_start_time',
                operator: 'BETWEEN',
                value: String(fromMs),
                highValue: String(toMs),
              },
            ],
          },
        ],
        properties: ENGAGEMENT_PROPERTIES.meetings,
        sorts: [{ propertyName: 'hs_meeting_start_time', direction: 'ASCENDING' }],
        limit: 100,
      };
      if (after) body.after = after;
      const page = await this.request<SearchResponse<EngagementRecord>>(
        `/crm/v3/objects/meetings/search`,
        { method: 'POST', body: JSON.stringify(body) }
      );
      all.push(...page.results);
      if (!page.paging?.next?.after) break;
      after = page.paging.next.after;
    }

    if (!options.customerOnly || all.length === 0) return all;
    return this.filterToCustomerMeetings(all);
  }

  /**
   * Past meetings owned by ownerId, sorted DESC (most recent first).
   * Feeds the list of past meetings, where recaps and follow-ups start.
   */
  async searchPastMeetingsInWindow(
    ownerId: number,
    lookbackMs: number,
    nowMs: number = Date.now(),
    options: { customerOnly?: boolean } = {}
  ): Promise<EngagementRecord[]> {
    const res = await this.request<SearchResponse<EngagementRecord>>(
      `/crm/v3/objects/meetings/search`,
      {
        method: 'POST',
        body: JSON.stringify({
          filterGroups: [
            {
              filters: [
                { propertyName: 'hubspot_owner_id', operator: 'EQ', value: String(ownerId) },
                {
                  propertyName: 'hs_meeting_start_time',
                  operator: 'BETWEEN',
                  value: String(nowMs - lookbackMs),
                  highValue: String(nowMs),
                },
              ],
            },
          ],
          properties: ENGAGEMENT_PROPERTIES.meetings,
          sorts: [{ propertyName: 'hs_meeting_start_time', direction: 'DESCENDING' }],
          limit: 50,
        }),
      }
    );

    if (!options.customerOnly || res.results.length === 0) return res.results;
    return this.filterToCustomerMeetings(res.results);
  }

  /**
   * Filter a list of meeting records to only those with at least one
   * associated contact (i.e. "customer meetings"). HubSpot's v3 search
   * doesn't support an association-presence filter on meetings, so we do
   * this post-fetch via the v4 associations endpoint, one request per
   * meeting in parallel. On per-call failure we KEEP the meeting (false-
   * positive is preferable to dropping a real customer meeting because
   * of a transient HubSpot 5xx).
   */
  async filterToCustomerMeetings(meetings: EngagementRecord[]): Promise<EngagementRecord[]> {
    if (meetings.length === 0) return meetings;
    const hasContact = await Promise.all(
      meetings.map(m =>
        this.request<{ results: Array<{ toObjectId: number }> }>(
          `/crm/v4/objects/meetings/${m.id}/associations/contacts?limit=1`
        )
          .then(a => a.results.length > 0)
          .catch(() => true)
      )
    );
    return meetings.filter((_, i) => hasContact[i]);
  }

  /** Single-meeting fetch with associated contacts (used for the brief). */
  async getMeeting(meetingId: string): Promise<
    EngagementRecord & {
      associations?: Record<string, { results: Array<{ id: string; type: string }> }>;
    }
  > {
    const props = encodeURIComponent(ENGAGEMENT_PROPERTIES.meetings.join(','));
    return this.request(
      `/crm/v3/objects/meetings/${recordId(meetingId)}?properties=${props}&associations=contacts`
    );
  }

  /**
   * IDs of the contacts who have a meeting in the given window. They are left
   * out of the call list and the action queues, because their next step is
   * already set. A failed read counts as "no contact" for that meeting.
   */
  async getUpcomingMeetingContactIds(
    ownerId: number,
    fromMs: number,
    toMs: number
  ): Promise<Set<string>> {
    const meetings = await this.searchMeetingsInWindow(ownerId, fromMs, toMs);
    const ids = new Set<string>();
    const CHUNK = 20;
    for (let i = 0; i < meetings.length; i += CHUNK) {
      const results = await Promise.all(
        meetings.slice(i, i + CHUNK).map(m =>
          this.request<{ results: Array<{ toObjectId: number }> }>(
            `/crm/v4/objects/meetings/${m.id}/associations/contacts?limit=100`
          ).catch(() => ({ results: [] }))
        )
      );
      for (const r of results) for (const a of r.results) ids.add(String(a.toObjectId));
    }
    return ids;
  }

  /** Contact + all engagements on that contact (the lead-detail core, decoupled from a Lead). */
  async getContactEngagementsFull(contactId: string): Promise<{
    contact: HubSpotContact;
    engagements: Record<EngagementType, EngagementRecord[]>;
  }> {
    const [contact, emailIds, noteIds, callIds, meetingIds, taskIds] = await Promise.all([
      this.getContact(contactId),
      this.listAssociations('contacts', contactId, 'emails'),
      this.listAssociations('contacts', contactId, 'notes'),
      this.listAssociations('contacts', contactId, 'calls'),
      this.listAssociations('contacts', contactId, 'meetings'),
      this.listAssociations('contacts', contactId, 'tasks'),
    ]);
    const [emails, notes, calls, meetings, tasks] = await Promise.all([
      this.batchReadEngagements('emails', emailIds),
      this.batchReadEngagements('notes', noteIds),
      this.batchReadEngagements('calls', callIds),
      this.batchReadEngagements('meetings', meetingIds),
      this.batchReadEngagements('tasks', taskIds),
    ]);
    return { contact, engagements: { emails, notes, calls, meetings, tasks } };
  }

  // ----- Deal Review -----

  /** Single deal with associations to companies + contacts. */
  async getDeal(
    dealId: string,
    properties: string[] = DEAL_REVIEW_PROPERTIES
  ): Promise<HubSpotDeal> {
    const p = encodeURIComponent(properties.join(','));
    return this.request<HubSpotDeal>(
      `/crm/v3/objects/deals/${recordId(dealId)}?properties=${p}&associations=companies,contacts`
    );
  }

  /** Single company by ID. */
  async getCompany(
    companyId: string,
    properties: string[] = COMPANY_REVIEW_PROPERTIES
  ): Promise<HubSpotCompany> {
    const p = encodeURIComponent(properties.join(','));
    return this.request<HubSpotCompany>(`/crm/v3/objects/companies/${companyId}?properties=${p}`);
  }

  /** Deal pipelines and their stages. Kept in memory for an hour. */
  async getDealPipelines(): Promise<HubSpotPipeline[]> {
    return this.getPipelines('deals');
  }

  /** All deals owned by ownerId, paginated, sorted by last-modified DESC. */
  async searchAllDealsByOwner(
    ownerId: number,
    properties: string[] = DEAL_REVIEW_PROPERTIES
  ): Promise<HubSpotDeal[]> {
    const all: HubSpotDeal[] = [];
    let after: string | undefined;
    for (let i = 0; i < 20; i++) {
      const body: Record<string, unknown> = {
        filterGroups: [
          { filters: [{ propertyName: 'hubspot_owner_id', operator: 'EQ', value: String(ownerId) }] },
        ],
        properties,
        limit: 100,
        sorts: [{ propertyName: 'hs_lastmodifieddate', direction: 'DESCENDING' }],
      };
      if (after) body.after = after;
      const page = await this.request<SearchResponse<HubSpotDeal>>(`/crm/v3/objects/deals/search`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      all.push(...page.results);
      if (!page.paging?.next?.after) break;
      after = page.paging.next.after;
    }
    return all;
  }

  /**
   * Composite fetch for the Deal Review feature.
   * Pulls the deal, its company, its contacts, and the union of engagements
   * logged on any of the three, without duplicates.
   */
  async getDealReviewBundle(dealId: string): Promise<DealReviewBundle> {
    const deal = await this.getDeal(dealId);

    // 1. Resolve the company and contacts associated with the deal.
    const companyIds = (deal.associations?.companies?.results ?? []).map(a => a.id);
    const contactIds = (deal.associations?.contacts?.results ?? []).map(a => a.id);
    const primaryCompanyId = companyIds[0] ?? null;

    // Fetch company + contacts + the engagement-id lists in parallel.
    const [companyRes, contactsRes, dealEngagementIds] = await Promise.all([
      primaryCompanyId ? this.getCompany(primaryCompanyId).catch(nullIfGone) : Promise.resolve(null),
      Promise.all(contactIds.map(id => this.getContact(id).catch(nullIfGone))),
      this.listAllEngagementIdsForObject('deals', dealId),
    ]);

    // Fetch company- and per-contact engagement-id lists in parallel.
    const [companyEngagementIds, contactEngagementIdSets] = await Promise.all([
      primaryCompanyId
        ? this.listAllEngagementIdsForObject('companies', primaryCompanyId)
        : Promise.resolve(emptyEngagementIdSet()),
      Promise.all(
        contactIds.map(id => this.listAllEngagementIdsForObject('contacts', id))
      ),
    ]);

    // Dedupe engagement ids by type across all three edges.
    const ids: Record<EngagementType, Set<string>> = {
      emails: new Set(),
      notes: new Set(),
      calls: new Set(),
      meetings: new Set(),
      tasks: new Set(),
    };
    const addAll = (src: Record<EngagementType, string[]>) => {
      (Object.keys(ids) as EngagementType[]).forEach(t => {
        for (const id of src[t]) ids[t].add(id);
      });
    };
    addAll(dealEngagementIds);
    addAll(companyEngagementIds);
    for (const set of contactEngagementIdSets) addAll(set);

    // Batch-read every engagement type in parallel.
    const [emails, notes, calls, meetings, tasks] = await Promise.all([
      this.batchReadEngagements('emails', Array.from(ids.emails)),
      this.batchReadEngagements('notes', Array.from(ids.notes)),
      this.batchReadEngagements('calls', Array.from(ids.calls)),
      this.batchReadEngagements('meetings', Array.from(ids.meetings)),
      this.batchReadEngagements('tasks', Array.from(ids.tasks)),
    ]);

    // Resolve pipeline + stage labels.
    const pipelines = await this.getDealPipelines();
    const pipelineId = deal.properties.pipeline || null;
    const stageId = deal.properties.dealstage || null;
    const pipeline = pipelineId ? pipelines.find(p => p.id === pipelineId) ?? null : null;
    const stage =
      pipeline && stageId ? pipeline.stages.find(s => s.id === stageId) ?? null : null;

    return {
      deal,
      company: companyRes,
      contacts: contactsRes.filter((c): c is HubSpotContact => c !== null),
      engagements: { emails, notes, calls, meetings, tasks },
      pipeline,
      stage,
    };
  }

  /**
   * Deals of a company, with the stage resolved to its label and to HubSpot's
   * own closed flag.
   *
   * `stageClosed` comes from the stage's `metadata.isClosed`. Guessing it from
   * the label would miss lost stages with a name of their own ("No budget",
   * "Chose another vendor"), and a dead deal would read as a live one.
   *
   * `null` means the stage could not be resolved, which is not the same as
   * open. Callers have to decide, and should do so carefully.
   */
  async getCompanyDealsWithLabels(companyId: string): Promise<
    Array<{
      deal: HubSpotDeal;
      pipelineLabel: string;
      stageLabel: string;
      stageClosed: boolean | null;
      stageProbability: number | null;
    }>
  > {
    const assoc = await this.request<{
      results: Array<{ toObjectId: number }>;
    }>(`/crm/v4/objects/companies/${companyId}/associations/deals?limit=50`);
    const dealIds = assoc.results.map(r => String(r.toObjectId));
    if (dealIds.length === 0) return [];

    const dealsRes = await this.request<{ results: HubSpotDeal[] }>(
      `/crm/v3/objects/deals/batch/read`,
      {
        method: 'POST',
        body: JSON.stringify({
          inputs: dealIds.map(id => ({ id })),
          properties: DEAL_REVIEW_PROPERTIES,
        }),
      }
    );

    const pipelines = await this.getDealPipelines();
    return dealsRes.results.map(deal => {
      const pipeline =
        pipelines.find(p => p.id === deal.properties.pipeline) ?? null;
      const stage = pipeline?.stages.find(s => s.id === deal.properties.dealstage) ?? null;
      const meta = (stage?.metadata ?? {}) as Record<string, unknown>;
      const rawClosed = meta.isClosed;
      // HubSpot returns these as strings ("true"/"0.47") on some endpoints.
      const stageClosed =
        stage === null || rawClosed === undefined
          ? null
          : rawClosed === true || rawClosed === 'true';
      const prob = Number(meta.probability);
      return {
        deal,
        pipelineLabel: pipeline?.label || '(pipeline unknown)',
        stageLabel: stage?.label || '(stage unknown)',
        stageClosed,
        stageProbability: Number.isFinite(prob) ? prob : null,
      };
    });
  }

  /**
   * A company with its contacts and every engagement logged on the company or
   * on one of those contacts.
   */
  async getCompanyEngagementsFull(companyId: string): Promise<{
    company: HubSpotCompany;
    contacts: HubSpotContact[];
    engagements: Record<EngagementType, EngagementRecord[]>;
  }> {
    const company = await this.getCompany(companyId);

    // Resolve associated contacts via v4 associations.
    const contactAssoc = await this.request<{
      results: Array<{ toObjectId: number }>;
    }>(`/crm/v4/objects/companies/${companyId}/associations/contacts?limit=100`);
    const contactIds = contactAssoc.results.map(r => String(r.toObjectId));

    // Fetch contacts + company-edge engagement id list + per-contact engagement id lists, in parallel.
    const [contactResults, companyEngagementIds, contactEngagementIdSets] = await Promise.all([
      Promise.all(contactIds.map(id => this.getContact(id).catch(nullIfGone))),
      this.listAllEngagementIdsForObject('companies', companyId),
      Promise.all(contactIds.map(id => this.listAllEngagementIdsForObject('contacts', id))),
    ]);

    // Union engagement IDs by type across all edges.
    const ids: Record<EngagementType, Set<string>> = {
      emails: new Set(),
      notes: new Set(),
      calls: new Set(),
      meetings: new Set(),
      tasks: new Set(),
    };
    const addAll = (src: Record<EngagementType, string[]>) => {
      (Object.keys(ids) as EngagementType[]).forEach(t => {
        for (const id of src[t]) ids[t].add(id);
      });
    };
    addAll(companyEngagementIds);
    for (const set of contactEngagementIdSets) addAll(set);

    // Batch-read every engagement type in parallel.
    const [emails, notes, calls, meetings, tasks] = await Promise.all([
      this.batchReadEngagements('emails', Array.from(ids.emails)),
      this.batchReadEngagements('notes', Array.from(ids.notes)),
      this.batchReadEngagements('calls', Array.from(ids.calls)),
      this.batchReadEngagements('meetings', Array.from(ids.meetings)),
      this.batchReadEngagements('tasks', Array.from(ids.tasks)),
    ]);

    return {
      company,
      contacts: contactResults.filter((c): c is HubSpotContact => c !== null),
      engagements: { emails, notes, calls, meetings, tasks },
    };
  }

  /** IDs of everything logged on a deal, a company or a contact, by type. */
  async listAllEngagementIdsForObject(
    fromObjectType: 'deals' | 'companies' | 'contacts',
    fromObjectId: string
  ): Promise<Record<EngagementType, string[]>> {
    const types: EngagementType[] = ['emails', 'notes', 'calls', 'meetings', 'tasks'];
    const results = await Promise.all(types.map(t => this.listAssociations(fromObjectType, fromObjectId, t)));
    const out = emptyEngagementIdSet();
    types.forEach((t, i) => {
      out[t] = results[i];
    });
    return out;
  }

  /** Create a note on a contact. Association type 202 is note to contact. */
  async createNote(contactId: string, body: string): Promise<{ id: string }> {
    return this.request<{ id: string }>('/crm/v3/objects/notes', {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          hs_note_body: body,
          hs_timestamp: new Date().toISOString(),
        },
        associations: [
          {
            to: { id: contactId },
            types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 202 }],
          },
        ],
      }),
    });
  }

  /** Create a task on a contact. Association type 204 is task to contact. */
  async createTask(
    contactId: string,
    args: {
      subject: string;
      body: string;
      priority: 'HIGH' | 'MEDIUM' | 'LOW';
      due_iso?: string;
      ownerId?: number;
    }
  ): Promise<{ id: string }> {
    const properties: Record<string, string> = {
      hs_task_subject: args.subject,
      hs_task_body: args.body,
      hs_task_priority: args.priority,
      hs_task_status: 'NOT_STARTED',
      // Nine in the morning where the user is.
      hs_timestamp: args.due_iso
        ? new Date(`${args.due_iso}T09:00:00`).toISOString()
        : new Date().toISOString(),
    };
    if (args.ownerId) properties.hubspot_owner_id = String(args.ownerId);
    return this.request<{ id: string }>('/crm/v3/objects/tasks', {
      method: 'POST',
      body: JSON.stringify({
        properties,
        associations: [
          {
            to: { id: contactId },
            types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 204 }],
          },
        ],
      }),
    });
  }
}

export function getHubSpotClient(): HubSpotClient {
  const config = getConfig();
  return new HubSpotClient(config.mode === 'sample' ? null : config.hubspot.token);
}
