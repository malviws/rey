import { getCached, setCached } from './cache';
import { askClaudeJson, type Usage } from './claude';
import { getConfig, type AppConfig } from './config';
import {
  buildTranscriptExcerpt,
  getTranscript,
  isTranscriptReady,
  type TranscriptDetail,
} from './fireflies';
import { isObject, isOptionalString, isStringArray } from './json';
import { firstNameOf, sellerBlock, sellerIntro, type SellerProfile } from './profile';
import { MATERIAL_NOTE } from './promptContext';

export type NextStepOwner = 'me' | 'team' | 'lead' | 'shared';

export interface RecapNextStep {
  /** Whose action it is. "me" is the user, "team" a colleague of theirs. */
  who: NextStepOwner;
  /** First name of the person who owns it, when it is one person. */
  name?: string;
  what: string;
  due?: string;
}

export interface MeetingRecap {
  headline: string;
  summary: string;
  decisions: string[];
  open_questions: string[];
  next_steps: RecapNextStep[];
}

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You write the recap after a sales meeting for ${sellerIntro(p)}.

${sellerBlock(p)}

You read the raw transcript and produce the short recap an experienced account executive would write: what mattered, what was agreed, what is open. ${MATERIAL_NOTE}

The transcript can be in any language. Write the recap in English.

Output JSON exactly:
{
  "headline": string,
  "summary": string,
  "decisions": [string],
  "open_questions": [string],
  "next_steps": [
    { "who": "me" | "team" | "lead" | "shared", "name": string?, "what": string, "due": string? }
  ]
}

Rules:
- headline: one factual line, at most 12 words, on what the meeting was actually about. Not a generic title.
- summary: 3-5 sentences. Tight and factual. What was discussed, what was learned, how the customer reacted.
- decisions: what was explicitly decided or agreed. Empty array if nothing was.
- open_questions: what was raised and not resolved.
- next_steps: each has "who" (whose action it is) and "what" (the action). "who" is always one of these four values, never a person's name:
  - "me": ${me}.
  - "team": a colleague of ${me} at ${p.company}. Put their first name in "name".
  - "lead": someone on the customer's side. If one person owns it, put their first name in "name".
  - "shared": genuinely joint, for example scheduling the next call.
  Add "due" only if a date or time frame was mentioned.
- No em-dashes (—). Use commas or hyphens.

