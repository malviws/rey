import { askClaudeJson } from './claude';
import { getConfig } from './config';
import { todayForPrompt } from './dates';
import { leadDisplayName } from './format';
import type { LeadDetail } from './hubspot';
import { isObject, isOptionalString } from './json';
import { sellerIntro, type SellerProfile } from './profile';

export interface PolishedNote {
  body: string;
}

export interface PolishedTask {
  subject: string;
  body: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  due_iso?: string;
}

function notePrompt(p: SellerProfile): string {
  return `You turn a salesperson's shorthand into a clean HubSpot note about one lead. The salesperson is ${sellerIntro(p)}.

You receive a few facts about the lead (name, company, pipeline stage) and the shorthand.

Output JSON exactly: { "body": string }

Rules for "body":
- 2-4 short sentences, factual and terse. No filler.
- First what was discussed or observed, then commitments and follow-ups.
- Take dates over as they were given ("by Friday", "May 14"). Do not invent dates.
- Add nothing that isn't in the shorthand. Do not mention other customers.
- Same language as the shorthand.
- Plain text. No markdown. No bullets unless the shorthand has bullets.
- No em-dashes (—). No sign-off or signature.

Output ONLY valid JSON. No markdown fences. No prose.`;
}

function taskPrompt(p: SellerProfile): string {
  return `You turn a salesperson's shorthand into a clear HubSpot task about one lead. The salesperson is ${sellerIntro(p)}.

You receive a few facts about the lead and the shorthand.

Output JSON exactly: { "subject": string, "body": string, "priority": "HIGH" | "MEDIUM" | "LOW", "due_iso": string? }

Rules:
- subject: one short line that starts with a verb, at most 12 words, for example "Send the price overview to Dana" or "Call Jonas about the trial".
- body: 1-3 sentences with the context needed to do the task. Take dates over as they were given. No filler, nothing that isn't in the shorthand.
- priority: from the urgency in the shorthand ("ASAP", "before Friday": HIGH; "whenever": LOW; otherwise MEDIUM).
- due_iso: ONLY if a date is given or clearly implied, as "yyyy-mm-dd", worked out from TODAY. Leave it out otherwise.
- Same language as the shorthand. No em-dashes (—).

Output ONLY valid JSON. No markdown fences.`;
}

function userMessage(detail: LeadDetail, shorthand: string): string {
  const p = detail.lead.properties;
  return [
    `TODAY: ${todayForPrompt()}`,
    `LEAD: ${leadDisplayName(p)}`,
    `COMPANY: ${p.hs_associated_company_name || p.hs_associated_company_domain || '(unknown company)'}`,
    `PIPELINE STAGE: ${detail.stageName}`,
    '',
    'SHORTHAND:',
    shorthand.slice(0, 4000),
  ].join('\n');
}

function validateNote(x: unknown): x is PolishedNote {
  return isObject(x) && typeof x.body === 'string';
}

function validateTask(x: unknown): x is PolishedTask {
  return (
    isObject(x) &&
    typeof x.subject === 'string' &&
    typeof x.body === 'string' &&
    ['HIGH', 'MEDIUM', 'LOW'].includes(String(x.priority)) &&
    isOptionalString(x.due_iso)
  );
}

export async function polishNote(detail: LeadDetail, shorthand: string): Promise<PolishedNote> {
  const { data } = await askClaudeJson(
    {
      feature: 'note',
      subject: shorthand,
      system: notePrompt(getConfig().profile),
      user: userMessage(detail, shorthand),
      effort: 'low',
    },
    validateNote
  );
  return data;
}

export async function polishTask(detail: LeadDetail, shorthand: string): Promise<PolishedTask> {
  const { data } = await askClaudeJson(
    {
      feature: 'task',
      subject: shorthand,
      system: taskPrompt(getConfig().profile),
      user: userMessage(detail, shorthand),
      effort: 'low',
    },
    validateTask
  );
  // A date the model wrote in another form is dropped rather than misread.
  const due = data.due_iso && /^\d{4}-\d{2}-\d{2}$/.test(data.due_iso) ? data.due_iso : undefined;
  return { subject: data.subject, body: data.body, priority: data.priority, due_iso: due };
}
