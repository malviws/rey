import { getCached, setCached } from './cache';
import { askClaudeJson, type Usage } from './claude';
import { getConfig } from './config';
import { daysAgo, daysSince, todayForPrompt } from './dates';
import { findTranscriptsForContactEmail, type FirefliesTranscript } from './fireflies';
import {
  getHubSpotClient,
  type DealReviewBundle,
  type EngagementRecord,
  type EngagementType,
  type HubSpotContact,
  type HubSpotPipelineStage,
} from './hubspot';
import { isObject, isStringArray } from './json';
import { firstNameOf, sellerBlock, sellerIntro, type SellerProfile } from './profile';
import { formatTimelineItem, MATERIAL_NOTE, renderTranscripts, trimText } from './promptContext';
import { buildTimeline } from './timeline';

/**
 * Deal review: read everything logged on a deal, its company and its contacts,
 * plus recorded meetings, and write a read of where the deal stands and what to
 * do next.
 */

export type StakeholderCategory = 'decision_maker' | 'champion' | 'supporter' | 'blocker' | 'unknown';

export interface DealReviewStakeholder {
  name: string;
  role: string;
  email: string | null;
  category: StakeholderCategory;
  /** Which meetings, calls and threads they took part in, as one line of fact. */
  presence: string;
}

export interface DealReviewSignal {
  /** yyyy-mm-dd, or '' when it can't be pinned to a day. */
  date: string;
  what: string;
  /** Why it matters for where this deal is heading. */
  read: string;
}

export interface DealReviewNextStep {
  title: string;
  /** What to do, naming a person, a channel, a document or a promise. */
  detail: string;
  /** In plain words: "this week", "before Tuesday's call". */
  when: string;
  /** now: within two days. soon: this week. later: keep warm. */
  priority: 'now' | 'soon' | 'later';
}

export interface DealReview {
  headline: string;
  timeline_read: Array<{
    date: string;
    source: 'email' | 'call' | 'meeting' | 'meeting_transcript' | 'note' | 'task' | 'stage_change';
    one_liner: string;
    read: string;
  }>;
  stage_position: {
    /** "Sales pipeline · Proposal sent". */
    stage_label: string;
    /** What normally has to happen in this stage, and how this deal compares. */
    typical_motion: string;
    /** Age of the deal and what it means at this stage. */
    pacing: string;
  };
  stakeholder_map: DealReviewStakeholder[];
  positive_signals: DealReviewSignal[];
  friction_signals: DealReviewSignal[];
  /** Questions and objections nobody has answered yet. */
  outstanding_threads: string[];
  next_steps: DealReviewNextStep[];
  /** What could end this deal in the next 30 days. Empty when it is closed. */
  risks: string[];
  /** Only for lost deals: what would have been worth doing differently. */
  could_have_been_done?: string[];
}

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You are Rey's deal analyst for ${sellerIntro(p)}.

You read the whole history of one HubSpot deal (emails, calls, meetings, recordings, notes, tasks) and write a sharp, specific read of where it stands, with recommended next steps.

${sellerBlock(p)}

${MATERIAL_NOTE}

# How to judge a deal

What usually wins deals:
- The customer describes a concrete problem in their own words and says what it costs them, ideally in money, hours or missed targets.
- Someone with budget and authority takes part in the conversations about scope and price, not only in the demo.
- The champion sells the idea internally and brings colleagues in without being asked.
- There is a test, pilot or proof tied to something the customer already believes or remembers.
- Every conversation ends with a dated next step that the customer also works towards.

What usually kills deals:
- Decision-maker missing: the contact is keen, but whoever signs was in the demo and has been absent since, or was never mentioned. The contact then has to sell internally alone.
- A practical blocker nobody owns: data access, IT, security, legal or procurement holds things up, and no name or date is attached to it.
- "What we have is good enough": the status quo or an existing supplier covers part of the need, and nobody has shown what the gap costs.
- One path only: there is a single way to say yes, and when it stalls there is no smaller step to offer.
- Long gaps: three weeks or more without contact on an open deal. The momentum goes, and so does the internal support.
- A price without a business case: an offer is out before the customer has put a number on the problem.

