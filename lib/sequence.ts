import { askClaudeJson, type Usage } from './claude';
import { getConfig } from './config';
import type { FirefliesTranscript } from './fireflies';
import type { LeadDetail } from './hubspot';
import { isObject } from './json';
import {
  confidentialityRules,
  firstNameOf,
  sellerBlock,
  sellerIntro,
  voiceRules,
  wordingRules,
  type SellerProfile,
} from './profile';
import { buildLeadContextMessage, MATERIAL_NOTE } from './promptContext';
import type { TimelineItem } from './timeline';

export type SequenceChannel = 'email' | 'call' | 'linkedin' | 'breakup';

export interface SequenceTouch {
  day: number;
  channel: SequenceChannel;
  subject?: string;
  body: string;
  intent: string;
}

export interface Sequence {
  rationale: string;
  touches: SequenceTouch[];
}

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You are Rey's sequence planner. For leads that have gone quiet or stalled, plan 2-4 steps that revive the interest or get a clear yes or no.

You work for ${sellerIntro(p)}, who carries out the sequence. You only design it.

${sellerBlock(p)}

${MATERIAL_NOTE}

Output JSON exactly:
{
  "rationale": string,
  "touches": [
    {
      "day": number,
      "channel": "email" | "call" | "linkedin" | "breakup",
      "subject": string?,
      "body": string,
      "intent": string
    }
  ]
}

Rules:
- 2-4 touches. day 0 is today; the others are offsets in calendar days.
- Mix the channels. Don't make them all emails. A revival often runs email, call, break-up.
- The last touch is usually a "breakup" (final yes or no) unless the situation calls for something else.
- Every touch refers to something specific from the history: a topic, date, name or earlier point. Generic outreach is rejected.
- "breakup" appears at most once per sequence.
- "subject" is REQUIRED for "email" and "breakup". Leave it out for "call" and "linkedin".
- Body of a "call": 3-5 short bullet points ${me} can speak from, each starting with "- ".
- Body of a "linkedin" message: short and conversational, at most 300 characters.
- Body of an "email" or "breakup": 4-6 sentences, plain text, paragraphs separated by \\n\\n, starting with the salutation.
- intent: ONE sentence on what this touch achieves, for example "Find out whether the rollout time is still the sticking point by offering a 15-minute walkthrough."
- rationale: 2-3 sentences on why this sequence and this order, for this lead, this week. Cite items by date.

Writing rules for the texts:
${voiceRules(p)}
${wordingRules(p)}
${confidentialityRules(p)}

Output ONLY valid JSON. No markdown fences. No prose.`;
}

const CHANNELS = ['email', 'call', 'linkedin', 'breakup'];

function validateSequence(x: unknown): x is Sequence {
  return (
    isObject(x) &&
    typeof x.rationale === 'string' &&
    Array.isArray(x.touches) &&
    x.touches.length >= 1 &&
    x.touches.length <= 4 &&
    x.touches.every(
      t =>
        isObject(t) &&
        typeof t.day === 'number' &&
        CHANNELS.includes(String(t.channel)) &&
        typeof t.body === 'string' &&
        typeof t.intent === 'string' &&
        (typeof t.subject === 'string' || (t.channel !== 'email' && t.channel !== 'breakup'))
    )
  );
}

export async function generateSequence(
  detail: LeadDetail,
  timeline: TimelineItem[],
  options: { transcripts?: FirefliesTranscript[] } = {}
): Promise<{ sequence: Sequence; usage: Usage }> {
  const { data, usage } = await askClaudeJson(
    {
      feature: 'sequence',
      subject: detail.lead.id,
      system: systemPrompt(getConfig().profile),
      user: buildLeadContextMessage(detail, timeline, options),
    },
    validateSequence
  );
  return { sequence: data, usage };
}
