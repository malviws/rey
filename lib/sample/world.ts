import type { CallRead } from '../callReads';
import { CALL_RESULTS } from '../callResults';
import type { FirefliesTranscript } from '../fireflies';
import type { Sentiment } from '../summary';
import { Clock } from './clock';
import { SAMPLE_CONFIG } from './config';

/**
 * A small HubSpot account in memory: records, the links between them, meeting
 * recordings, and the prepared answers that stand in for Claude.
 */

export type ObjectType =
  | 'contacts'
  | 'companies'
  | 'leads'
  | 'deals'
  | 'emails'
  | 'notes'
  | 'calls'
  | 'meetings'
  | 'tasks';

export interface SampleRecord {
  id: string;
  properties: Record<string, string | null>;
  createdAt: string;
  updatedAt: string;
}

export interface Ref {
  type: ObjectType;
  id: string;
}

const FIRST_ID: Record<ObjectType, number> = {
  companies: 40_101,
  contacts: 51_201,
  leads: 62_301,
  deals: 73_401,
  meetings: 84_501,
  emails: 810_001,
  notes: 820_001,
  calls: 830_001,
  tasks: 850_001,
};

const OWNER_ID = SAMPLE_CONFIG.hubspot.owner.id;
const OWNER_EMAIL = SAMPLE_CONFIG.hubspot.owner.email;

/** HubSpot's built-in call results. */
export const LEAD_PIPELINE = {
  id: 'sample-leads',
  label: 'Lead pipeline',
  stages: [
    { id: 'lead-new', label: 'New', displayOrder: 0, metadata: { leadState: 'NEW' } },
    { id: 'lead-attempting', label: 'Attempting', displayOrder: 1, metadata: { leadState: 'IN_PROGRESS' } },
    { id: 'lead-connected', label: 'Connected', displayOrder: 2, metadata: { leadState: 'IN_PROGRESS' } },
    { id: 'lead-qualified', label: 'Qualified', displayOrder: 3, metadata: { leadState: 'QUALIFIED' } },
    { id: 'lead-unqualified', label: 'Unqualified', displayOrder: 4, metadata: { leadState: 'UNQUALIFIED' } },
  ],
};

export type LeadStage = 'new' | 'attempting' | 'connected' | 'qualified' | 'unqualified';

const dealStage = (id: string, label: string, displayOrder: number, probability: string, isClosed = 'false') => ({
  id: `deal-${id}`,
  label,
  displayOrder,
  metadata: { probability, isClosed },
});

export const DEAL_PIPELINE = {
  id: 'sample-sales',
  label: 'Sales pipeline',
  stages: [
    dealStage('discovery', 'Discovery', 0, '0.2'),
    dealStage('demo', 'Demo done', 1, '0.4'),
    dealStage('trial', 'Trial', 2, '0.6'),
    dealStage('offer', 'Offer sent', 3, '0.8'),
    dealStage('won', 'Closed won', 4, '1.0', 'true'),
    dealStage('lost', 'Closed lost', 5, '0.0', 'true'),
  ],
};

export type DealStage = 'discovery' | 'demo' | 'trial' | 'offer' | 'won' | 'lost';

/** What a lead story knows about its lead, for the prepared answers. */
export interface LeadFacts {
  /** Where things stand, what they care about, what is open. */
  summary: [string, string, string];
  owe?: string[];
  sentiment: Sentiment;
  action: string;
  competitors?: Array<{ competitor: string; context: string; when: string }>;
  draft: { subject: string; body: string; why: string };
  /** Building blocks for the email templates and the sequence planner. */
  parts: {
    /** A sentence about the company: "They run 18 garden centres, and spring doubles the team." */
    hook: string;
    /** What goes wrong today, as a noun phrase: "weekend rotas that change with the weather". */
    pain: string;
    /** The job the product takes over: "the weekend rota". */
    task: string;
    /** What they talked about: "cover for sunny weekends". */
    topic: string;
    /** What would be better, as a clause: "a sunny Saturday is covered by ten in the morning". */
    gain: string;
    /** When the first contact was. */
    since: string;
  };
  /** Verdicts for the two call lists. Without one, the lists skip this lead. */
  companyRead?: CallRead;
  personRead?: CallRead;
}

