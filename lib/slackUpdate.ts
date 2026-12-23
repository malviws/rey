import { memoryMap } from './cache';
import { askClaudeJson, type Usage } from './claude';
import { getConfig } from './config';
import { buildTranscriptExcerpt, type TranscriptDetail } from './fireflies';
import { isObject } from './json';
import { formatNextStepOwner, generateMeetingRecap, type MeetingRecap } from './meetingRecap';
import { firstNameOf, sellerBlock, sellerIntro, type SellerProfile } from './profile';
import { MATERIAL_NOTE } from './promptContext';

/**
 * The short update for the team's Slack channel after a call.
 *
 * It is not the email to the customer. It goes to colleagues, so it can say what
 * matters among them: that the customer was sceptical, which competitor is in
 * play, whether there is a fit at all, and who has to be convinced next.
 */

export interface SlackUpdate {
  /** "Update - <Company>" */
  headline: string;
  /** Who was met, their situation, their reaction, what hurts. */
  body: string;
  /** What is being sent, who takes it where, the next step. */
  close: string;
}

/**
 * The example sets the shape, and it is uneven on purpose: it names people one
 * by one, says who thinks what, has exact numbers and ends with who does what
 * next. A polished version would teach the model to write a report.
 */
const EXAMPLE = `Update - Lindqvist Bakeries
Met with Petra, who runs production across their 4 bakeries, and Jonas from finance. They order ingredients by phone and a shared spreadsheet, about 260 suppliers, and nobody sees prices across sites. Petra wants this gone before the fifth bakery opens in spring, she reckons they overpay on flour by 6-8%. Jonas is fine with the idea but wants to see it work with their own invoices first, and their accounts system is 12 yrs old so the import is the real question. They looked at one other tool last year, too heavy for the bakery managers.
Sending the import checklist; Jonas pulls 3 months of invoices, then we do a trial with one bakery.`;

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You write the short Slack update that ${sellerIntro(p)} posts to the team channel after a customer call.

${sellerBlock(p)}

${MATERIAL_NOTE}

This is a message to COLLEAGUES at ${p.company}. It is not the follow-up email to the customer, and nobody outside ${p.company} reads it.

You receive the details of the call, a recap and the transcript.

Produce JSON with EXACTLY this shape:

{
  "headline": string,
  "body": string,
  "close": string
}

THE FORMAT. This example comes from a different business. Copy its shape and tone, never its content:

${EXAMPLE}

headline
- Exactly "Update - <Company>". The company as people say it, not the legal name ("Lindqvist Bakeries", not "Lindqvist Bakeries AB").

body: ONE paragraph. HARD LIMIT 110 words, and shorter is better. No bullet points, no line breaks, no headings.
Someone reads this in five seconds between meetings. If you are at 120 words, you have included something nobody will act on. Cut it.
Open with who was met and what they are responsible for: "Met with <names>, who <role or scope>".
Then only what a colleague would want to know:
- how they solve the problem today, by product name if it was said
- concrete numbers: size, sites, volumes, dates
- how each named person reacted, one by one ("Petra wants this gone before spring"; "Jonas is fine with it but wants to see their own data"). Different people in one meeting usually think different things, and which of them is on our side is the most useful fact in the message.
- the specific pain or objection, in their words where possible

close: one line. What is being sent, who takes it where on their side, and the next step. Semicolons are fine. This is the "so what happens now" line.

WRITE LIKE A COLLEAGUE TYPING IN SLACK, NOT LIKE A REPORT:
- Plain and unfussy. Contractions and common abbreviations are fine ("esp", "approx", "yrs").
- Every clause carries a fact. If you can't say something concrete, leave it out.
- No comments about the call itself. "Tone was engaged and exploratory" is words about the conversation, not information from it. If there is no commitment, the close shows it by naming no next step.
- Prefer the fact that changes what someone does: size, current tool, who is on our side, the blocker. Leave out background that doesn't bear on the deal.
- No corporate language: no "synergies", "circle back", "align", "leverage", "touch base", "key stakeholders", "action items", "deep dive".
- No bold, no lists, no emoji, no em-dashes (—). No greeting and no sign-off.
- English, whatever language the call was in.

CARRY BOTH SIDES. This is where such summaries fail.

Objections are easy to extract: they are said out loud, in full sentences, and they quote well. Interest usually shows in what people DO and has to be noticed. A summary built from the quotable parts reads like a dead lead even when the call went well: every clause is defensible, and the conclusion is wrong.

So before you write the body, look for these. They outrank anything the customer merely agreed to:
- a next step THEY proposed instead of accepting one
- their own time on offer (an evening, a slot, "give me two weeks")
- "this is on my list", "this worries me": a priority they already have
- a CONDITIONAL YES: "if X works, we do Y". Report it as a yes with its condition, never as a hedge.
- their test, volunteered. Being told what you have to prove is a gift, not an obstacle.
- a problem shared without being asked, or a frustration we share with them
- detailed questions, or a serious look at competitors

NAME THE GATE. Every open call has one thing holding it up: appetite, timing, data, budget, authority or a technical unknown. Say which one. "Not before the new site opens in June" is a TIMING gate. "Needs to check whether the export works" is a DATA gate. A reader who knows the gate knows what to do next; "wants to check a few things first" tells them nothing.

