import { getCached, setCached } from './cache';
import { askClaudeJson, type Usage } from './claude';
import { getConfig } from './config';
import { daysAgo, daysSince, localDateKey, todayForPrompt } from './dates';
import type { UpcomingMeeting } from './dayPlan';
import { leadDisplayName, leadStageName } from './format';
import { stuckInStage, warmestFirst, type CategorisedLeads } from './insights';
import { isObject, isOptionalString } from './json';
import { firstNameOf, sellerIntro, type SellerProfile } from './profile';
import type { ScoredLead } from './score';

export interface PlaybookPick {
  type: 'meeting' | 'reply' | 'call' | 'sequence' | 'unfreeze' | 'breakup' | 'other';
  action: string;
  reason: string;
  estimateMin: number;
  href: string;
  leadId?: string;
  meetingId?: string;
  leadName?: string;
  company?: string;
}

export interface Playbook {
  brief: string;
  picks: PlaybookPick[];
}

export interface PlaybookContext {
  meetings: Array<Pick<UpcomingMeeting, 'id' | 'title' | 'startTime'>>;
  categorised: CategorisedLeads;
  stages: Record<string, string>;
}

interface CacheEntry {
  playbook: Playbook;
  usage: Usage;
}

const cacheKey = (ownerId: number) => `${ownerId}-${localDateKey()}`;

/** Today's briefing, if there is one already. */
export function getCachedPlaybook(ownerId: number): Promise<CacheEntry | null> {
  return getCached<CacheEntry>('playbook', cacheKey(ownerId));
}

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You give the morning briefing to ${sellerIntro(p)}. ${me} looks after many leads at once, and the question is always the same: "What should I do today?"

You receive a snapshot of the action queues: meetings, replies owed, top call candidates (warmest first), leads going cold and leads stuck in a stage. Every item carries a leadId or meetingId, so your picks can link to it.

Output JSON exactly:
{
  "brief": string,
  "picks": [PlaybookPick, ...]
}

PlaybookPick:
{
  "type": "meeting" | "reply" | "call" | "sequence" | "unfreeze" | "breakup" | "other",
  "action": string,        // one short imperative that names the lead or meeting
  "reason": string,        // briefly why: the signal that put it on the list
  "estimateMin": number,
  "leadId": string?,
  "meetingId": string?,
  "leadName": string?,
  "company": string?
}

Rules for "brief" (2-4 sentences):
- Specific. Name 2-3 actual leads or meetings, not "many leads".
- Acknowledge the volume, but don't list every queue. Get to what matters today.
- End with one explicit recommendation, "I'd start with ...".
- Tone: a chief of staff at the start of the day. Direct, calm, with an opinion. No filler and no greeting.

Rules for "picks" (6-10 items, fewer if the queues are short):
- The moves with the most effect to do FIRST today. Quality over quantity.
- MIXED: not all replies, not all calls. Cover meetings, replies, top calls and at least one longer move (a revival sequence, a break-up or getting a stuck lead moving), as far as the queues have them.
- "meeting": "Read the brief for <title> at 14:00". Set meetingId.
- "reply": "Reply to <Name> at <Company>", with how long they have been waiting as the reason.
- "call": "Call <Name> at <Company>". The reason names the signal ("opened your email yesterday", "clicked a link 3 days ago").
- "sequence": when a lead needs several touches to come back, for example "Plan a revival sequence for <Name> at <Company>".
- "unfreeze": hot or warm leads stuck in a stage, "Get <Name> moving, stuck for <X> days in <Stage>".
- "breakup": cold leads worth a final yes or no.
- estimateMin: 1-2 to read a brief, 3-5 for a reply or call, 5-10 for a sequence or break-up, 10-15 to get a stuck lead moving.
- Pick the single best lead per signal. Don't recommend three calls when one stands out.
- Use only names, IDs and facts from the snapshot. A meeting or activity is "today" only if its date is TODAY; name the actual day otherwise.
- No em-dashes (—). Write in English.