export class World {
  readonly clock: Clock;
  readonly objects: Record<ObjectType, Map<string, SampleRecord>> = {
    contacts: new Map(),
    companies: new Map(),
    leads: new Map(),
    deals: new Map(),
    emails: new Map(),
    notes: new Map(),
    calls: new Map(),
    meetings: new Map(),
    tasks: new Map(),
  };
  readonly answers = new Map<string, unknown>();
  /** By lead ID and by company ID. */
  readonly facts = new Map<string, LeadFacts>();
  /** Opening lines for people nobody has spoken to yet, by contact ID. */
  readonly openers = new Map<string, string>();
  readonly recordings: FirefliesTranscript[] = [];
  /** Records by a readable name, so stories can refer to each other. */
  readonly named = new Map<string, Ref>();
  private readonly links = new Map<string, string[]>();

  constructor(now: Date) {
    this.clock = new Clock(now);
  }

  // ----- Records and links -----

  add(type: ObjectType, properties: Record<string, string | null>, createdAt: string): Ref {
    const id = String(FIRST_ID[type] + this.objects[type].size);
    this.objects[type].set(id, {
      id,
      properties: { hubspot_owner_id: OWNER_ID, hs_object_id: id, hs_createdate: createdAt, createdate: createdAt, ...properties },
      createdAt,
      updatedAt: createdAt,
    });
    return { type, id };
  }

  get(ref: Ref): SampleRecord {
    const rec = this.objects[ref.type].get(ref.id);
    if (!rec) throw new Error(`No ${ref.type} record ${ref.id}`);
    return rec;
  }

  link(a: Ref, b: Ref): void {
    const push = (from: Ref, to: Ref) => {
      const key = `${from.type}:${from.id}>${to.type}`;
      const list = this.links.get(key) ?? [];
      if (!list.includes(to.id)) this.links.set(key, [...list, to.id]);
    };
    push(a, b);
    push(b, a);
  }

  linked(type: string, id: string, to: string): string[] {
    return this.links.get(`${type}:${id}>${to}`) ?? [];
  }

  name(key: string, ref: Ref): Ref {
    this.named.set(key, ref);
    return ref;
  }

  id(key: string): string {
    const ref = this.named.get(key);
    if (!ref) throw new Error(`Nothing is named ${key}`);
    return ref.id;
  }

  answer(feature: string, subject: string, value: unknown): void {
    this.answers.set(`${feature}:${subject}`, value);
  }

  // ----- Building blocks for the stories -----

  company(c: {
    name: string;
    domain: string;
    country: string;
    city: string;
    industry: string;
    employees: number;
    about: string;
    lifecycle?: string;
  }): Ref {
    return this.add(
      'companies',
      {
        name: c.name,
        domain: c.domain,
        website: `https://www.${c.domain}`,
        country: c.country,
        city: c.city,
        industry: c.industry,
        numberofemployees: String(c.employees),
        description: c.about,
        lifecyclestage: c.lifecycle ?? 'lead',
      },
      this.clock.ago(150, '09:00')
    );
  }

  person(company: Ref, fullName: string, jobtitle: string, phone: string | null, opener?: string): Ref {
    const split = fullName.lastIndexOf(' ');
    const firstname = fullName.slice(0, split);
    const lastname = fullName.slice(split + 1);
    const co = this.get(company).properties;
    const mailbox = `${firstname}.${lastname}`
      .normalize('NFD')
      .toLowerCase()
      .replace(/[^a-z.]/g, '');
    const ref = this.add(
      'contacts',
      {
        firstname,
        lastname,
        email: `${mailbox}@${co.domain}`,
        jobtitle,
        phone,
        company: co.name,
        country: co.country,
        website: co.website,
        lifecyclestage: co.lifecyclestage,
      },
      this.clock.ago(140, '10:00')
    );
    this.link(company, ref);
    if (opener) this.openers.set(ref.id, opener);
    return ref;
  }

  lead(person: Ref, stage: LeadStage, inStageSince: string): Ref {
    const p = this.get(person).properties;
    const companyId = this.linked('contacts', person.id, 'companies')[0];
    const co = this.objects.companies.get(companyId)?.properties;
    const s = LEAD_PIPELINE.stages.find(x => x.id === `lead-${stage}`)!;
    const ref = this.add(
      'leads',
      {
        hs_lead_name: `${p.firstname} ${p.lastname}`,
        hs_associated_contact_firstname: p.firstname,
        hs_associated_contact_lastname: p.lastname,
        hs_associated_contact_email: p.email,
        hs_associated_company_name: co?.name ?? null,
        hs_associated_company_domain: co?.domain ?? null,
        hs_contact_job_title: p.jobtitle,
        hs_primary_contact_id: person.id,
        hs_primary_company_id: companyId ?? null,
        hs_pipeline: LEAD_PIPELINE.id,
        hs_pipeline_stage: s.id,
        hs_pipeline_stage_category_v2: s.metadata.leadState,
        hs_v2_date_entered_current_stage: inStageSince,
        hs_lead_is_open: stage === 'unqualified' || stage === 'qualified' ? 'false' : 'true',
        hs_lead_is_disqualified: stage === 'unqualified' ? 'true' : 'false',
      },
      this.clock.ago(120, '10:00')
    );
    this.link(ref, person);
    if (companyId) this.link(ref, { type: 'companies', id: companyId });
    return ref;
  }

