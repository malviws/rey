import type { Brief } from '../brief';
import type { CallRead } from '../callReads';
import { localDateKey } from '../dates';
import type { Draft } from '../draft';
import type { PolishedNote, PolishedTask } from '../quicklog';
import type { Sequence } from '../sequence';
import type { Summary } from '../summary';
import { sampleWorld } from './data';
import type { LeadFacts, World } from './world';

/**
 * Prepared answers in place of Claude. Most are written by hand next to the
 * company they belong to. The rest is put together here from the facts of a
 * lead: email templates, sequences, notes and tasks.
 */

export type SampleFeature =
  | 'draft'
  | 'draft-from-template'
  | 'summary'
  | 'sequence'
  | 'note'
  | 'task'
  | 'call-actions'
  | 'recap'
  | 'takeaway'
  | 'brief'
  | 'playbook'
  | 'wrap'
  | 'prospects'
  | 'prep-agenda'
  | 'prep-account'
  | 'prep-competitors'
  | 'prep-similar'
  | 'prep-questions'
  | 'deal-review'
  | 'company-read'
  | 'person-read'
  | 'openers'
  | 'slack-update';

interface LeadView {
  facts: LeadFacts;
  first: string;
  company: string;
  contactId: string;
}

/** `subject` is a lead or, for customers, a company. */
function view(w: World, contactId: string, subject: string): LeadView {
  const contact = w.objects.contacts.get(contactId)?.properties;
  const facts = w.facts.get(subject);
  if (!contact || !facts) throw new Error('There is no prepared answer for this in the sample data.');
  return { facts, first: contact.firstname ?? '', company: contact.company ?? '', contactId };
}

function leadView(w: World, leadId: string): LeadView {
  return view(w, w.objects.leads.get(leadId)?.properties.hs_primary_contact_id ?? '', leadId);
}

function summary(v: LeadView): Summary {
  return {
    summary: v.facts.summary,
    you_owe: v.facts.owe ?? [],
    sentiment: v.facts.sentiment,
    suggested_action: v.facts.action,
    competitor_mentions: v.facts.competitors ?? [],
  };
}

function draft(v: LeadView): Draft {
  return {
    summary: v.facts.summary,
    recommended_action: v.facts.action,
    email: { subject: v.facts.draft.subject, body: v.facts.draft.body },
    reasoning: v.facts.draft.why,
  };
}

/** Start times of this contact's meetings and calls, oldest first. */
function conversations(w: World, contactId: string): string[] {
  const times = (type: 'meetings' | 'calls') =>
    w.linked('contacts', contactId, type).map(id => w.objects[type].get(id)!.properties.hs_timestamp ?? '');
  return [...times('meetings'), ...times('calls')].sort();
}

function breakupBody(w: World, v: LeadView): string {
  const p = v.facts.parts;
  return `Hi ${v.first},

I have written a few times since ${w.clock.day(p.since)}, most recently about ${p.topic}. No answer usually means one of three things: the timing is wrong, you are not the right person, or it is not a priority.

Any of these is fine, and a one-line reply is enough for me to close the file.

If it is still worth a look, does the week of ${w.clock.day(w.clock.monday(2))} work for a 20-minute call about ${p.topic}?`;
}

