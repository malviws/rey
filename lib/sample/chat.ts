import { sampleWorld } from './data';
import type { World } from './world';

/** Prepared answers for "Ask Rey": the suggested questions, any lead by name, and a few common topics. */

export interface SampleChatAnswer {
  tool?: 'get_meeting_detail' | 'get_lead_detail';
  text: string;
}

const list = (items: string[]) => items.map(i => `- ${i}`).join('\n');

function leadLine(w: World, key: string) {
  const id = w.id(key);
  const p = w.objects.leads.get(id)!.properties;
  return {
    who: `**${p.hs_associated_contact_firstname} ${p.hs_associated_contact_lastname}**, ${p.hs_associated_company_name}`,
    days: w.clock.daysSince(p.hs_last_engagement_timestamp ?? ''),
    facts: w.facts.get(id)!,
  };
}

function aboutLead(w: World, leadId: string): SampleChatAnswer {
  const p = w.objects.leads.get(leadId)!.properties;
  const f = w.facts.get(leadId)!;
  const owe = f.owe?.length ? `\n\nYou owe them:\n${list(f.owe)}` : '';
  return {
    tool: 'get_lead_detail',
    text: `**${p.hs_associated_contact_firstname} ${p.hs_associated_contact_lastname}**, ${p.hs_contact_job_title} at ${p.hs_associated_company_name}:\n${list(f.summary)}${owe}\n\nNext: ${f.action}`,
  };
}

/** A lead whose person or company is named in the question. Colleagues of the lead count too. */
function findLead(w: World, question: string): string | null {
  const words = ` ${question.toLowerCase().replace(/[^\p{L}\p{N}&]+/gu, ' ')} `;
  const named = (name: string | null | undefined) =>
    !!name && name.length >= 4 && words.includes(` ${name.toLowerCase()} `);

  const leads = [...w.objects.leads.values()];
  const byCompany = (company: string | null | undefined) =>
    leads.find(l => !!company && l.properties.hs_associated_company_name === company);

  // The most telling match first: "Helen Hale" is about Hale, not about any other Helen.
  const found =
    leads.find(l => named(l.properties.hs_associated_company_name) || named(l.properties.hs_associated_contact_lastname)) ??
    leads.find(
      l => named(l.properties.hs_associated_contact_firstname) || named(l.properties.hs_associated_company_name?.split(' ')[0])
    ) ??
    [...w.objects.contacts.values()]
      .filter(c => named(c.properties.lastname) || named(c.properties.firstname))
      .map(c => byCompany(c.properties.company))
      .find(l => l !== undefined);
  return found?.id ?? null;
}

export function sampleChatAnswer(question: string): SampleChatAnswer {
  const w = sampleWorld();
  const c = w.clock;
  const q = question.toLowerCase();

  if (/silent (the )?longest|longest silen/.test(q)) {
    const { who, days, facts } = leadLine(w, 'marrow');
    return {
      tool: 'get_lead_detail',
      text: `${who}, silent for ${days} days. Beatrice Amory, Chantal Dubreuil and Stuart Linwood have been silent longer, but Lorraine named a date that is now over: she asked you to wait about six weeks, until the budget is approved.\n\n**Subject:** ${facts.draft.subject}\n\n${facts.draft.body}`,
    };
  }

  const named = findLead(w, question);
  if (named) return aboutLead(w, named);

  if (/objection|pattern/.test(q)) {
    return {
      text: `Three come up again and again:

**"Will our people use the app?"** Quillstone stopped a test last year because housekeeping never opened it, and Bramblewood found another tool too complicated for its carers. Let the person who will use it take the keyboard. That is what won Femi Adeyemi over.

**"Prove it with our own numbers."** Imogen Castell at Calder & Pine doesn't accept averages of other customers, and Bronwyn Hale at Wattlebrook needs a figure for her board. Ask for three months of agency or overtime hours before you send a price.

**"Do we need consultants for every change?"** Nathan Osei at Pellworth disliked that about Dutyloop. Show how a manager changes a rule alone.`,
    };
  }

  if (/deal|push|close|forecast/.test(q)) {
    const review = w.objects.meetings.get(w.id('calder-review'))!.properties.hs_meeting_start_time ?? '';
    return {
      text: `Three, in this order:

**Calder & Pine**, £38,400, offer sent. The pricing call is on ${c.weekday(review)}, and Imogen Castell decides. She hasn't been on a call since the demo, so get her the page with the agency hours before it starts.

**Bramblewood**, £30,720, demo done. Helen Ashdown wants a pilot before her board meets on ${c.day(c.workday(8, '09:00'))}. The plan is still with you. Send it today.

**Norrvik Foods**, £46,800, trial finished with 14% less overtime. The board decides on ${c.day(c.workday(9, '09:00'))}. Agree the order of the four plants with Elsa Norling first.

I'd leave Juniper Lane until the CFO is involved.`,
    };
  }

  if (/hot|warm/.test(q)) {
    const keys = ['pellworth', 'halcyon', 'orsen', 'bramblewood', 'kestrel'];
    return {
      text: `The ones that matter most right now:\n${list(
        keys.map(key => {
          const { who, facts } = leadLine(w, key);
          return `${who}: ${facts.summary[0]}`;
        })
      )}\n\nI'd start with Grace Holloway. Two answers from you are all that stands between her and a trial.`,
    };
  }

  if (/repl|waiting|owe|answer/.test(q)) {
    return {
      text: `Four people wrote and are waiting:\n${list(
        ['hollin', 'lumen', 'pellworth', 'greyfin'].map(key => {
          const { who, days, facts } = leadLine(w, key);
          return `${who}, ${days === 0 ? 'since yesterday or today' : days === 1 ? 'for 1 day' : `for ${days} days`}: ${facts.owe?.[0] ?? facts.action}`;
        })
      )}`,
    };
  }

  if (/meeting|calendar|today|tomorrow|week|prep/.test(q)) {
    const upcoming = [...w.objects.meetings.values()]
      .filter(m => Date.parse(m.properties.hs_meeting_start_time ?? '') > c.nowMs)
      .sort((a, b) => (a.properties.hs_meeting_start_time ?? '').localeCompare(b.properties.hs_meeting_start_time ?? ''));
    return {
      tool: 'get_meeting_detail',
      text: `Coming up:\n${list(
        upcoming.map(m => {
          const at = m.properties.hs_meeting_start_time ?? '';
          return `${c.weekday(at)} ${c.time(at)}: ${m.properties.hs_meeting_title}`;
        })
      )}\n\nThe Quillstone demo needs you most. Conrad Whitlam from finance joins for the last 20 minutes, so have the price for 900 people next to their agency costs.`,
    };
  }

  return {
    text: `With the sample data I only have prepared answers. Ask about a lead by name, for example "What is open with Halcyon Grove?", or about your deals, meetings, replies or hot leads.\n\nWith your own HubSpot and Claude keys I answer any question about your pipeline.`,
  };
}