  /** What Rey says about a lead and its company, wherever it is asked. Customers have no lead. */
  story(ref: Ref, facts: LeadFacts): void {
    this.facts.set(ref.id, facts);
    if (ref.type !== 'leads') return;
    for (const companyId of this.linked('leads', ref.id, 'companies')) this.facts.set(companyId, facts);
  }

  deal(d: {
    name: string;
    stage: DealStage;
    amount: number;
    created: string;
    close: string;
    people: Ref[];
    description?: string;
    lostReason?: string;
    wonReason?: string;
  }): Ref {
    const stage = DEAL_PIPELINE.stages.find(s => s.id === `deal-${d.stage}`)!;
    const ref = this.add(
      'deals',
      {
        dealname: d.name,
        pipeline: DEAL_PIPELINE.id,
        dealstage: stage.id,
        amount: String(d.amount),
        deal_currency_code: 'GBP',
        createdate: d.created,
        closedate: d.close,
        hs_deal_stage_probability: stage.metadata.probability,
        dealtype: 'newbusiness',
        hs_num_associated_contacts: String(d.people.length),
        description: d.description ?? null,
        closed_lost_reason: d.lostReason ?? null,
        closed_won_reason: d.wonReason ?? null,
      },
      d.created
    );
    return this.attach(ref, d.people);
  }

  private attach(ref: Ref, people: Ref[]): Ref {
    for (const p of people) {
      this.link(ref, p);
      const companyId = this.linked('contacts', p.id, 'companies')[0];
      if (companyId) this.link(ref, { type: 'companies', id: companyId });
    }
    return ref;
  }

  sent(person: Ref, at: string, subject: string, body: string, seen: { opened?: string; clicked?: string } = {}): Ref {
    return this.attach(
      this.add(
        'emails',
        {
          hs_timestamp: at,
          hs_email_subject: subject,
          hs_email_text: body,
          hs_email_direction: 'EMAIL',
          hs_email_status: 'SENT',
          hs_email_from_email: OWNER_EMAIL,
          hs_email_to_email: this.get(person).properties.email,
          hs_email_last_open_date: seen.opened ?? seen.clicked ?? null,
          hs_email_last_click_date: seen.clicked ?? null,
        },
        at
      ),
      [person]
    );
  }

  received(person: Ref, at: string, subject: string, body: string): Ref {
    return this.attach(
      this.add(
        'emails',
        {
          hs_timestamp: at,
          hs_email_subject: subject,
          hs_email_text: body,
          hs_email_direction: 'INCOMING_EMAIL',
          hs_email_status: 'SENT',
          hs_email_from_email: this.get(person).properties.email,
          hs_email_to_email: OWNER_EMAIL,
        },
        at
      ),
      [person]
    );
  }

  /** `person` is null for calls that aren't linked to anyone, for example a switchboard. */
  call(person: Ref | null, at: string, minutes: number, title: string, body: string, result: string = CALL_RESULTS.connected): Ref {
    return this.attach(
      this.add(
        'calls',
        {
          hs_timestamp: at,
          hs_call_title: title,
          hs_call_body: body,
          hs_call_duration: String(minutes * 60_000),
          hs_call_direction: 'OUTBOUND',
          hs_call_disposition: result,
          hs_call_status: 'COMPLETED',
        },
        at
      ),
      person ? [person] : []
    );
  }

  note(person: Ref, at: string, body: string): Ref {
    return this.attach(this.add('notes', { hs_timestamp: at, hs_note_body: body }, at), [person]);
  }

  task(person: Ref, at: string, subject: string, body: string, status: 'COMPLETED' | 'NOT_STARTED' = 'COMPLETED'): Ref {
    return this.attach(
      this.add(
        'tasks',
        {
          hs_timestamp: at,
          hs_task_subject: subject,
          hs_task_body: body,
          hs_task_status: status,
          hs_task_priority: 'MEDIUM',
        },
        at
      ),
      [person]
    );
  }

