import { getCached, setCached } from './cache';
import {
  CALL_READ_RULES,
  CALL_READ_SHAPE,
  PRIORITY_RANK,
  validateCallRead,
  type CallRead,
  type Priority,
  type ReasonType,
} from './callReads';
import { askClaudeJson, NO_USAGE, type Usage } from './claude';
import { mapWithConcurrency } from './concurrency';
import { getConfig } from './config';
import { daysAgo, daysSince, localDateKey, todayForPrompt } from './dates';
import { findTranscriptsForContactEmail } from './fireflies';
import { leadDisplayName } from './format';
import { getHubSpotClient } from './hubspot';
import { awaitsYourReply, computeExcludedLeadStageIds, isLeadWorkable, SKIP_LIFECYCLE } from './insights';
import { isObject } from './json';
import { confidentialityRules, firstNameOf, sellerBlock, sellerIntro, type SellerProfile } from './profile';
import { MATERIAL_NOTE, renderTimeline, renderTranscripts } from './promptContext';
import { scoreLead } from './score';
import { buildTimeline } from './timeline';

/**
 * People to call today: up to 15 leads and contacts from two groups.
 *
 * - Follow-up: people with a history. Claude reads it and says whether a call
 *   is due, with a reason from what was last discussed.
 * - New: people nobody has spoken to yet. There is no history to refer to, so
 *   the opener is marked as a guess based on role and company.
 *
 * Everyone is ranked first, without Claude. Only the best follow-up candidates
 * are read one by one, and the openers for new people come from one request.
 * The list is built once a day, and the new people rotate with the date.
 */

const DAY_MS = 86_400_000;
const TARGET = 15;
const NEW_TARGET = 9;
const FOLLOW_UP_TARGET = TARGET - NEW_TARGET;
const MEETING_WINDOW_MS = 60 * DAY_MS;
const READ_CAP = 18;
const READ_CONCURRENCY = 6;

export type CallPool = 'new' | 'follow_up';

export interface CallPick {
  kind: 'lead' | 'contact';
  id: string;
  name: string;
  company: string;
  role: string;
  email: string | null;
  phone: string | null;
  pool: CallPool;
  reason: string;
  reasonType: ReasonType;
  suggestedOpener: string;
  priority: Priority;
  lastActivityIso: string | null;
  daysSince: number | null;
}

export interface SmartCallListPayload {
  picks: CallPick[];
  meta: {
    generatedAt: string;
    considered: { leads: number; contacts: number };
    /** People whose history HubSpot didn't return. They are missing from the list. */
    unread: number;
    usage: Usage;
    ms: number;
  };
}

interface Candidate {
  kind: 'lead' | 'contact';
  id: string;
  contactId: string | null;
  name: string;
  company: string;
  role: string;
  email: string | null;
  phone: string | null;
  lastActivityIso: string | null;
  daysSince: number | null;
  pool: CallPool;
  score: number;
}

/** Ten days to two months after the last contact is the best time to follow up. */
function followUpScore(daysSince: number | null): number {
  if (daysSince === null) return 0;
  if (daysSince < 3) return 5;
  if (daysSince <= 10) return 40;
  if (daysSince <= 30) return 70;
  if (daysSince <= 60) return 60;
  if (daysSince <= 120) return 35;
  return 15;
}

/** With a phone number, a role and a company there is something to open with. */
function newContactScore(c: Pick<Candidate, 'phone' | 'role' | 'company' | 'daysSince'>): number {
  let score = 20;
  if (c.phone) score += 25;
  if (c.role) score += 10;
  if (c.company) score += 10;
  if (c.daysSince === null) score += 15;
  else if (c.daysSince > 90) score += 10;
  return score;
}