function fromTemplate(w: World, v: LeadView, templateId: string): Draft {
  const c = w.clock;
  const p = v.facts.parts;
  const now = new Date(c.nowMs).toISOString();
  const talks = conversations(w, v.contactId);
  const last = talks.filter(t => t < now).at(-1) ?? p.since;
  const next = talks.find(t => t > now) ?? c.workday(2, '10:00');

  const texts: Record<string, { subject: string; body: string; why: string }> = {
    'first-touch': {
      subject: `${v.company} and ${p.task}`,
      body: `Hi ${v.first},

${p.hook} Companies in that position often run into ${p.pain}.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Cobbler & Rye, a group of 24 cafes, cut unplanned overtime by 18% in its first six months.

How do you handle ${p.task} at ${v.company} today?`,
      why: `Opens with a fact about ${v.company}, not with your product. Cobbler & Rye is the one customer your profile allows you to name.`,
    },
    'demo-followup': {
      subject: `What we covered on ${c.day(last)}`,
      body: `Hi ${v.first},

What stayed with me from ${c.day(last)} is ${p.pain}.

The sensible next step is a trial with your own data: two sites, four weeks, and one number that we agree on beforehand. At the end you know whether ${p.gain}.

Shall I prepare the plan by ${c.weekday(c.workday(3, '12:00'))}?`,
      why: `Refers to your conversation on ${c.day(last)} and turns it into one concrete next step with a date.`,
    },
    'cold-revival': {
      subject: `${p.topic} at ${v.company}`,
      body: `Hi ${v.first},

When we last spoke, in ${c.month(last)}, ${p.topic} was on your list.

What has changed since then: most groups of your size are live within four weeks, and two sites are enough to start. For ${v.company} the aim would be simple: ${p.gain}.

Is this still open, or has it been solved in the meantime?`,
      why: `Picks up ${p.topic}, the point ${v.first} reacted to, and makes it easy to say that the topic is closed.`,
    },
    breakup: {
      subject: `Should I close this for ${v.company}?`,
      body: breakupBody(w, v),
      why: `Makes a no easy and leaves one concrete offer. It names ${c.day(p.since)} as the start, so ${v.first} sees that this is not a mass email.`,
    },
    'meeting-confirm': {
      subject: `Our call on ${c.weekday(next)}, ${c.day(next)}`,
      body: `Hi ${v.first},

A short confirmation for our call on ${c.weekday(next)}, ${c.day(next)}, at ${c.time(next)}. The link is in the calendar invitation.

My plan is to cover ${p.topic} and what a first trial would look like, and to leave the last ten minutes for your questions.

Is there anyone else at ${v.company} who should join, or another point you want on the agenda?`,
      why: `Confirms date and time, and names ${p.topic} as the main point.`,
    },
  };
  const text = texts[templateId] ?? texts['first-touch'];
  return {
    summary: v.facts.summary,
    recommended_action: v.facts.action,
    email: { subject: text.subject, body: text.body },
    reasoning: text.why,
  };
}

function sequence(w: World, v: LeadView): Sequence {
  const c = w.clock;
  const p = v.facts.parts;
  const lead = w.objects.contacts.get(v.contactId)?.properties;
  const last = lead?.notes_last_contacted;
  return {
    rationale: `${last ? `The last contact with ${v.first} was on ${c.day(last)}.` : `Nobody has spoken with ${v.first} yet.`} The email comes first and brings something concrete about ${p.topic}. The call follows while the email is fresh, and the last step asks for a clear yes or no, so that you know where to spend your time.`,
    touches: [
      {
        day: 0,
        channel: 'email',
        subject: v.facts.draft.subject,
        body: v.facts.draft.body,
        intent: `Restart the conversation with ${p.topic} and get an answer to one question.`,
      },
      {
        day: 3,
        channel: 'call',
        body: [
          `- Refer to the email about ${p.topic}`,
          `- Ask how ${v.company} deals with ${p.pain}`,
          `- Describe the aim: ${p.gain}`,
          '- Suggest a trial with two sites and agree a date',
        ].join('\n'),
        intent: `Hear in ${v.first}'s own words whether this is still a problem.`,
      },
      {
        day: 8,
        channel: 'linkedin',
        body: `Hi ${v.first}, I wrote to you about ${p.topic}. One line is enough: is that still open at ${v.company}, or has it been solved?`,
        intent: 'A second channel, in case the emails get lost.',
      },
      {
        day: 14,
        channel: 'breakup',
        subject: `Should I close this for ${v.company}?`,
        body: breakupBody(w, v),
        intent: 'Get a clear yes or no and close the file if it is a no.',
      },
    ],
  };
}