Output ONLY valid JSON. No markdown fences. No prose.`;
}

function describe(s: ScoredLead, stages: Record<string, string>) {
  const p = s.lead.properties;
  return {
    head: `[leadId: ${s.lead.id}] ${leadDisplayName(p)}, ${p.hs_associated_company_name || p.hs_associated_company_domain || 'unknown company'}`,
    type: p.hs_last_engagement_type || 'NONE',
    days: daysSince(s.lastActivityIso),
    stage: leadStageName(p, stages),
  };
}

function buildUserMessage(input: PlaybookContext): string {
  const c = input.categorised;
  const lines: string[] = [`TODAY: ${todayForPrompt()}`, '', 'QUEUES', ''];

  const block = (title: string, items: ScoredLead[], max: number, line: (s: ScoredLead) => string) => {
    if (items.length === 0) return;
    lines.push(`${title} (${items.length}):`);
    for (const s of items.slice(0, max)) lines.push(`  - ${line(s)}`);
    lines.push('');
  };

  if (input.meetings.length > 0) {
    lines.push(`Meetings (${input.meetings.length}):`);
    for (const m of input.meetings) {
      const start = new Date(m.startTime);
      const day = start.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
      const time = start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      lines.push(`  - [meetingId: ${m.id}] ${day} ${time}: ${m.title}`);
    }
    lines.push('');
  }
  block('Replies owed', c.awaitsReply, 10, s => {
    const x = describe(s, input.stages);
    return `${x.head}: wrote ${daysAgo(x.days)}`;
  });
  block('Top call candidates, warmest first', warmestFirst(c.callList), 12, s => {
    const x = describe(s, input.stages);
    const signal =
      x.type === 'EMAIL_CLICK'
        ? 'clicked a link'
        : x.type === 'EMAIL_OPEN'
          ? 'opened an email'
          : x.type === 'OUTGOING_EMAIL'
            ? 'was sent an email, no open'
            : x.type.toLowerCase().replace(/_/g, ' ');
    return `${x.head}: ${signal} ${daysAgo(x.days)}, stage ${x.stage}`;
  });
  block('Going cold', c.goingCold, 8, s => {
    const x = describe(s, input.stages);
    return `${x.head}: silent for ${x.days ?? '?'} days, stage ${x.stage}`;
  });
  block('Stuck in a stage, hot or warm', c.stuckInStage, 8, s => {
    const x = describe(s, input.stages);
    return `${x.head}: ${stuckInStage(s.lead).daysInStage} days in ${x.stage}`;
  });
  return lines.join('\n').trim();
}

const PICK_TYPES = ['meeting', 'reply', 'call', 'sequence', 'unfreeze', 'breakup', 'other'];

type RawPlaybook = { brief: string; picks: Array<Omit<PlaybookPick, 'href'>> };

function validatePlaybook(x: unknown): x is RawPlaybook {
  return (
    isObject(x) &&
    typeof x.brief === 'string' &&
    Array.isArray(x.picks) &&
    x.picks.every(
      p =>
        isObject(p) &&
        PICK_TYPES.includes(String(p.type)) &&
        typeof p.action === 'string' &&
        typeof p.reason === 'string' &&
        typeof p.estimateMin === 'number' &&
        isOptionalString(p.leadId) &&
        isOptionalString(p.meetingId) &&
        isOptionalString(p.leadName) &&
        isOptionalString(p.company)
    )
  );
}

/** Links are built here from the known IDs, never taken from the answer. */
function withLinks(raw: RawPlaybook, context: PlaybookContext): Playbook {
  const c = context.categorised;
  const leadIds = new Set(
    [...c.awaitsReply, ...c.callList, ...c.goingCold, ...c.stuckInStage].map(s => s.lead.id)
  );
  const meetingIds = new Set(context.meetings.map(m => m.id));
  return {
    brief: raw.brief,
    picks: raw.picks.map(p => {
      const href =
        p.meetingId && meetingIds.has(p.meetingId)
          ? `/meetings/${p.meetingId}`
          : p.leadId && leadIds.has(p.leadId)
            ? `/leads/${p.leadId}`
            : '/';
      return { ...p, href };
    }),
  };
}

export async function generatePlaybook(ownerId: number, context: PlaybookContext): Promise<CacheEntry> {
  const { data, usage } = await askClaudeJson(
    {
      feature: 'playbook',
      system: systemPrompt(getConfig().profile),
      user: buildUserMessage(context),
    },
    validatePlaybook
  );
  const entry = { playbook: withLinks(data, context), usage };
  await setCached('playbook', cacheKey(ownerId), entry);
  return entry;
}
