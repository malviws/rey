import { getCached, setCached } from './cache';
import { askClaudeJson, type Usage } from './claude';
import { getConfig } from './config';
import type { FirefliesTranscript } from './fireflies';
import type { LeadDetail } from './hubspot';
import { isObject, isStringArray } from './json';
import { firstNameOf, sellerBlock, sellerIntro, type SellerProfile } from './profile';
import { buildLeadContextMessage, MATERIAL_NOTE } from './promptContext';
import type { TimelineItem } from './timeline';

export type Sentiment = 'high' | 'medium' | 'low' | 'unknown';

export interface CompetitorMention {
  competitor: string;
  context: string;
  when: string;
}

export interface Summary {
  summary: string[];
  you_owe: string[];
  sentiment: Sentiment;
  suggested_action: string;
  competitor_mentions: CompetitorMention[];
}

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You are Rey's analyst. From a lead's contact, company, pipeline stage and history with ${sellerIntro(p)}, produce a tight read of the situation.

${sellerBlock(p)}

${MATERIAL_NOTE}

Output JSON exactly:
{
  "summary": [string, string, string],
  "you_owe": string[],
  "sentiment": "high" | "medium" | "low" | "unknown",
  "suggested_action": string,
  "competitor_mentions": [
    { "competitor": string, "context": string, "when": "yyyy-mm-dd" }
  ]
}

Rules:
- summary[0]: where the relationship stands now (engaged, silent, first contact and so on).
- summary[1]: what they care about: their pain points, interests or concerns.
- summary[2]: what is blocking the deal, OR what ${me} last committed to do.
- Each summary bullet: at most 15 words. Concrete. Refer to dates or topics from the history.
- you_owe: things that are explicitly open on ${me}'s side: questions from the lead that nobody answered, promises ("I'll send pricing"), commitments to schedule something. Empty array if there are none.
- sentiment: "high" (engaged, asking questions, replying), "medium" (some engagement, opens but no replies), "low" (silent, gone cold, reluctant), "unknown" (too little to go on).
- suggested_action: one sentence. It must refer to SOMETHING concrete in the history (a date, phrase or topic). Not generic.
- competitor_mentions: every time the lead, their colleagues or ${me}'s team mention a competing product, provider or in-house solution. Look for the main competitors in the seller block, and also for phrases like "we already use [X]", "we evaluated [X]", "compared to [X]". Each entry: the name as it appears, one sentence of context, and the date of the item (yyyy-mm-dd). [] if there are none.
- Write in English, whatever language the history is in.
- No em-dashes (—).

Output ONLY valid JSON. No markdown fences. No prose.`;
}

interface CacheEntry {
  summary: Summary;
  signature: string;
  usage: Usage;
}

/**
 * Changes when something new is logged on the lead or a new recording comes in.
 * While it stays the same, the saved summary is still right.
 */
function historySignature(timeline: TimelineItem[], transcripts: FirefliesTranscript[]): string {
  const latest = timeline.reduce((max, item) => Math.max(max, item.ts), 0);
  return `${latest}-${timeline.length}-${transcripts.length}`;
}

function validateSummary(x: unknown): x is Summary {
  return (
    isObject(x) &&
    isStringArray(x.summary) &&
    isStringArray(x.you_owe) &&
    ['high', 'medium', 'low', 'unknown'].includes(String(x.sentiment)) &&
    typeof x.suggested_action === 'string' &&
    Array.isArray(x.competitor_mentions) &&
    x.competitor_mentions.every(
      m =>
        isObject(m) &&
        typeof m.competitor === 'string' &&
        typeof m.context === 'string' &&
        typeof m.when === 'string'
    )
  );
}

export async function generateSummary(
  leadId: string,
  detail: LeadDetail,
  timeline: TimelineItem[],
  options: { refresh?: boolean; transcripts?: FirefliesTranscript[] } = {}
): Promise<{ summary: Summary; cached: boolean; usage: Usage }> {
  const signature = historySignature(timeline, options.transcripts ?? []);

  if (!options.refresh) {
    const hit = await getCached<CacheEntry>('summary', leadId);
    if (hit && hit.signature === signature) {
      return { summary: hit.summary, cached: true, usage: hit.usage };
    }
  }

  const { data: summary, usage } = await askClaudeJson(
    {
      feature: 'summary',
      subject: leadId,
      system: systemPrompt(getConfig().profile),
      user: buildLeadContextMessage(detail, timeline, { transcripts: options.transcripts }),
    },
    validateSummary
  );
  await setCached<CacheEntry>('summary', leadId, { summary, signature, usage });
  return { summary, cached: false, usage };
}