async function gatherCandidates(ownerId: number) {
  const hs = getHubSpotClient();
  const now = Date.now();
  const [leads, contacts, scheduledContactIds, pipelines] = await Promise.all([
    hs.searchAllLeadsByOwner(ownerId),
    hs.searchAllContactsByOwner(ownerId),
    hs.getUpcomingMeetingContactIds(ownerId, now, now + MEETING_WINDOW_MS),
    hs.getLeadPipelines(),
  ]);
  const excludedStageIds = computeExcludedLeadStageIds(pipelines);
  const contactById = new Map(contacts.map(c => [c.id, c]));

  const candidates: Candidate[] = [];
  /** Contacts that a lead already stands for, whether or not the lead made the list. */
  const coveredIds = new Set<string>();
  const coveredEmails = new Set<string>();

  for (const lead of leads) {
    const p = lead.properties;
    const contactId = p.hs_primary_contact_id ?? null;
    const email = p.hs_associated_contact_email ?? null;
    if (contactId) coveredIds.add(contactId);
    if (email) coveredEmails.add(email.toLowerCase());

    if (!isLeadWorkable(lead, excludedStageIds)) continue;
    if (contactId && scheduledContactIds.has(contactId)) continue;
    // They wrote last. That belongs in "Replies owed".
    if (awaitsYourReply(lead, now)) continue;

    const { lastActivityIso } = scoreLead(lead);
    const days = daysSince(lastActivityIso);
    const contact = contactId ? contactById.get(contactId)?.properties : undefined;
    const base = {
      kind: 'lead' as const,
      id: lead.id,
      contactId,
      name: leadDisplayName(p),
      company: p.hs_associated_company_name || p.hs_associated_company_domain || '',
      role: p.hs_contact_job_title || contact?.jobtitle || '',
      email,
      phone: contact?.phone || contact?.mobilephone || null,
      lastActivityIso,
      daysSince: days,
    };
    const pool: CallPool = days !== null ? 'follow_up' : 'new';
    candidates.push({ ...base, pool, score: pool === 'follow_up' ? followUpScore(days) : newContactScore(base) });
  }

  for (const c of contacts) {
    const p = c.properties;
    if (coveredIds.has(c.id) || scheduledContactIds.has(c.id)) continue;
    if (p.email && coveredEmails.has(p.email.toLowerCase())) continue;
    if (SKIP_LIFECYCLE.has((p.lifecyclestage || '').toLowerCase())) continue;

    const lastActivityIso = p.notes_last_activity_date || p.notes_last_contacted || null;
    const days = daysSince(lastActivityIso);
    const base = {
      kind: 'contact' as const,
      id: c.id,
      contactId: c.id,
      name: [p.firstname, p.lastname].filter(Boolean).join(' ') || p.email || 'Unknown contact',
      company: p.company || '',
      role: p.jobtitle || '',
      email: p.email || null,
      phone: p.phone || p.mobilephone || null,
      lastActivityIso,
      daysSince: days,
    };
    const pool: CallPool = p.notes_last_contacted && days !== null && days <= 120 ? 'follow_up' : 'new';
    candidates.push({ ...base, pool, score: pool === 'follow_up' ? followUpScore(days) : newContactScore(base) });
  }

  return { candidates, leads: leads.length, contacts: contacts.length };
}

// ----- Follow-up: read the history -----

function followUpPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You help ${sellerIntro(p)} decide whom to call today.

${sellerBlock(p)}

${MATERIAL_NOTE}

You are given everything logged with ONE person ${me} or a colleague has been in contact with. Decide whether ${me} should CALL them in the next day or two, and give a reason the call can be opened with.

Output JSON exactly:
${CALL_READ_SHAPE}

Rules:
- contact_now is false if the last contact was only days ago and nothing is open, if they asked not to be contacted, or if it ended with a clear no. Be willing to say false.
${CALL_READ_RULES}`;
}

async function readPerson(cand: Candidate): Promise<{ read: CallRead | null; usage: Usage }> {
  if (!cand.contactId) return { read: null, usage: NO_USAGE };
  const { contact, engagements } = await getHubSpotClient().getContactEngagementsFull(cand.contactId);
  const transcripts = await findTranscriptsForContactEmail(contact.properties.email || cand.email || '');
  const timeline = buildTimeline(engagements);
  if (timeline.length === 0 && transcripts.length === 0) return { read: null, usage: NO_USAGE };

  const { data, usage } = await askClaudeJson(
    {
      feature: 'person-read',
      subject: cand.id,
      system: followUpPrompt(getConfig().profile),
      user: [
        `TODAY: ${todayForPrompt()}`,
        `PERSON: ${[cand.name, cand.role].filter(Boolean).join(', ')}${cand.company ? ` at ${cand.company}` : ''}`,
        `LAST ACTIVITY: ${cand.daysSince === null ? 'unknown' : daysAgo(cand.daysSince)}`,
        '',
        'HISTORY, NEWEST FIRST:',
        '',
        renderTimeline(timeline, { maxItems: 20, bodyLimit: 700 }),
        '',
        renderTranscripts(transcripts),
      ]
        .join('\n')
        .trim(),
      effort: 'low',
    },
    validateCallRead
  );
  return { read: data, usage };
}

// ----- New people: one request for all openers -----

function openerPrompt(p: SellerProfile): string {
  return `You write opening lines for first calls by ${sellerIntro(p)}.

${sellerBlock(p)}

You get a numbered list of people NOBODY has spoken to yet. For each, write one sentence to open the call with, fitting their role and company.

Rules:
- Start from a problem someone in that role is likely to have and that the seller's product solves. A question usually works better than a statement.
- These lines are guesses, because there is no history. Keep them plausible, and never refer to an earlier conversation, email or visit.
- No product names, no "I'd like to introduce", no compliments.
- Vary the lines, so two people at similar companies don't hear the same sentence.
${confidentialityRules(p)}
- No em-dashes (—). Write in ${p.language}.

Output JSON exactly, with one entry per number in the list:
{ "openers": [ { "i": number, "opener": string } ] }

