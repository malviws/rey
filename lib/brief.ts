import { getCached, setCached } from './cache';
import { askClaudeJson, type Usage } from './claude';
import { getConfig } from './config';
import { localDateTime, todayForPrompt } from './dates';
import type { FirefliesTranscript } from './fireflies';
import type { EngagementRecord, EngagementType, HubSpotContact } from './hubspot';
import { isObject, isStringArray } from './json';
import { firstNameOf, sellerBlock, sellerIntro, type SellerProfile } from './profile';
import { MATERIAL_NOTE, renderTimeline, renderTranscripts, trimText } from './promptContext';
import { buildTimeline, stripHtml } from './timeline';

export interface Brief {
  talking_points: string[];
  latest_concerns: string[];
  agenda_suggestion: string;
}

export interface BriefInput {
  meeting: EngagementRecord;
  contact: HubSpotContact;
  engagements: Record<EngagementType, EngagementRecord[]>;
}

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You write the briefing before a meeting for ${sellerIntro(p)}.

${sellerBlock(p)}

You receive the meeting details (title, description, time) and the contact's recent history with ${me}. ${MATERIAL_NOTE}

Output JSON EXACTLY in this shape:
{
  "talking_points": [string, ...],   // 3-5 items
  "latest_concerns": [string, ...],  // 0-3 items
  "agenda_suggestion": string
}

Rules:
- talking_points: 3-5 specific things ${me} should be ready to talk about. Each refers to something concrete in the history: a topic, date, question, objection, demo or commitment. No general advice such as "build rapport".
- latest_concerns: up to 3 things the contact raised, asked or hesitated about recently. Empty array if there are none in the material.
- agenda_suggestion: a short order of topics as one comma-separated string, for example "Quick intro, their March 14 question about the rollout time, walkthrough of the reporting, questions, next steps". Specific to this meeting and contact.

Tone: factual and terse. No em-dashes (—); use commas or hyphens. Write in English.

Output ONLY valid JSON. No markdown fences. No prose.`;
}

function buildUserMessage(input: BriefInput, transcripts: FirefliesTranscript[]): string {
  const m = input.meeting.properties;
  const c = input.contact.properties;
  const start = m.hs_meeting_start_time ? new Date(m.hs_meeting_start_time) : null;
  const name = [c.firstname, c.lastname].filter(Boolean).join(' ') || c.email || 'Unknown contact';
  const description = stripHtml(m.hs_meeting_body);

  return [
    `TODAY: ${todayForPrompt()}`,
    `MEETING: ${m.hs_meeting_title || '(untitled)'}`,
    `WHEN: ${start && Number.isFinite(start.getTime()) ? localDateTime(start) : '(unknown time)'}`,
    `WITH: ${name}, ${c.jobtitle || '(no title)'} at ${c.company || '(unknown company)'}`,
    '',
    `MEETING DESCRIPTION: ${description ? trimText(description, 1500) : '(no description)'}`,
    '',
    'HISTORY WITH THIS CONTACT, NEWEST FIRST:',
    '',
    renderTimeline(buildTimeline(input.engagements), { maxItems: 15, bodyLimit: 1000 }),
    '',
    renderTranscripts(transcripts),
  ]
    .join('\n')
    .trim();
}

function validateBrief(x: unknown): x is Brief {
  return (
    isObject(x) &&
    isStringArray(x.talking_points) &&
    isStringArray(x.latest_concerns) &&
    typeof x.agenda_suggestion === 'string'
  );
}

interface CacheEntry {
  brief: Brief;
  signature: string;
  usage: Usage;
}

/** Changes when something new is logged for the contact or a recording comes in. */
function briefSignature(input: BriefInput, transcripts: FirefliesTranscript[]): string {
  const timeline = buildTimeline(input.engagements);
  const latest = timeline.reduce((max, t) => Math.max(max, t.ts), 0);
  return `${latest}-${timeline.length}-${transcripts.length}`;
}

export async function generateBrief(
  input: BriefInput,
  options: { transcripts?: FirefliesTranscript[]; refresh?: boolean } = {}
): Promise<{ brief: Brief; cached: boolean; usage: Usage }> {
  const transcripts = options.transcripts ?? [];
  const signature = briefSignature(input, transcripts);
  const key = input.meeting.id;

  if (!options.refresh) {
    const hit = await getCached<CacheEntry>('brief', key);
    if (hit && hit.signature === signature) return { brief: hit.brief, cached: true, usage: hit.usage };
  }

  const { data: brief, usage } = await askClaudeJson(
    {
      feature: 'brief',
      subject: key,
      system: systemPrompt(getConfig().profile),
      user: buildUserMessage(input, transcripts),
    },
    validateBrief
  );
  await setCached<CacheEntry>('brief', key, { brief, signature, usage });
  return { brief, cached: false, usage };
}
