/**
 * Email templates that Rey fills in for a specific lead.
 *
 * To use your own, edit the list below. Placeholders in [brackets] are
 * replaced with facts from the lead's history and from your profile; a phrase
 * whose placeholder can't be filled is dropped.
 *
 * House style: "Hi [Name],", short paragraphs, one call to action at the end,
 * no sign-off, no em-dashes, no exclamation marks.
 */

export interface Template {
  id: string;
  name: string;
  subject: string;
  body: string;
}

export const TEMPLATES: Template[] = [
  {
    id: 'first-touch',
    name: 'First email',
    subject: '[Company] and [the problem you solve]',
    body: `Hi [Name],

[One specific observation about the lead's company, for example its size, a new site, a recent announcement or a public goal.] Companies in that position often run into [the problem your product solves].

At [my company] we [what you sell, in one plain sentence]. [One proof point, if there is one that fits.]

How do you handle [the task your product takes over] at [Company] today?`,
  },
  {
    id: 'demo-followup',
    name: 'After a demo',
    subject: 'What we covered on [meeting date]',
    body: `Hi [Name],

What stood out for me on [meeting date] was [the point the lead reacted to most, or the question they asked twice].

Given [what they said about their current setup or their deadline], the sensible next step is [one concrete next step, for example a trial with their own data, a call with a colleague or a written offer].

Shall I prepare [that deliverable] for [their preferred timing]?`,
  },
  {
    id: 'cold-revival',
    name: 'Reviving a quiet lead',
    subject: '[the topic they cared about] at [Company]',
    body: `Hi [Name],

When we last spoke, in [month], [the concern or goal they mentioned] was on your list. [What has changed since then that matters to them, for example a new feature, a rule or a season that is coming up.]

[One sentence on what that means for Company in practice.]

Is [that topic] still open at [Company], or has it been solved in the meantime?`,
  },
  {
    id: 'breakup',
    name: 'Last email, yes or no',
    subject: 'Should I close this for [Company]?',
    body: `Hi [Name],

I have written a few times since [start date], most recently about [the last specific topic]. No answer usually means one of three things: the timing is wrong, you are not the right person, or it is not a priority.

Any of these is fine, and a one-line reply is enough for me to close the file.

If it is still worth a look, does [proposed week] work for a 20-minute call about [their specific case]?`,
  },
  {
    id: 'meeting-confirm',
    name: 'Confirming a meeting',
    subject: 'Our call on [date]',
    body: `Hi [Name],

A short confirmation for our call on [date] at [time]. The link is in the calendar invitation.

My plan is to cover [topic 1] and [topic 2], and to leave the last ten minutes for your questions.

Is there anyone else at [Company] who should join, or another point you want on the agenda?`,
  },
];

export function getTemplates(): Template[] {
  return TEMPLATES;
}

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.find(t => t.id === id);
}