Output ONLY the JSON.`;
}

function validateOpeners(x: unknown): x is { openers: Array<{ i: number; opener: string }> } {
  return (
    isObject(x) &&
    Array.isArray(x.openers) &&
    x.openers.every(e => isObject(e) && typeof e.i === 'number' && typeof e.opener === 'string')
  );
}

async function writeOpeners(people: Candidate[]): Promise<{ openers: Map<number, string>; usage: Usage }> {
  if (people.length === 0) return { openers: new Map(), usage: NO_USAGE };
  const { data, usage } = await askClaudeJson(
    {
      feature: 'openers',
      subject: people.map(c => c.id).join(','),
      system: openerPrompt(getConfig().profile),
      user: `PEOPLE:\n${people
        .map((c, i) => `${i}. ${[c.name, c.role].filter(Boolean).join(', ')}${c.company ? ` at ${c.company}` : ''}`)
        .join('\n')}`,
      effort: 'low',
    },
    validateOpeners
  );
  return { openers: new Map(data.openers.map(o => [o.i, o.opener])), usage };
}

// ----- The list -----

const cacheKey = (ownerId: number) => `${ownerId}-${localDateKey()}`;

export async function getCachedSmartCallList(ownerId: number): Promise<SmartCallListPayload | null> {
  return getCached<SmartCallListPayload>('smart-call-list', cacheKey(ownerId));
}

export async function generateSmartCallList(
  ownerId: number,
  options: { refresh?: boolean } = {}
): Promise<SmartCallListPayload> {
  const t0 = Date.now();
  if (!options.refresh) {
    const hit = await getCachedSmartCallList(ownerId);
    if (hit) return hit;
  }

  const { candidates, leads, contacts } = await gatherCandidates(ownerId);
  const byScore = (a: Candidate, b: Candidate) => b.score - a.score;
  const followUps = candidates.filter(c => c.pool === 'follow_up').sort(byScore);
  const newPeople = candidates.filter(c => c.pool === 'new').sort(byScore);

  const usage: Usage = { ...NO_USAGE };
  const add = (u: Usage) => {
    usage.input_tokens += u.input_tokens;
    usage.output_tokens += u.output_tokens;
  };
  const pick = (c: Candidate, extra: Pick<CallPick, 'reason' | 'reasonType' | 'suggestedOpener' | 'priority'>): CallPick => ({
    kind: c.kind,
    id: c.id,
    name: c.name,
    company: c.company,
    role: c.role,
    email: c.email,
    phone: c.phone,
    pool: c.pool,
    lastActivityIso: c.lastActivityIso,
    daysSince: c.daysSince,
    ...extra,
  });

  // Follow-ups: read the best candidates and keep those worth a call.
  const toRead = followUps.slice(0, READ_CAP);
  let firstError: unknown = null;
  let failures = 0;
  const reads = await mapWithConcurrency(toRead, READ_CONCURRENCY, c =>
    readPerson(c).catch((e: unknown) => {
      firstError ??= e;
      failures++;
      return { read: null, usage: NO_USAGE };
    })
  );
  if (failures > 0 && failures === toRead.length) throw firstError;
  const followUpPicks: CallPick[] = [];
  reads.forEach(({ read, usage: u }, i) => {
    add(u);
    if (!read?.contact_now) return;
    followUpPicks.push(
      pick(toRead[i], {
        reason: read.reason,
        reasonType: read.reason_type,
        suggestedOpener: read.opener,
        priority: read.priority,
      })
    );
  });
  followUpPicks.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  const keptFollowUps = followUpPicks.slice(0, FOLLOW_UP_TARGET);

  // New people: a full list's worth further along each day, so tomorrow's
  // names are different ones.
  const day = Math.floor(Date.parse(`${localDateKey()}T00:00:00Z`) / DAY_MS);
  const start = newPeople.length > TARGET ? (day * TARGET) % newPeople.length : 0;
  const rotated = [...newPeople.slice(start), ...newPeople.slice(0, start)];
  const chosen = rotated.slice(0, TARGET - keptFollowUps.length);
  const { openers, usage: openerUsage } = await writeOpeners(chosen);
  add(openerUsage);

  const payload: SmartCallListPayload = {
    picks: [
      ...keptFollowUps,
      ...chosen.map((c, i) =>
        pick(c, {
          reason:
            c.daysSince === null
              ? 'Nobody has contacted them yet.'
              : `No conversation so far. Last entry in HubSpot ${daysAgo(c.daysSince)}.`,
          reasonType: 'speculation',
          suggestedOpener: openers.get(i) ?? '',
          priority: 'medium',
        })
      ),
    ],
    meta: {
      generatedAt: new Date().toISOString(),
      considered: { leads, contacts },
      unread: failures,
      usage,
      ms: Date.now() - t0,
    },
  };
  await setCached('smart-call-list', cacheKey(ownerId), payload);
  return payload;
}
