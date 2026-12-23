import { HubSpotError } from '../hubspot';
import { sampleWorld } from './data';
import { DEAL_PIPELINE, LEAD_PIPELINE, type ObjectType, type SampleRecord, type World } from './world';

/**
 * Answers the HubSpot requests of lib/hubspot.ts from the sample account in
 * memory. Changes work, but only in memory: they are gone after a restart.
 */

interface Filter {
  propertyName: string;
  operator: string;
  value?: string;
  highValue?: string;
}

interface SearchBody {
  filterGroups?: Array<{ filters: Filter[] }>;
  properties?: string[];
  sorts?: Array<{ propertyName: string; direction: string }>;
  limit?: number;
  after?: string;
}

const TYPES: ReadonlySet<string> = new Set([
  'contacts', 'companies', 'leads', 'deals', 'emails', 'notes', 'calls', 'meetings', 'tasks',
]);

function notFound(): HubSpotError {
  return new HubSpotError(404, JSON.stringify({ message: 'There is no such record in the sample data.' }));
}

function objectType(name: string): ObjectType {
  if (!TYPES.has(name)) throw notFound();
  return name as ObjectType;
}

/** Dates are stored as ISO text, but filters carry milliseconds. Both become numbers here. */
function comparable(value: string | null | undefined): number | string | null {
  if (value === null || value === undefined || value === '') return null;
  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return Date.parse(value);
  return /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
}

function matches(rec: SampleRecord, f: Filter): boolean {
  const actual = comparable(rec.properties[f.propertyName]);
  const wanted = comparable(f.value);
  switch (f.operator) {
    case 'HAS_PROPERTY':
      return actual !== null;
    case 'EQ':
      return actual !== null && String(actual) === String(wanted);
    case 'GTE':
      return typeof actual === 'number' && actual >= Number(wanted);
    case 'BETWEEN':
      return typeof actual === 'number' && actual >= Number(wanted) && actual <= Number(comparable(f.highValue));
    default:
      throw new HubSpotError(400, JSON.stringify({ message: `The sample data doesn't know the filter ${f.operator}.` }));
  }
}

function view(rec: SampleRecord, properties?: string[]) {
  const all = rec.properties;
  return {
    id: rec.id,
    properties: properties ? Object.fromEntries(properties.map(p => [p, all[p] ?? null])) : { ...all },
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
  };
}

function search(w: World, type: ObjectType, body: SearchBody) {
  const groups = body.filterGroups ?? [];
  const found = [...w.objects[type].values()].filter(
    rec => groups.length === 0 || groups.some(g => g.filters.every(f => matches(rec, f)))
  );
  const sort = body.sorts?.[0];
  if (sort) {
    const sign = sort.direction === 'DESCENDING' ? -1 : 1;
    const key = (r: SampleRecord) => comparable(r.properties[sort.propertyName]) ?? 0;
    found.sort((a, b) => {
      const [x, y] = [key(a), key(b)];
      return sign * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)));
    });
  }
  const start = Number(body.after ?? 0);
  const limit = body.limit ?? 10;
  const next = start + limit;
  return {
    total: found.length,
    results: found.slice(start, next).map(r => view(r, body.properties)),
    ...(next < found.length ? { paging: { next: { after: String(next) } } } : {}),
  };
}

function setLeadStage(rec: SampleRecord, stageId: string): void {
  const stage = LEAD_PIPELINE.stages.find(s => s.id === stageId);
  if (!stage) throw new HubSpotError(400, JSON.stringify({ message: 'This stage does not exist.' }));
  const now = new Date().toISOString();
  const state = stage.metadata.leadState;
  Object.assign(rec.properties, {
    hs_pipeline_stage: stage.id,
    hs_pipeline_stage_category_v2: state,
    hs_v2_date_entered_current_stage: now,
    hs_lead_is_open: state === 'QUALIFIED' || state === 'UNQUALIFIED' ? 'false' : 'true',
    hs_lead_is_disqualified: state === 'UNQUALIFIED' ? 'true' : 'false',
    hs_lastmodifieddate: now,
  });
  rec.updatedAt = now;
}

export function sampleHubSpotRequest(path: string, init: RequestInit = {}): unknown {
  const w = sampleWorld();
  const method = init.method ?? 'GET';
  const url = new URL(path, 'http://sample');
  const [, api, version, ...rest] = url.pathname.split('/');
  if (api !== 'crm') throw notFound();
  const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};

  // /crm/v3/pipelines/{leads|deals}
  if (rest[0] === 'pipelines') return { results: [rest[1] === 'leads' ? LEAD_PIPELINE : DEAL_PIPELINE] };

  if (version === 'v4') {
    // /crm/v4/associations/{from}/{to}/batch/read
    if (rest[0] === 'associations') {
      const inputs = body.inputs as Array<{ id: string }>;
      return {
        results: inputs.flatMap(({ id }) => {
          const to = w.linked(rest[1], id, rest[2]);
          return to.length > 0 ? [{ from: { id }, to: to.map(toObjectId => ({ toObjectId })) }] : [];
        }),
      };
    }
    // /crm/v4/objects/{type}/{id}/associations/{to}
    const limit = Number(url.searchParams.get('limit') ?? 500);
    return {
      results: w
        .linked(rest[1], rest[2], rest[4])
        .slice(0, limit)
        .map(toObjectId => ({ toObjectId })),
    };
  }

  // /crm/v3/objects/{type}...
  const type = objectType(rest[1]);
  const id = rest[2];
  if (id === 'search') return search(w, type, body as SearchBody);
  if (id === 'batch') {
    const { inputs, properties } = body as unknown as { inputs: Array<{ id: string }>; properties?: string[] };
    return {
      results: inputs.flatMap(i => {
        const rec = w.objects[type].get(i.id);
        return rec ? [view(rec, properties)] : [];
      }),
    };
  }

  if (!id && method === 'POST') {
    const { properties, associations } = body as unknown as {
      properties: Record<string, string>;
      associations: Array<{ to: { id: string } }>;
    };
    const contacts = associations.map(a => ({ type: 'contacts' as const, id: String(a.to.id) }));
    for (const contact of contacts) if (!w.objects.contacts.has(contact.id)) throw notFound();
    const ref = w.add(type, properties, new Date().toISOString());
    for (const contact of contacts) {
      w.link(ref, contact);
      for (const companyId of w.linked('contacts', contact.id, 'companies')) {
        w.link(ref, { type: 'companies', id: companyId });
      }
    }
    return { id: ref.id };
  }

  const rec = w.objects[type].get(id);
  if (!rec) throw notFound();
  if (method === 'PATCH') {
    const { properties } = body as { properties: Record<string, string> };
    if (type === 'leads' && properties.hs_pipeline_stage) setLeadStage(rec, properties.hs_pipeline_stage);
    return view(rec);
  }
  const properties = url.searchParams.get('properties')?.split(',');
  const associations = Object.fromEntries(
    (url.searchParams.get('associations')?.split(',') ?? [])
      .map(to => [to, w.linked(type, id, to)] as const)
      .filter(([, ids]) => ids.length > 0)
      .map(([to, ids]) => [to, { results: ids.map(i => ({ id: i, type: `${type}_to_${to}` })) }])
  );
  return { ...view(rec, properties), associations };
}