THE TONE FOLLOWS THEIRS. Before you finish, reread the body and ask: would a colleague who reads only this write the account off, or expect a deal? Then ask whether the customer's own last words support that. If the two disagree, the body is wrong.

IF THEY CONFIRMED OUR APPROACH, LEAD WITH IT.
A customer who says that our way of doing it works, or that they want exactly this, outranks every objection in the call, above all if they said it before we pitched. "We have to convince them the idea works" and "they believe in the idea, the question is whether it's us" need completely different follow-ups. So look for that sentence first. If it is there, it opens the body after the introductions.

GIVE SCEPTICISM ITS EXACT TARGET. Customers are precise about what they doubt, and summaries flatten it. Find out whether they doubt
- a part of the market or a use case (and believe in another),
- a method, or one particular claim,
- certain vendors they have tried, or
- us.
Write that target into the sentence. "Doubts the automatic forecasts, but says the planning part is exactly what they need" is the truth. "Sceptical of the product" is the same call without the target, and it means the opposite.
- Doubt about the CATEGORY is a bar to clear, and often a view we share.
- Doubt about US is an objection to overcome.
- Never present as the customer's doubt something ${me} raised or ruled out. Check for every objection who said it.
If they doubted one thing AND endorsed ours, both go in, the endorsement first.

BE HONEST. That is the only job of this message.
- If they were sceptical, say so, and about what. If a competitor or an existing tool was named, name it.
- If there is no clear next step, say so instead of inventing momentum. "No commitment, unclear whether there is a fit at their size" is useful. "Will follow up to explore next steps" is not.
- Don't invent pessimism either. Dropping a conditional yes, an offered next step or a stated priority is just as wrong, and worse, because it gets accounts written off.
- Only connect two facts with "so" or "therefore" if the customer did. If they said the team copes today AND that the new site will change that, report both and leave the conclusion out.
- Never invent numbers, names, products or promises. Everything must be in the recap or the transcript.

Output ONLY valid JSON. No markdown fences. No prose before or after.`;
}

function validateUpdate(x: unknown): x is SlackUpdate {
  return (
    isObject(x) &&
    typeof x.headline === 'string' &&
    typeof x.body === 'string' &&
    typeof x.close === 'string'
  );
}

function buildUserMessage(t: TranscriptDetail, recap: MeetingRecap, p: SellerProfile): string {
  const list = (items: string[]) => items.map(i => `- ${i}`).join('\n') || '(none)';
  // The whole call for any normal length. The sentence that decides how a call
  // should be read is often in the middle, and no prompt can make up for a
  // sentence the model never saw. Only extremely long calls are shortened.
  const transcript = buildTranscriptExcerpt(t.sentences ?? [], {
    headSentences: 1200,
    tailSentences: 400,
    charCap: 140_000,
  });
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
    'TRANSCRIPT',
    transcript,
  ].join('\n');
}

/**
 * A model asked for brevity still writes long, and length is easy to measure,
 * so it is checked. Much lower than this, and the message starts to drop one of
 * the two sides of the call.
 */
const MAX_BODY_WORDS = 115;

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** The exact text that goes into Slack. */
export function renderSlackUpdate(u: SlackUpdate): string {
  return `${u.headline}\n${u.body}\n${u.close}`;
}

export async function generateSlackUpdate(
  transcriptId: string,
  options: { refresh?: boolean } = {}
): Promise<{ update: SlackUpdate; text: string; cached: boolean; usage: Usage | null }> {
  const cache = memoryMap<SlackUpdate>('slack-update');
  const hit = cache.get(transcriptId);
  if (hit && !options.refresh) {
    return { update: hit, text: renderSlackUpdate(hit), cached: true, usage: null };
  }

  const { recap, transcript } = await generateMeetingRecap(transcriptId);
  const { profile } = getConfig();
  const request = {
    feature: 'slack-update' as const,
    subject: transcriptId,
    system: systemPrompt(profile),
    user: buildUserMessage(transcript, recap, profile),
  };
  const first = await askClaudeJson(request, validateUpdate);
  let update = first.data;
  const usage = { ...first.usage };

  // One more pass if it is too long. Only one: after that, whoever posts it
  // shortens it faster by hand, and a long message is a small fault.
  const words = wordCount(update.body);
  if (words > MAX_BODY_WORDS) {
    try {
      const second = await askClaudeJson(
        {
          ...request,
          user: [
            request.user,
            '',
            'YOUR FIRST DRAFT',
            JSON.stringify(update),
            '',
            `The body of this draft has ${words} words. The limit is ${MAX_BODY_WORDS}, and the example has about 95.`,
            "Shorten it. Keep who was met and their scope, the current tool, the numbers, each named person's reaction and the blocker. Drop what a colleague would not act on: background, old history, and any sentence about the mood of the call instead of a fact from it.",
            'Add nothing new. Same JSON shape.',
          ].join('\n'),
        },
        validateUpdate
      );
      usage.input_tokens += second.usage.input_tokens;
      usage.output_tokens += second.usage.output_tokens;
      if (wordCount(second.data.body) < words) update = second.data;
    } catch {
      // A long draft that is right beats no draft.
    }
  }

  cache.set(transcriptId, update);
  return { update, text: renderSlackUpdate(update), cached: false, usage };
}