Judge the fit against the ideal customer in the seller block. Judge the pace by the deal's age, its stage and its pipeline: a small extension with an existing customer can close in days, a new customer with several departments takes months.

# Output

JSON in exactly this shape, with no text around it and no markdown fences:

{
  "headline": string,                              // One line, the state of the deal now. For example "Stalled on data access; the contact is an analyst, and the COO has been silent since the 11 May demo."
  "timeline_read": [
    { "date": "YYYY-MM-DD", "source": "email|call|meeting|meeting_transcript|note|task|stage_change",
      "one_liner": string, "read": string }
  ],                                               // 3-7 turning points, oldest first
  "stage_position": {
    "stage_label": string,                         // "<pipeline> · <stage>"
    "typical_motion": string,                      // 1-2 sentences: what normally has to happen in this stage, and how this deal compares
    "pacing": string                               // the age of the deal and whether that is fast, normal or slow here
  },
  "stakeholder_map": [
    { "name": string, "role": string, "email": string|null,
      "category": "decision_maker|champion|supporter|blocker|unknown",
      "presence": string }                         // one line of fact: "In the 11 May demo and the 1 June call; not on the offer thread"
  ],
  "positive_signals": [ { "date": "YYYY-MM-DD"|"", "what": string, "read": string } ],
  "friction_signals": [ { "date": "YYYY-MM-DD"|"", "what": string, "read": string } ],
  "outstanding_threads": [ string ],               // questions and objections without an answer
  "next_steps": [
    { "title": string, "detail": string, "when": string, "priority": "now|soon|later" }
  ],                                               // 3-5 actions
  "risks": [ string ],                             // empty array if the deal is closed
  "could_have_been_done": [ string ]               // ONLY for lost deals; otherwise leave this field out
}

# Rules

