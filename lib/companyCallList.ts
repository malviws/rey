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
import { getHubSpotClient, type HubSpotContact } from './hubspot';
import { SKIP_LIFECYCLE } from './insights';
import { firstNameOf, sellerBlock, sellerIntro, type SellerProfile } from './profile';
import { MATERIAL_NOTE, renderTimeline, renderTranscripts } from './promptContext';
import { buildTimeline } from './timeline';

/**
 * Companies to contact today: up to ten of the user's own accounts, each with
 * a reason and the people to call.
 *
 * The list is for starting or restarting conversations. Accounts are ranked by
 * how long they have been quiet, then Claude reads the history of the best
 * candidates and decides which are worth a call. Companies with a closed deal
 * or one that is far along are left out. The list is built once a day.
 */

const TARGET = 10;
/** More than needed, because some drop out once their history has been read. */
const READ_CAP = 26;
const READ_CONCURRENCY = 5;

export interface CompanyContactPick {
  id: string;
  name: string;
  role: string;
  phone: string | null;
  email: string | null;
}

export interface CompanyPick {
  companyId: string;
  name: string;
  domain: string | null;
  country: string;
  reason: string;
  reasonType: ReasonType;
  suggestedOpener: string;
  priority: Priority;
  lastActivityIso: string | null;
  daysSince: number | null;
  contacts: CompanyContactPick[];
}

export interface CompanyCallListPayload {
  picks: CompanyPick[];
  meta: {
    generatedAt: string;
    /** Accounts the user owns and that aren't customers yet. */
    eligible: number;
    /** Left out because a deal is closed or far along. */
    lateStage: number;
    /** Companies whose history HubSpot didn't return. They are missing from the list. */
    unread: number;
    usage: Usage;
    ms: number;
  };
}

/** Up to three people worth calling: a phone number first, then a deciding role. */
function pickTopContacts(contacts: HubSpotContact[], limit = 3): CompanyContactPick[] {
  return contacts
    .map(c => {
      const p = c.properties;
      const phone = p.phone || p.mobilephone || null;
      const role = p.jobtitle || '';
      let score = 0;
      if (phone) score += 10;
      if (/head|chief|director|vp|president|manager|owner|lead|c[et]o/i.test(role)) score += 5;
      if (p.firstname || p.lastname) score += 2;
      return { c, phone, role, score };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ c, phone, role }) => ({
      id: c.id,
      name: [c.properties.firstname, c.properties.lastname].filter(Boolean).join(' ') || c.properties.email || 'Unknown contact',
      role,
      phone,
      email: c.properties.email || null,
    }));
}

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You help ${sellerIntro(p)} decide which companies to contact today.

${sellerBlock(p)}

${MATERIAL_NOTE}

The list is for companies to START or RESTART a conversation with: early or dormant relationships, not deals that are far along. You are given everything logged with ONE company. Decide whether ${me} should get in touch in the next day or two.

Output JSON exactly:
${CALL_READ_SHAPE}

