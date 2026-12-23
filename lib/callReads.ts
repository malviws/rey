import { isObject } from './json';

/** What the company list and the people list on the call list page have in common. */

export type ReasonType = 'grounded' | 'speculation';
export type Priority = 'high' | 'medium' | 'low';

export const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/** Claude's verdict on one company or person. */
export interface CallRead {
  contact_now: boolean;
  priority: Priority;
  reason_type: ReasonType;
  reason: string;
  opener: string;
}

export const CALL_READ_SHAPE = `{
  "contact_now": boolean,
  "priority": "high" | "medium" | "low",
  "reason_type": "grounded" | "speculation",
  "reason": string,        // ONE sentence: why now
  "opener": string         // ONE sentence to open the call with
}`;

export function validateCallRead(x: unknown): x is CallRead {
  return (
    isObject(x) &&
    typeof x.contact_now === 'boolean' &&
    ['high', 'medium', 'low'].includes(String(x.priority)) &&
    (x.reason_type === 'grounded' || x.reason_type === 'speculation') &&
    typeof x.reason === 'string' &&
    typeof x.opener === 'string'
  );
}

/** Rules both prompts share. A wrong "you missed it" costs more than a missing date. */
export const CALL_READ_RULES = `- "grounded": the reason cites a SPECIFIC thing in the history: a promise ("asked to talk again after the summer"), an open question, a demo that never got booked, a thread that was dropped, a date that has now come. Paraphrase the actual event.
- "speculation": the history is thin or has no clear hook, so you propose a plausible angle. Set reason_type to "speculation" and phrase it as a suggestion, never as fact. Do NOT invent meetings, agreements or quotes.
- opener: something a person would really say on the phone, in one breath. It names the reason, not the product.

Dates:
- The message states TODAY's date. The dates in the history are written as yyyy-mm-dd. Quote them exactly.
- Compare every date with TODAY. A date on or AFTER today lies AHEAD: never say it "has passed", is "overdue" or "was missed". If a meeting is coming up, the reason is preparing for it.
- Call something past, overdue or stale only if its date is strictly BEFORE today. If you aren't sure, state the date and leave the judgement out.

- No em-dashes (—). Write in English.
- Output ONLY the JSON object.`;