// ----- Notes and tasks -----

const SHORT_FORMS: Array<[RegExp, string]> = [
  [/\bw\/o\b/gi, 'without'],
  [/\bw\//gi, 'with '],
  [/\bmtg\b/gi, 'meeting'],
  [/\bf\/u\b/gi, 'follow up'],
  [/\btmrw\b|\btmw\b/gi, 'tomorrow'],
  [/\bppl\b/gi, 'people'],
  [/\bpls\b/gi, 'please'],
  [/\bapprox\b\.?/gi, 'about'],
  [/\bmgr\b/gi, 'manager'],
  [/\bmon\b/gi, 'Monday'],
  [/\btue\b|\btues\b/gi, 'Tuesday'],
  [/\bwed\b/gi, 'Wednesday'],
  [/\bthu\b|\bthurs\b/gi, 'Thursday'],
  [/\bfri\b/gi, 'Friday'],
];

/** Full words, capital letters and full stops. Nothing is added. */
function sentences(shorthand: string): string[] {
  let text = shorthand;
  for (const [pattern, word] of SHORT_FORMS) text = text.replace(pattern, word);
  return text
    .split(/[\n;]+|(?<=[.?!])\s+/)
    .map(s => s.replace(/\s+/g, ' ').replace(/^[-*,\s]+|[,\s]+$/g, ''))
    .filter(Boolean)
    .map(s => s.charAt(0).toUpperCase() + s.slice(1))
    .map(s => (/[.?!:]$/.test(s) ? s : `${s}.`));
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function dueDate(text: string): string | undefined {
  const d = new Date();
  const t = text.toLowerCase();
  const plus = (days: number) => localDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
  if (/\btoday\b|\basap\b/.test(t)) return plus(0);
  if (/\btomorrow\b/.test(t)) return plus(1);
  const weekday = WEEKDAYS.findIndex(name => t.includes(name));
  if (weekday >= 0) return plus((weekday - d.getDay() + 7) % 7 || 7);
  if (/\bnext week\b/.test(t)) return plus((8 - d.getDay()) % 7 || 7);
  return undefined;
}

function note(shorthand: string): PolishedNote {
  return { body: sentences(shorthand).join(' ') };
}

function task(shorthand: string): PolishedTask {
  const all = sentences(shorthand);
  const body = all.join(' ');
  const due = dueDate(body);
  return {
    subject: (all[0] ?? 'Follow up').replace(/[.?!]$/, '').split(' ').slice(0, 12).join(' '),
    body,
    priority: /\basap\b|\burgent|\btoday\b|\btomorrow\b/i.test(body) ? 'HIGH' : /\bwhenever\b|\bno rush\b/i.test(body) ? 'LOW' : 'MEDIUM',
    ...(due ? { due_iso: due } : {}),
  };
}

// ----- Call lists -----

function callRead(facts: LeadFacts | undefined, prefer: 'companyRead' | 'personRead'): CallRead {
  const read = facts?.[prefer] ?? facts?.companyRead ?? facts?.personRead;
  return (
    read ?? {
      contact_now: false,
      priority: 'low',
      reason_type: 'grounded',
      reason: 'The next step is already set, so no extra call is needed.',
      opener: '',
    }
  );
}

function openers(w: World, ids: string[]) {
  return {
    openers: ids.map((id, i) => ({
      i,
      opener: w.openers.get(id) ?? 'How far ahead do your people know when they have to work?',
    })),
  };
}

// ----- Meetings without texts of their own -----

/** The lead or customer behind a meeting, through its first contact. */
function meetingLead(w: World, meetingId: string): LeadView {
  const contactId = w.linked('meetings', meetingId, 'contacts')[0] ?? '';
  const leadId = w.linked('contacts', contactId, 'leads')[0];
  return leadId ? leadView(w, leadId) : view(w, contactId, w.linked('contacts', contactId, 'companies')[0] ?? '');
}

function brief(v: LeadView): Brief {
  return {
    talking_points: [...v.facts.summary, ...(v.facts.owe ?? [])].slice(0, 5),
    latest_concerns: (v.facts.competitors ?? []).map(c => `${c.competitor}: ${c.context}`).slice(0, 3),
    agenda_suggestion: `Where things stand, ${v.facts.parts.topic}, what a trial would look like, next step`,
  };
}

function prepSection(w: World, feature: SampleFeature, meetingId: string): unknown {
  const v = meetingLead(w, meetingId);
  const p = v.facts.parts;
  const m = w.objects.meetings.get(meetingId)!.properties;
  const minutes = (Date.parse(m.hs_meeting_end_time ?? '') - Date.parse(m.hs_meeting_start_time ?? '')) / 60_000 || 30;
  switch (feature) {
    case 'prep-agenda': {
      const middle = minutes - 10;
      return {
        agenda: [
          { duration_min: 5, phase: 'Open', goal: 'Agree on what this meeting should decide.', talking_points: [v.facts.summary[0]] },
          {
            duration_min: Math.ceil(middle / 2),
            phase: 'Current situation',
            goal: `Understand ${p.pain}.`,
            talking_points: [v.facts.summary[1], `How is ${p.task} handled today?`],
          },
          {
            duration_min: Math.floor(middle / 2),
            phase: 'What would be different',
            goal: `${v.first} sees one example from ${v.company}.`,
            talking_points: [`The aim: ${p.gain}.`, v.facts.summary[2]],
          },
          { duration_min: 5, phase: 'Next step', goal: 'One step with a date and a name.', talking_points: [v.facts.action] },
        ],
      };
    }
    case 'prep-account': {
      const companyId = w.linked('contacts', v.contactId, 'companies')[0];
      return {
        account_brief: {
          company_overview: w.objects.companies.get(companyId)?.properties.description ?? v.company,
          recent_signals: [],
        },
      };
    }
    case 'prep-competitors':
      return {
        competitor_intel: (v.facts.competitors ?? []).map(c => ({
          competitor: c.competitor,
          first_mentioned: c.when,
          context: c.context,
          our_angle: 'Built around what staff do on their phones: swap shifts, report sick, take an open shift.',
        })),
      };
    case 'prep-questions':
      return {
        open_questions: [
          `What does ${p.task} cost you today, in hours or in money?`,
          `Who else at ${v.company} has to agree before you can start?`,
          `What happens if nothing changes until next year?`,
        ],
      };
    default:
      return { similar_past_meetings: [] };
  }
}

export function sampleAnswer(feature: SampleFeature, subject = ''): unknown {
  const w = sampleWorld();
  const written = w.answers.get(`${feature}:${subject}`);
  if (written !== undefined) return written;

  switch (feature) {
    case 'summary':
      return summary(leadView(w, subject));
    case 'draft':
      return draft(leadView(w, subject));
    case 'draft-from-template': {
      const [leadId, templateId] = subject.split(':');
      return fromTemplate(w, leadView(w, leadId), templateId);
    }
    case 'sequence':
      return sequence(w, leadView(w, subject));
    case 'note':
      return note(subject);
    case 'task':
      return task(subject);
    case 'company-read':
      return callRead(w.facts.get(subject), 'companyRead');
    case 'person-read':
      return callRead(w.facts.get(subject), 'personRead');
    case 'openers':
      return openers(w, subject.split(','));
    case 'brief':
      return brief(meetingLead(w, subject));
    case 'prep-agenda':
    case 'prep-account':
    case 'prep-competitors':
    case 'prep-similar':
    case 'prep-questions':
      return prepSection(w, feature, subject);
    default:
      throw new Error('There is no prepared answer for this in the sample data.');
  }
}