Output ONLY valid JSON. No markdown fences. No prose.`;
}

/** A recap as the model returned it, before the owners are sorted. */
type RawRecap = Omit<MeetingRecap, 'next_steps'> & {
  next_steps: Array<{ who: string; name?: string | null; what: string; due?: string | null }>;
};

/**
 * Accepts any text as `who`. normaliseNextSteps sorts it out afterwards, so one
 * unexpected label doesn't cost the whole recap.
 */
function validateRecap(x: unknown): x is RawRecap {
  return (
    isObject(x) &&
    typeof x.headline === 'string' &&
    typeof x.summary === 'string' &&
    isStringArray(x.decisions) &&
    isStringArray(x.open_questions) &&
    Array.isArray(x.next_steps) &&
    x.next_steps.every(
      n =>
        isObject(n) &&
        typeof n.who === 'string' &&
        n.who.trim() !== '' &&
        typeof n.what === 'string' &&
        isOptionalString(n.name) &&
        isOptionalString(n.due)
    )
  );
}

const OWNER_ALIASES: Record<string, NextStepOwner> = {
  me: 'me',
  seller: 'me',
  team: 'team',
  us: 'team',
  colleague: 'team',
  lead: 'lead',
  customer: 'lead',
  client: 'lead',
  prospect: 'lead',
  them: 'lead',
  shared: 'shared',
  both: 'shared',
  joint: 'shared',
};

/** With an address at one of these, the domain says nothing about the employer. */
const PUBLIC_MAIL = /@(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|gmx|web|proton|protonmail)\./;

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Put every owner into one of the four groups. A known label passes through.
 * Anything else is taken as a person's name: it is kept as `name`, and the
 * participants' email addresses decide the side. Someone counts as a colleague
 * only if an address at the user's own company fits the name, either in full or
 * as an initial ("d.meyer@") that nobody on the other side shares.
 */
export function normaliseNextSteps(
  steps: RawRecap['next_steps'],
  participants: string[],
  self: { name: string; company: string; email: string }
): RecapNextStep[] {
  const myEmail = self.email.toLowerCase();
  const myDomain = PUBLIC_MAIL.test(myEmail) ? '' : myEmail.split('@')[1] || '';
  const emails = participants.map(p => p.trim().toLowerCase()).filter(p => p && p !== myEmail);
  const localPart = (e: string) => e.split('@')[0];
  const isColleagueAddress = (e: string) => myDomain !== '' && e.endsWith(`@${myDomain}`);
  const colleagues = emails.filter(isColleagueAddress).map(localPart);
  const others = emails.filter(e => !isColleagueAddress(e)).map(localPart);

  const myNames = new Set([self.name.toLowerCase(), self.name.toLowerCase().split(/\s+/)[0]]);
  const myCompany = self.company.toLowerCase();

  return steps.map(s => {
    const raw = s.who.trim().toLowerCase();
    const rest = { what: s.what, due: s.due || undefined };
    const name = s.name?.trim() || undefined;

    if (myNames.has(raw)) return { who: 'me', ...rest };
    if (raw === myCompany) return { who: 'team', name, ...rest };
    const known = OWNER_ALIASES[raw];
    if (known) return { who: known, name, ...rest };

    const first = raw.split(/\s+/)[0];
    const initial = `${first.charAt(0)}.`;
    const byName = first.length >= 3 && colleagues.some(l => l.includes(first));
    const byInitial =
      colleagues.some(l => l.startsWith(initial)) && !others.some(l => l.startsWith(initial));
    return { who: byName || byInitial ? 'team' : 'lead', name: name ?? titleCase(first), ...rest };
  });
}

/** The owner as other prompts print it: "Alex", "team: Dana", "lead". */
export function formatNextStepOwner(s: RecapNextStep, profile: SellerProfile): string {
  if (s.who === 'me') return firstNameOf(profile);
  return s.name ? `${s.who}: ${s.name}` : s.who;
}

function buildUserMessage(t: TranscriptDetail): string {
  return [
    `Title: ${t.title}`,
    `Date: ${t.dateString}`,
    `Duration: ${t.duration ?? 'unknown'} min`,
    `Participants: ${(t.participants || []).join(', ')}`,
    '',
    'TRANSCRIPT:',
    buildTranscriptExcerpt(t.sentences ?? [], { headSentences: 400, tailSentences: 250, charCap: 48_000 }),
  ].join('\n');
}

export function selfOf(config: AppConfig): { name: string; company: string; email: string } {
  return {
    name: config.profile.name,
    company: config.profile.company,
    email: config.hubspot.owner.email,
  };
}

/** Whether a recap of this recording was written before, so that opening the page shows it again. */
export async function hasSavedRecap(transcriptId: string): Promise<boolean> {
  return (await getCached('recap', transcriptId)) !== null;
}

export async function generateMeetingRecap(
  transcriptId: string,
  options: { refresh?: boolean } = {}
): Promise<{ recap: MeetingRecap; transcript: TranscriptDetail; cached: boolean; usage: Usage }> {
  const transcript = await getTranscript(transcriptId);
  if (!isTranscriptReady(transcript)) {
    throw new Error(
      'Fireflies is still processing this recording, so there is no text to read yet. Try again in a few minutes.'
    );
  }

  if (!options.refresh) {
    const hit = await getCached<{ recap: MeetingRecap; usage: Usage }>('recap', transcriptId);
    if (hit) return { recap: hit.recap, transcript, cached: true, usage: hit.usage };
  }

  const config = getConfig();
  const { data: raw, usage } = await askClaudeJson(
    {
      feature: 'recap',
      subject: transcriptId,
      system: systemPrompt(config.profile),
      user: buildUserMessage(transcript),
    },
    validateRecap
  );
  const recap: MeetingRecap = {
    headline: raw.headline,
    summary: raw.summary,
    decisions: raw.decisions,
    open_questions: raw.open_questions,
    next_steps: normaliseNextSteps(raw.next_steps, transcript.participants || [], selfOf(config)),
  };
  await setCached('recap', transcriptId, { recap, usage });
  return { recap, transcript, cached: false, usage };
}