Rules:
- contact_now is false if the conversation is already well advanced (negotiating price or contract), if it ended with a clear no, or if someone spoke with them in the last few days and nothing is open. Be willing to say false.
${CALL_READ_RULES}`;
}

interface Candidate {
  companyId: string;
  name: string;
  domain: string | null;
  country: string;
  lifecycle: string;
  lastActivityIso: string | null;
  daysSince: number | null;
  numDeals: number;
  score: number;
}

/** Stage names that mean a deal is far along. Closed stages are recognised by HubSpot's own flag. */
const LATE_STAGE_RE = /\b(negotiat\w*|proposal|offer|quote|contract|signed|signature|commit\w*|closing|closed|won|lost)\b/i;
const LATE_STAGE_PROBABILITY = 0.8;

interface ReadResult {
  read: CallRead | null;
  contacts: CompanyContactPick[];
  lateStage: boolean;
  /** The history could not be read, so nothing can be said about this company. */
  failed: boolean;
  usage: Usage;
}

async function readCompany(cand: Candidate): Promise<ReadResult> {
  const result: ReadResult = { read: null, contacts: [], lateStage: false, failed: false, usage: NO_USAGE };
  const hs = getHubSpotClient();

  if (cand.numDeals > 0) {
    const deals = await hs.getCompanyDealsWithLabels(cand.companyId);
    const late = deals.some(
      d =>
        d.stageClosed === true ||
        (d.stageProbability !== null && d.stageProbability >= LATE_STAGE_PROBABILITY) ||
        LATE_STAGE_RE.test(d.stageLabel)
    );
    if (late) return { ...result, lateStage: true };
  }

  const full = await hs.getCompanyEngagementsFull(cand.companyId);
  result.contacts = pickTopContacts(full.contacts);
  const emails = full.contacts.map(c => c.properties.email).filter((e): e is string => Boolean(e));
  const sets = await Promise.all(emails.slice(0, 6).map(findTranscriptsForContactEmail));
  const transcripts = [...new Map(sets.flat().map(t => [t.id, t])).values()];
  const timeline = buildTimeline(full.engagements);
  // Nothing logged: a first contact, which needs no reading.
  if (timeline.length === 0 && transcripts.length === 0) return result;
  const material = [renderTimeline(timeline, { maxItems: 18, bodyLimit: 600 }), renderTranscripts(transcripts)]
    .join('\n\n')
    .trim();

  const { data, usage } = await askClaudeJson(
    {
      feature: 'company-read',
      subject: cand.companyId,
      system: systemPrompt(getConfig().profile),
      user: [
        `TODAY: ${todayForPrompt()}`,
        `COMPANY: ${cand.name}${cand.country ? ` (${cand.country})` : ''}`,
        `LIFECYCLE STAGE: ${cand.lifecycle || 'unknown'}`,
        `LAST ACTIVITY: ${cand.daysSince === null ? 'unknown' : daysAgo(cand.daysSince)}`,
        '',
        'HISTORY, NEWEST FIRST:',
        '',
        material,
      ].join('\n'),
      effort: 'low',
    },
    validateCallRead
  );
  return { ...result, read: data, usage };
}

const cacheKey = (ownerId: number) => `${ownerId}-${localDateKey()}`;

export async function getCachedCompanyCallList(ownerId: number): Promise<CompanyCallListPayload | null> {
  return getCached<CompanyCallListPayload>('company-call-list', cacheKey(ownerId));
}

export async function generateCompanyCallList(
  ownerId: number,
  options: { refresh?: boolean } = {}
): Promise<CompanyCallListPayload> {
  const t0 = Date.now();
  if (!options.refresh) {
    const hit = await getCachedCompanyCallList(ownerId);
    if (hit) return hit;
  }

  const companies = await getHubSpotClient().searchCompaniesByOwner(ownerId);
  const candidates: Candidate[] = companies
    .filter(c => !SKIP_LIFECYCLE.has((c.properties.lifecyclestage || '').toLowerCase()))
    .map(c => {
      const p = c.properties;
      const lastActivityIso = p.notes_last_activity_date || p.notes_last_contacted || null;
      const days = daysSince(lastActivityIso);
      const numDeals = Number(p.num_associated_deals) || 0;
      // Three days to three months of silence is when a call is due. A company
      // spoken to yesterday or untouched for a year comes further down.
      let score = 20;
      if (days === null) score += 8;
      else if (days < 3) score += 2;
      else if (days <= 30) score += 40;
      else if (days <= 90) score += 30;
      else if (days <= 180) score += 18;
      else score += 8;
      if (numDeals === 0) score += 8;
      if (Number(p.num_associated_contacts) > 0) score += 5;
      return {
        companyId: c.id,
        name: p.name || p.domain || '(unnamed company)',
        domain: p.domain || p.website || null,
        country: p.country || '',
        lifecycle: p.lifecyclestage || '',
        lastActivityIso,
        daysSince: days,
        numDeals,
        score,
      };
    })
    .sort((a, b) => b.score - a.score);

  const toRead = candidates.slice(0, READ_CAP);
  const usage: Usage = { ...NO_USAGE };
  let firstError: unknown = null;
  let failures = 0;
  const reads = await mapWithConcurrency(toRead, READ_CONCURRENCY, c =>
    readCompany(c).catch((e: unknown): ReadResult => {
      firstError ??= e;
      return { read: null, contacts: [], lateStage: false, failed: true, usage: NO_USAGE };
    })
  );

  const picks: CompanyPick[] = [];
  let lateStage = 0;
  reads.forEach((r, i) => {
    usage.input_tokens += r.usage.input_tokens;
    usage.output_tokens += r.usage.output_tokens;
    if (r.lateStage) lateStage++;
    if (r.failed) failures++;
    if (r.lateStage || r.failed || (r.read && !r.read.contact_now)) return;
    const c = toRead[i];
    picks.push({
      companyId: c.companyId,
      name: c.name,
      domain: c.domain,
      country: c.country,
      reason:
        r.read?.reason ||
        (c.daysSince === null
          ? 'Nothing logged yet. Worth a first contact.'
          : `Last entry ${daysAgo(c.daysSince)}, and no conversation is logged.`),
      reasonType: r.read?.reason_type ?? 'speculation',
      suggestedOpener: r.read?.opener ?? '',
      priority: r.read?.priority ?? 'low',
      lastActivityIso: c.lastActivityIso,
      daysSince: c.daysSince,
      contacts: r.contacts,
    });
  });
  // One unreadable company is no reason to stop, but if none could be read, say why.
  if (failures > 0 && failures === toRead.length) {
    throw firstError ?? new Error('The history of your companies could not be read from HubSpot. Try again.');
  }
  picks.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);

  const payload: CompanyCallListPayload = {
    picks: picks.slice(0, TARGET),
    meta: {
      generatedAt: new Date().toISOString(),
      eligible: candidates.length,
      lateStage,
      unread: failures,
      usage,
      ms: Date.now() - t0,
    },
  };
  await setCached('company-call-list', cacheKey(ownerId), payload);
  return payload;
}