  meeting(
    people: Ref[],
    m: { at: string; minutes: number; title: string; body: string; booked: string; outcome?: string }
  ): Ref {
    return this.attach(
      this.add(
        'meetings',
        {
          hs_timestamp: m.at,
          hs_meeting_title: m.title,
          hs_meeting_body: m.body,
          hs_meeting_start_time: m.at,
          hs_meeting_end_time: this.clock.plusMinutes(m.at, m.minutes),
          hs_meeting_outcome: m.outcome ?? (Date.parse(m.at) < this.clock.nowMs ? 'COMPLETED' : 'SCHEDULED'),
          hs_createdate: m.booked,
        },
        m.booked
      ),
      people
    );
  }

  /** A recording as Fireflies lists it. */
  recording(r: {
    id: string;
    title: string;
    at: string;
    minutes: number;
    people: Ref[];
    colleagues?: string[];
    overview: string;
  }): void {
    this.recordings.push({
      id: r.id,
      title: r.title,
      dateString: r.at,
      duration: r.minutes,
      participants: [
        ...r.people.map(p => this.get(p).properties.email ?? ''),
        OWNER_EMAIL,
        ...(r.colleagues ?? []),
      ],
      organizer_email: OWNER_EMAIL,
      host_email: OWNER_EMAIL,
      summary: { overview: r.overview, short_summary: null, bullet_gist: null, keywords: null, action_items: null },
    });
  }

  /**
   * Fill in what HubSpot works out by itself: the last engagement of every
   * lead, the last activity of contacts and companies, and the counts.
   */
  finish(): void {
    const now = this.clock.nowMs;
    interface Moment {
      ms: number;
      type: string;
      /** Opens and clicks count for the lead, but aren't logged activities. */
      logged: boolean;
    }
    const momentsOf = (type: 'contacts' | 'companies', id: string): Moment[] => {
      const list: Moment[] = [];
      const push = (iso: string | null | undefined, kind: string, logged: boolean) => {
        const ms = iso ? Date.parse(iso) : NaN;
        if (ms <= now) list.push({ ms, type: kind, logged });
      };
      const each = (kind: ObjectType, fn: (p: SampleRecord['properties']) => void) => {
        for (const recId of this.linked(type, id, kind)) fn(this.objects[kind].get(recId)!.properties);
      };
      each('emails', p => {
        push(p.hs_timestamp, p.hs_email_direction === 'EMAIL' ? 'OUTGOING_EMAIL' : 'INCOMING_EMAIL', true);
        push(p.hs_email_last_open_date, 'EMAIL_OPEN', false);
        push(p.hs_email_last_click_date, 'EMAIL_CLICK', false);
      });
      each('calls', p => push(p.hs_timestamp, 'CALL', true));
      each('meetings', p => push(p.hs_meeting_start_time, 'MEETING', true));
      return list.sort((a, b) => a.ms - b.ms);
    };
    const iso = (m: Moment | undefined) => (m ? new Date(m.ms).toISOString() : null);

    for (const lead of this.objects.leads.values()) {
      const last = momentsOf('contacts', lead.properties.hs_primary_contact_id ?? '').at(-1);
      lead.properties.hs_last_engagement_timestamp = iso(last);
      lead.properties.hs_last_engagement_type = last?.type ?? null;
      lead.properties.hs_last_activity_date = iso(last);
      lead.properties.hs_lead_email_count = String(
        this.linked('contacts', lead.properties.hs_primary_contact_id ?? '', 'emails').length
      );
      lead.properties.hs_lastmodifieddate = iso(last) ?? lead.createdAt;
    }
    for (const type of ['contacts', 'companies'] as const) {
      for (const rec of this.objects[type].values()) {
        const last = iso(momentsOf(type, rec.id).filter(m => m.logged).at(-1));
        rec.properties.notes_last_contacted = last;
        rec.properties.notes_last_activity_date = last;
        rec.properties.num_associated_deals = String(this.linked(type, rec.id, 'deals').length);
        rec.properties.num_associated_contacts = String(this.linked(type, rec.id, 'contacts').length);
        rec.properties.lastmodifieddate = last ?? rec.createdAt;
        rec.properties.hs_lastmodifieddate = last ?? rec.createdAt;
      }
    }
    for (const deal of this.objects.deals.values()) {
      const last = this.linked('deals', deal.id, 'contacts')
        .map(id => this.objects.contacts.get(id)!.properties.notes_last_activity_date ?? '')
        .sort()
        .at(-1);
      deal.properties.hs_lastmodifieddate = last || deal.createdAt;
    }
  }
}
