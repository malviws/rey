import { getCached, setCached } from './cache';
import { askClaudeJson, type Usage } from './claude';
import { getConfig } from './config';
import { buildTranscriptExcerpt, type TranscriptDetail } from './fireflies';
import { isObject } from './json';
import { formatNextStepOwner, generateMeetingRecap, type MeetingRecap } from './meetingRecap';
import {
  confidentialityRules,
  firstNameOf,
  sellerBlock,
  sellerIntro,
  voiceRules,
  wordingRules,
  type SellerProfile,
} from './profile';
import { MATERIAL_NOTE } from './promptContext';

export interface TakeawayEmail {
  subject: string;
  body: string;
}

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You are Rey. You draft the short email that ${sellerIntro(p)} sends to the customer after a meeting.

${sellerBlock(p)}

You receive details of the call, a recap (decisions, open questions, next steps) and an excerpt of the transcript. ${MATERIAL_NOTE}

Produce JSON with EXACTLY this shape:

{
  "subject": string,
  "body": string
}

Rules for the body:
- Salutation "Hi <Firstname>," to the main person on the customer's side, or the usual equivalent in the language of the email.
- Blank line.
- 1-2 short paragraphs (2-4 sentences each), separated by a blank line: what was discussed and what was decided. Refer to at least one concrete thing the customer said or asked.
- Blank line.
- Last paragraph: the call to action, on its own. Propose the strongest next step from the recap, with something specific: a date, a question, a 15-minute slot.
- Use \\n line breaks. Plain text only.

Tone:
- Peer to peer, confident, not needy.
- The email is useful to THEM (what we agreed, what comes next). It is not a thank-you note and not about ${me}'s pipeline.
- Only promise what was promised in the call.

Language: the language the meeting was held in. If that isn't clear, ${p.language}.
Voice: ${p.tone}

Wording:
${wordingRules(p, ['thanks for your time'])}
- Subject: short, specific, sentence case, about the actual topic of the meeting. Not "Following up" or "Touching base".

Confidentiality (never break these):
${confidentialityRules(p)}

Output ONLY valid JSON. No markdown fences. No prose before or after.`;
}

function validateTakeaway(x: unknown): x is TakeawayEmail {
  return isObject(x) && typeof x.subject === 'string' && typeof x.body === 'string';
}

function buildUserMessage(t: TranscriptDetail, recap: MeetingRecap, p: SellerProfile): string {
  const list = (items: string[]) => items.map(i => `- ${i}`).join('\n') || '(none)';
  return [
    `Meeting: ${t.title}`,
    `Date: ${t.dateString}`,
    `Duration: ${t.duration ?? 'unknown'} min`,
    `Participants: ${(t.participants || []).join(', ')}`,
    '',
    'RECAP',
    `Headline: ${recap.headline}`,
    `Summary: ${recap.summary}`,
    `Decisions:\n${list(recap.decisions)}`,
    `Open questions:\n${list(recap.open_questions)}`,
    `Next steps:\n${list(
      recap.next_steps.map(s => `[${formatNextStepOwner(s, p)}] ${s.what}${s.due ? ` (${s.due})` : ''}`)
    )}`,
    '',
    'TRANSCRIPT EXCERPT, beginning and end of the call. Use it to match the tone and to base the call to action on what was actually agreed:',
    buildTranscriptExcerpt(t.sentences ?? [], { headSentences: 120, tailSentences: 80, charCap: 20_000 }),
  ].join('\n');
}

export async function generateTakeawayEmail(
  transcriptId: string,
  options: { refresh?: boolean } = {}
): Promise<{ takeaway: TakeawayEmail; cached: boolean; usage: Usage }> {
  if (!options.refresh) {
    const hit = await getCached<{ takeaway: TakeawayEmail; usage: Usage }>('takeaway', transcriptId);
    if (hit) return { takeaway: hit.takeaway, cached: true, usage: hit.usage };
  }

  const { recap, transcript } = await generateMeetingRecap(transcriptId);
  const { profile } = getConfig();
  const { data: takeaway, usage } = await askClaudeJson(
    {
      feature: 'takeaway',
      subject: transcriptId,
      system: systemPrompt(profile),
      user: buildUserMessage(transcript, recap, profile),
    },
    validateTakeaway
  );
  await setCached('takeaway', transcriptId, { takeaway, usage });
  return { takeaway, cached: false, usage };
}