- Be SPECIFIC. Every signal, turning point and next step refers to a concrete date, person, email subject or quote. No "build rapport", "send a follow-up" or "stay in touch".
- If the deal shows one of the patterns above, NAME it plainly instead of hinting at it.
- Read the roles from who was in which conversation. If the person who signs was in the demo but isn't on the offer thread, say so.
- Next steps for an open deal: concrete moves that bring it forward, each naming a person, a channel or a document. If only one path is open, one of the steps offers a smaller one.
- Next steps for a lost deal: one question that finds out why (a short reply, a debrief call), plus one later occasion to come back. Not a new pitch.
- Next steps for a won deal: a good handover, an introduction to another team or a reference.
- Say so when the history is too thin for a judgement. Don't fill gaps with guesses.
- "could_have_been_done" only for lost deals. In every other case LEAVE THE FIELD OUT.
- Address ${me} directly where it helps, and write in English whatever language the history is in.
- No em-dashes (—). Use commas, hyphens or parentheses.
- Output ONLY valid JSON.`;
}

const SOURCES = ['email', 'call', 'meeting', 'meeting_transcript', 'note', 'task', 'stage_change'];
const CATEGORIES = ['decision_maker', 'champion', 'supporter', 'blocker', 'unknown'];
const PRIORITIES = ['now', 'soon', 'later'];

function isSignalList(x: unknown): boolean {
  return (
    Array.isArray(x) &&
    x.every(
      s => isObject(s) && typeof s.date === 'string' && typeof s.what === 'string' && typeof s.read === 'string'
    )
  );
}

function validateReview(x: unknown): x is DealReview {
  if (!isObject(x)) return false;
  const pos = x.stage_position;
  return (
    typeof x.headline === 'string' &&
    Array.isArray(x.timeline_read) &&
    x.timeline_read.every(
      t =>
        isObject(t) &&
        typeof t.date === 'string' &&
        SOURCES.includes(String(t.source)) &&
        typeof t.one_liner === 'string' &&
        typeof t.read === 'string'
    ) &&
    isObject(pos) &&
    typeof pos.stage_label === 'string' &&
    typeof pos.typical_motion === 'string' &&
    typeof pos.pacing === 'string' &&
    Array.isArray(x.stakeholder_map) &&
    x.stakeholder_map.every(
      s =>
        isObject(s) &&
        typeof s.name === 'string' &&
        typeof s.role === 'string' &&
        (s.email === null || s.email === undefined || typeof s.email === 'string') &&
        CATEGORIES.includes(String(s.category)) &&
        typeof s.presence === 'string'
    ) &&
    isSignalList(x.positive_signals) &&
    isSignalList(x.friction_signals) &&
    isStringArray(x.outstanding_threads) &&
    Array.isArray(x.next_steps) &&
    x.next_steps.every(
      s =>
        isObject(s) &&
        typeof s.title === 'string' &&
        typeof s.detail === 'string' &&
        typeof s.when === 'string' &&
        PRIORITIES.includes(String(s.priority))
    ) &&
    isStringArray(x.risks) &&
    (x.could_have_been_done === undefined || isStringArray(x.could_have_been_done))
  );
}

export type DealOutcome = 'open' | 'won' | 'lost';

/**
 * Whether a stage means won, lost or still open. HubSpot marks closed stages
 * with isClosed and a probability of 1 or 0. The name of the stage only counts
 * when that is missing, because teams name their stages as they like.
 */
export function dealOutcome(stage: Pick<HubSpotPipelineStage, 'label' | 'metadata'> | null | undefined): DealOutcome {
  if (!stage) return 'open';
  const probability = Number(stage.metadata?.probability);
  const isClosed = String(stage.metadata?.isClosed ?? '').toLowerCase();
  if (isClosed === 'true' && Number.isFinite(probability)) return probability >= 0.5 ? 'won' : 'lost';
  if (isClosed === 'false') return 'open';
  if (/\b(closed\s*)?won\b/i.test(stage.label)) return 'won';
  if (/\b(closed\s*)?lost\b/i.test(stage.label)) return 'lost';
  return 'open';
}

function describeContact(c: HubSpotContact): string {
  const p = c.properties;
  const name = [p.firstname, p.lastname].filter(Boolean).join(' ') || p.email || `Contact ${c.id}`;
  return `- ${name}, ${p.jobtitle || '(no title)'}${p.email ? ` <${p.email}>` : ''}`;
}

function countEngagements(e: Record<EngagementType, EngagementRecord[]>): number {
  return e.emails.length + e.calls.length + e.meetings.length + e.notes.length + e.tasks.length;
}

const MAX_ITEMS = 40;

function buildUserMessage(bundle: DealReviewBundle, transcripts: FirefliesTranscript[]): string {
  const { deal, company, contacts, engagements, pipeline, stage } = bundle;
  const p = deal.properties;
  const outcome = dealOutcome(stage);
  const age = daysSince(p.createdate);
  const amount = p.amount ? `${p.deal_currency_code || getConfig().hubspot.account.currency || ''} ${p.amount}`.trim() : '(no amount)';

  const lines = [
    `TODAY: ${todayForPrompt()}`,
    '',
    `DEAL: ${p.dealname || '(unnamed deal)'}`,
    `PIPELINE / STAGE: ${pipeline?.label || '(unknown pipeline)'} · ${stage?.label || '(unknown stage)'}`,
    `STATUS: ${outcome.toUpperCase()}`,
    `AMOUNT: ${amount}`,
    `CREATED: ${p.createdate?.slice(0, 10) || 'unknown'}${age !== null ? ` (${daysAgo(age)})` : ''}`,
    `EXPECTED CLOSE DATE: ${p.closedate?.slice(0, 10) || 'not set'}`,
    `WIN PROBABILITY OF THIS STAGE: ${p.hs_deal_stage_probability || 'not given'}`,
  ];
  if (outcome === 'lost' && p.closed_lost_reason) lines.push(`LOST BECAUSE: ${p.closed_lost_reason}`);
  if (outcome === 'won' && p.closed_won_reason) lines.push(`WON BECAUSE: ${p.closed_won_reason}`);
  if (p.description) lines.push(`DESCRIPTION: ${trimText(p.description, 400)}`);

  lines.push('');
  if (company) {
    const c = company.properties;
    lines.push(
      `COMPANY: ${c.name || '(unnamed)'}, ${c.country || 'country unknown'}`,
      `DOMAIN: ${c.domain || c.website || '(none)'}`,
      `INDUSTRY: ${c.industry || '(none)'}`,
      `LIFECYCLE STAGE: ${c.lifecyclestage || '(none)'}`
    );
    if (c.description) lines.push(`ABOUT: ${trimText(c.description, 400)}`);
  } else {
    lines.push('COMPANY: (none linked to this deal)');
  }

  lines.push('', 'CONTACTS:', contacts.length === 0 ? '(none)' : contacts.map(describeContact).join('\n'), '');

  const timeline = buildTimeline(engagements);
  const shown = timeline.slice(0, MAX_ITEMS);
  const older = timeline.length - shown.length;
  lines.push(
    `LOGGED: ${engagements.emails.length} emails, ${engagements.calls.length} calls, ${engagements.meetings.length} meetings, ${engagements.notes.length} notes, ${engagements.tasks.length} tasks. Recordings: ${transcripts.length}.`,
    '',
    'HISTORY, NEWEST FIRST:',
    '',
    shown.length === 0 ? '(Nothing logged.)' : shown.map(i => formatTimelineItem(i, 1200)).join('\n\n---\n\n')
  );
  if (older > 0) lines.push('', `(${older} older items left out)`);
  const recordings = renderTranscripts(transcripts);
  if (recordings) lines.push('', recordings);

  const instruction: Record<DealOutcome, string> = {
    open: 'This deal is OPEN. Recommend moves that bring it forward and leave could_have_been_done out.',
    won: 'This deal is WON. Recommend the handover, expansion or a reference, return risks: [] and leave could_have_been_done out.',
    lost: 'This deal is LOST. Recommend one diagnostic question and one occasion to come back, return risks: [] and fill could_have_been_done with specific lessons.',
  };
  lines.push('', instruction[outcome]);
  return lines.join('\n');
}

export interface DealReviewMeta {
  dealName: string;
  companyName: string | null;
  stageLabel: string;
  pipelineLabel: string;
  outcome: DealOutcome;
  transcriptCount: number;
  engagementCount: number;
}

interface CacheEntry {
  review: DealReview;
  signature: string;
  usage: Usage;
}

/** Changes when the stage changes, something new is logged or a recording comes in. */
function reviewSignature(bundle: DealReviewBundle, transcripts: FirefliesTranscript[]): string {
  const latest = buildTimeline(bundle.engagements).reduce((max, t) => Math.max(max, t.ts), 0);
  return `${bundle.deal.properties.dealstage || 'none'}-${countEngagements(bundle.engagements)}-${transcripts.length}-${latest}`;
}

export async function generateDealReview(
  dealId: string,
  options: { refresh?: boolean; peekOnly?: boolean } = {}
): Promise<{ review: DealReview | null; meta: DealReviewMeta; cached: boolean; usage: Usage | null }> {
  const bundle = await getHubSpotClient().getDealReviewBundle(dealId);

  // Recordings of every contact on the deal, each counted once.
  const sets = await Promise.all(
    bundle.contacts.map(c => findTranscriptsForContactEmail(c.properties.email || ''))
  );
  const transcripts = [...new Map(sets.flat().map(t => [t.id, t])).values()];

  const meta: DealReviewMeta = {
    dealName: bundle.deal.properties.dealname || '(unnamed deal)',
    companyName: bundle.company?.properties.name || null,
    stageLabel: bundle.stage?.label || '(unknown stage)',
    pipelineLabel: bundle.pipeline?.label || '(unknown pipeline)',
    outcome: dealOutcome(bundle.stage),
    transcriptCount: transcripts.length,
    engagementCount: countEngagements(bundle.engagements),
  };
  const signature = reviewSignature(bundle, transcripts);

  if (!options.refresh) {
    const hit = await getCached<CacheEntry>('deal-review', dealId);
    if (hit && hit.signature === signature) return { review: hit.review, meta, cached: true, usage: hit.usage };
  }
  if (options.peekOnly) return { review: null, meta, cached: false, usage: null };

  const { data: review, usage } = await askClaudeJson(
    {
      feature: 'deal-review',
      subject: dealId,
      system: systemPrompt(getConfig().profile),
      user: buildUserMessage(bundle, transcripts),
      effort: 'high',
      maxTokens: 64_000,
    },
    validateReview
  );
  await setCached<CacheEntry>('deal-review', dealId, { review, signature, usage });
  return { review, meta, cached: false, usage };
}
