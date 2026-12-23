import { CALL_RESULTS } from '../callResults';
import type { World } from './world';

/** Leads who wrote and wait for an answer, and leads with contact in the last few days. */

export function repliesOwed(w: World): void {
  const c = w.clock;

  // ----- Pellworth Pharmacies: two precise questions, one condition for a trial -----
  {
    const co = w.company({
      name: 'Pellworth Pharmacies',
      domain: 'pellworth.example',
      country: 'United Kingdom',
      city: 'Leeds',
      industry: 'Retail pharmacy',
      employees: 680,
      about: '46 pharmacies in the north of England. A pharmacist has to be present whenever a shop is open.',
    });
    const grace = w.person(co, 'Grace Holloway', 'Head of Retail Operations', '+44 113 496 0142');
    w.name('pellworth-coo', w.person(
      co,
      'Nathan Osei',
      'Chief Operating Officer',
      '+44 113 496 0150',
      'When a pharmacist calls in sick at seven, how long does it take until you know whether the shop can open?'
    ));
    const lead = w.name('pellworth', w.lead(grace, 'connected', c.ago(12, '11:20')));

    const first = c.ago(19, '09:10');
    const talk = c.ago(12, '11:00');
    const recap = c.ago(11, '09:25');
    const reply = c.yesterday('16:20');
    w.sent(
      grace,
      first,
      'Rotas for 46 pharmacies',
      `Hi Grace,

Pellworth runs 46 pharmacies, and none of them can open without a pharmacist on site. That makes a gap in the rota more expensive for you than for most retailers.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Cobbler & Rye, a group of 24 cafes, cut unplanned overtime by 18% in its first six months.

How do your store managers build the weekly rota today?`,
      { opened: c.ago(17, '18:40') }
    );
    w.received(
      grace,
      c.ago(16, '08:15'),
      'Re: Rotas for 46 pharmacies',
      `Hi Nina,

Good timing, to be honest. We have 46 spreadsheets and 46 ways of filling them in. Most of my managers do it on Sunday evening at home.

I can talk next week, mornings are best.

Grace`
    );
    w.call(
      grace,
      talk,
      24,
      'Call with Grace Holloway',
      'Managers spend 3 to 4 hours a week on the rota. Three shops had to close for part of a day last quarter because no pharmacist was on the rota. Payroll needs the hours by the 20th, two people type them in. Decision together with COO Nathan Osei.'
    );
    w.sent(
      grace,
      recap,
      'Pharmacist cover and your Sunday rotas',
      `Hi Grace,

You said that three shops had to close for part of a day last quarter, and that nobody saw the gap before the morning itself. That is the part I would look at first.

A trial would work like this: two or three of your stores, last month's rotas, four weeks. You see where cover was missing and how early you would have known.

Which stores would you pick for it?`,
      { opened: c.ago(9, '07:50') }
    );
    w.received(
      grace,
      reply,
      'Re: Pharmacist cover and your Sunday rotas',
      `Hi Nina,

I went through this with Nathan. Two questions before we go further:

1. Can the system stop a manager from publishing a rota when there is no pharmacist for part of the day?
2. Can approved hours go to payroll as a file by the 20th, or does someone still type them in?

If both work, Nathan would like to see it with Leeds and Harrogate. He had a demo from Dutyloop in the spring and liked the app, but their consultants had to set up every rule.

Grace`
    );
    w.task(grace, c.ago(11, '09:30'), 'Ask Grace which stores to use for the trial', 'She wants to agree it with Nathan Osei first.');

    const day = c.weekday(c.workday(2, '10:00'));
    w.story(lead, {
      summary: [
        `Engaged: on ${c.day(reply)} she named her condition for a trial.`,
        'Missing pharmacists closed three shops for part of a day.',
        'Two questions are open: blocking incomplete rotas, and the payroll file by the 20th.',
      ],
      owe: [
        'Can a rota without a pharmacist be blocked?',
        'Do approved hours reach payroll by the 20th?',
        'A date for Nathan to see Leeds and Harrogate',
      ],
      sentiment: 'high',
      action: `Answer both questions from ${c.day(reply)} in one email and offer Nathan Osei a date to see Leeds and Harrogate.`,
      competitors: [
        {
          competitor: 'Dutyloop',
          context: 'Nathan Osei had a demo in the spring. He liked the app, but consultants had to set up every rule.',
          when: c.iso(reply),
        },
      ],
      draft: {
        subject: 'Re: Pharmacist cover and your Sunday rotas',
        body: `Hi Grace,

Yes to both. You set the rule once: every opening hour needs a pharmacist. A rota with a gap can't be published, and the manager sees which hours are missing and who is qualified and free to cover them.

Approved hours go to payroll as a file, so nobody types anything in. With a cut-off on the 18th, your team has two days to check it before the 20th. You can change rules like these yourselves, without a consultant.

Shall I load last month's rotas for Leeds and Harrogate and show them to you and Nathan on ${day} at 10:00?`,
        why: `Grace's reply on ${c.day(reply)} asks two yes-or-no questions and ties a trial to them, so the answers come first. The line about changing rules without a consultant picks up what Nathan disliked at Dutyloop, without naming them. The session uses the two stores she suggested herself.`,
      },
      parts: {
        hook: 'Pellworth runs 46 pharmacies, and none of them can open without a pharmacist on site.',
        pain: 'gaps in the rota that nobody sees before the morning itself',
        task: 'the weekly rota',
        topic: 'pharmacist cover',
        gain: 'a missing pharmacist shows up while the rota is being built, not at opening time',
        since: first,
      },
    });
  }

  // ----- Lumen & Oak Cinemas: asked for a price -----
  {
    const co = w.company({
      name: 'Lumen & Oak Cinemas',
      domain: 'lumenandoak.example',
      country: 'United Kingdom',
      city: 'Manchester',
      industry: 'Cinemas',
      employees: 260,
      about: 'Nine independent cinemas with bars and cafes. Most of the staff are students on flexible hours.',
    });
    const ronan = w.person(co, 'Ronan Keavney', 'Operations Manager', '+44 161 496 0136');
    const lead = w.name('lumen', w.lead(ronan, 'connected', c.ago(15, '15:00')));
    const first = c.ago(24, '10:05');
    const reply = c.ago(4, '16:35');
    w.sent(
      ronan,
      first,
      'Friday night cover at nine cinemas',
      `Hi Ronan,

A sold-out Friday needs twice the bar staff of a quiet Tuesday, and you only know which one it is a few days before. Cinemas we talk to often solve that with a messaging group and a lot of patience.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Open shifts go to everyone who is free and trained for them.

How do you fill late changes at Lumen & Oak today?`,
      { opened: c.ago(22, '21:15') }
    );
    w.call(
      ronan,
      c.ago(15, '14:40'),
      16,
      'Call with Ronan Keavney',
      'Nine sites, about 260 people, mostly students. Changes run through a messaging group with 180 members. Exam weeks are the worst. Has a budget of his own up to a certain amount, wants to know the price before he involves anyone.'
    );
    w.sent(
      ronan,
      c.ago(14, '09:40'),
      'Exam weeks and the messaging group',
      `Hi Ronan,

The part that stayed with me is the messaging group with 180 people, where the fastest reader gets the shift and not the one who needs the hours.

I have attached a two-page example of how open shifts work with nine sites, exam weeks included.

Is that close to how you would want it to run?`,
      { clicked: c.ago(8, '13:05') }
    );
    w.received(
      ronan,
      reply,
      'Re: Exam weeks and the messaging group',
      `Hi Nina,

That is pretty much it. Before I take this to our MD, what would it cost for nine sites and roughly 260 people? A ballpark is enough for now.

And is there a minimum term?

Cheers
Ronan`
    );
    w.story(lead, {
      summary: [
        `Interested. Asked for a price for nine sites on ${c.day(reply)}.`,
        'Wants to replace a messaging group with 180 people, above all in exam weeks.',
        'Waiting for your price and the minimum term before he goes to his MD.',
      ],
      owe: ['Send a ballpark price for nine sites and about 260 people', 'Say whether there is a minimum term'],
      sentiment: 'high',
      action: `Send the ballpark price and the term he asked for on ${c.day(reply)}, in a form he can forward to his MD.`,
      draft: {
        subject: 'Re: Exam weeks and the messaging group',
        body: `Hi Ronan,

For nine sites and about 260 people you should plan with about £1,050 a month, everything included. People who don't work in a month, for example during exams, don't count in that month.

The first term is twelve months. After that you can leave at the end of any quarter.

Shall I put this on one page for your MD, with the hours your managers would save in a normal week next to the price?`,
        why: `He asked two concrete questions on ${c.day(reply)}, so the email answers exactly those and nothing else. The note on exam months refers to the problem he described on the call. The offer of one page helps him with the conversation he has to have next.`,
      },
      parts: {
        hook: 'Lumen & Oak runs nine cinemas, and a sold-out Friday needs twice the staff of a quiet Tuesday.',
        pain: 'late changes that run through one big messaging group',
        task: 'the weekend cover',
        topic: 'cover in exam weeks',
        gain: 'an open shift goes only to people who are free and trained for it',
        since: first,
      },
    });
  }

  // ----- Greyfin Seafood: a language question, fresh this morning -----
  {
    const co = w.company({
      name: 'Greyfin Seafood',
      domain: 'greyfin.example',
      country: 'United Kingdom',
      city: 'Aberdeen',
      industry: 'Food production',
      employees: 510,
      about: 'Four processing plants in Scotland. Shift times follow the landings, often with one day of notice.',
    });
    const isla = w.person(co, 'Isla Farquhar', 'HR Manager', '+44 1632 960733');
    const lead = w.name('greyfin', w.lead(isla, 'connected', c.today(80, 4)));
    const first = c.ago(8, '10:20');
    const reply = c.today(95, 3);
    w.sent(
      isla,
      first,
      'Shifts that follow the landings',
      `Hi Isla,

Four plants whose shifts depend on when the boats come in: that must make tomorrow's rota a phone job for most of the afternoon.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. A changed start time reaches everyone in the app, and you see who has confirmed.

How do people at Greyfin find out that their shift has moved?`,
      { opened: c.ago(6, '08:30') }
    );
    w.received(
      isla,
      reply,
      'Re: Shifts that follow the landings',
      `Hello Nina,

By phone and with a sheet on the canteen door. It works until it doesn't.

About a third of our people read Polish or Romanian better than English. Does the app come in those languages? If it does, I would like to see it, together with our plant manager in Peterhead.

Isla Farquhar`
    );
    w.story(lead, {
      summary: [
        'First reply this morning, friendly and specific.',
        'Shift changes go out by phone and a sheet on the canteen door.',
        'Wants to know whether the app speaks Polish and Romanian before a demo.',
      ],
      owe: ['Answer: is the app available in Polish and Romanian?', 'Suggest a date for a demo with the plant manager in Peterhead'],
      sentiment: 'high',
      action: 'Confirm the two languages and offer a demo date that suits the plant manager in Peterhead.',
      draft: {
        subject: 'Re: Shifts that follow the landings',
        body: `Hi Isla,

Yes, both. Everyone picks their own language in the app, so one shift change arrives in English, Polish or Romanian, depending on who reads it.

You also see who has confirmed the new start time, which means you only phone the few who haven't.

Would ${c.weekday(c.workday(3, '14:00'))} at 14:00 suit you and your plant manager in Peterhead? I would show it with a landing that comes in four hours late.`,
        why: 'Her reply this morning has one question and one condition, and both are answered in the first line. The example of the late landing uses the situation she described instead of a standard demo.',
      },
      parts: {
        hook: 'Greyfin runs four plants, and the shifts follow the landings.',
        pain: 'shift changes that go out by phone',
        task: "tomorrow's rota",
        topic: 'shift changes at short notice',
        gain: 'a changed start time reaches everyone in their own language',
        since: first,
      },
    });
  }

  // ----- Hollin Ridge Ski Resorts: seasonal staff -----
  {
    const co = w.company({
      name: 'Hollin Ridge Ski Resorts',
      domain: 'hollinridge.example',
      country: 'United States',
      city: 'Durango',
      industry: 'Leisure and travel',
      employees: 1200,
      about: 'Five ski resorts in Colorado and Utah. 300 permanent staff, 900 more from November to April.',
    });
    const dana = w.person(co, 'Dana Whitcomb', 'Director of Guest Services', '+1 970 555 0118');
    const lead = w.name('hollin', w.lead(dana, 'connected', c.ago(17, '17:30')));
    const first = c.ago(27, '16:10');
    const reply = c.ago(6, '18:20');
    const decision = c.month(c.monthEnd(2));
    w.sent(
      dana,
      first,
      '900 people who start in November',
      `Hi Dana,

Every November about 900 people start at your five resorts within three weeks, and all of them need a rota on day one.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. New people get their first week on their phone together with the contract.

How do you plan the first two weeks of the season today?`,
      { opened: c.ago(26, '19:00') }
    );
    w.call(
      dana,
      c.ago(17, '17:00'),
      21,
      'Call with Dana Whitcomb',
      `Planning by resort, five separate tools. Biggest risk: students on work visas must stay under a weekly limit, and nobody adds up the hours when they work at two resorts. This season is planned, so a change only makes sense for the next one. Decision in ${decision}.`
    );
    w.sent(
      dana,
      c.ago(16, '10:15'),
      'Hours across two resorts',
      `Hi Dana,

When someone works at two of your resorts in one week, each manager only sees half of the hours. You called that the biggest risk of the season.

In Tamberwick the limit belongs to the person, not to the resort. A shift that would take them over it can't be assigned.

Would it help to go through that with one of your managers?`,
      { opened: c.ago(15, '16:45') }
    );
    w.received(
      dana,
      reply,
      'Re: Hours across two resorts',
      `Hi Nina,

That is exactly the case. Can the limit be different for each person, and can we see who is close to it before the weekend?

We decide on tools for next season in ${decision}, so there is time, but I would like to know if this works.

Dana`
    );
    w.story(lead, {
      summary: [
        `Replied on ${c.day(reply)}. Decision on tools for next season falls in ${decision}.`,
        'Worried about weekly hour limits for students who work at two resorts.',
        'Waiting for an answer on limits per person and a warning before the weekend.',
      ],
      owe: ['Answer: can the weekly limit differ per person?', 'Answer: can she see who is close to the limit before the weekend?'],
      sentiment: 'high',
      action: `Answer her two questions from ${c.day(reply)} and test the limits on one busy week of real hours, before the decision in ${decision}.`,
      draft: {
        subject: 'Re: Hours across two resorts',
        body: `Hi Dana,

Yes, each person has their own weekly limit, and it counts the hours at all five resorts together. On Thursday you get a list of everyone who is within six hours of it, so you can still change the weekend.

Since you decide in ${decision}, it makes sense to test this on real hours first. One busy week from two resorts would be enough.

Could you send me an export of one busy week, with names removed, so that I can show you who would have gone over?`,
        why: `Both questions from ${c.day(reply)} get a direct answer. She named ${decision} for the decision, so the next step is something small that gives her facts by then, not a demo slot this week.`,
      },
      parts: {
        hook: 'Hollin Ridge brings in about 900 people every November, spread over five resorts.',
        pain: 'hours that nobody adds up when people work at two sites',
        task: 'the season rota',
        topic: 'weekly hour limits',
        gain: 'nobody goes over their weekly limit without a manager seeing it first',
        since: first,
      },
    });
  }
}

export function hotLeads(w: World): void {
  const c = w.clock;

  // ----- Halcyon Grove: clicked the prices yesterday -----
  {
    const co = w.company({
      name: 'Halcyon Grove Garden Centres',
      domain: 'halcyongrove.example',
      country: 'United Kingdom',
      city: 'Bristol',
      industry: 'Retail',
      employees: 740,
      about: '18 garden centres in the south-west of England. In spring the team grows by about 400 seasonal staff.',
    });
    const martin = w.person(co, 'Martin Eccleshall', 'Operations Director', '+44 117 496 0118');
    w.person(
      co,
      'Rosalind Fane',
      'Finance Director',
      '+44 117 496 0121',
      'How much of last spring\'s overtime could you explain, and how much just turned up on the payroll?'
    );
    const lead = w.name('halcyon', w.lead(martin, 'connected', c.ago(26, '11:00')));
    const first = c.ago(33, '10:30');
    const look = c.ago(26, '10:00');
    const price = c.ago(20, '09:15');
    const click = c.yesterday('18:05');
    const budget = c.month(c.monthEnd(1));
    w.call(
      martin,
      first,
      18,
      'Call with Martin Eccleshall',
      `A sunny Saturday in April needs 30 more people per centre by noon, a rainy one needs none. Today: messaging group per centre. Last spring they paid for idle staff on six weekends. Budget for the season is decided before the end of ${budget}.`
    );
    w.meeting([martin], {
      at: look,
      minutes: 30,
      title: 'Halcyon Grove Garden Centres: first look',
      body: 'Showed the standby list and open shifts. Martin liked that people on standby confirm the evening before. Asked what 400 seasonal people do to the price. Wants to take it to Rosalind Fane, finance director.',
      booked: c.ago(33, '11:00'),
    });
    w.sent(
      martin,
      price,
      'Prices for 18 centres and your spring team',
      `Hi Martin,

Here is the price overview for 18 centres, with the 400 seasonal people from March to June as a separate line. You only pay for the months in which they work.

The standby list you liked is part of it, nothing extra.

What would Rosalind need to see to say yes or no before the end of ${budget}?`,
      { clicked: click }
    );
    w.note(martin, c.ago(20, '09:20'), `Price overview sent. Martin discusses it with Rosalind Fane (finance), then comes back to us. Budget decision before the end of ${budget}.`);
    w.story(lead, {
      summary: [
        `Warm again: opened the price overview on ${c.day(click)}, almost three weeks after you sent it.`,
        'Wants cover for sunny weekends without paying for idle staff when it rains.',
        `Next step is with Rosalind Fane in finance; budget is decided before the end of ${budget}.`,
      ],
      owe: ['Help Martin explain the seasonal price to Rosalind Fane'],
      sentiment: 'high',
      action: `Call Martin today: he opened the prices yesterday, and finance decides on the season budget before the end of ${budget}.`,
      draft: {
        subject: 'the price for your spring team',
        body: `Hi Martin,

You asked what 400 seasonal people do to the price. They count only in the months in which they work, so from July the bill is back to your core team, without a change to the contract.

What Rosalind will probably look at is overtime. On the six rainy weekends you mentioned, a standby list would have cost you nothing, while the fixed rota did.

Would it help if I put those six weekends on one page for her, with your own numbers next to ours, before ${c.weekday(c.workday(3, '12:00'))}?`,
        why: `He opened the price overview on ${c.day(click)}, so price is the topic, and the open point is the talk with Rosalind Fane. The six weekends come from the call on ${c.day(first)}. The email gives him something to hand to finance instead of asking whether he has decided.`,
      },
      parts: {
        hook: 'Halcyon Grove runs 18 garden centres, and spring adds about 400 people to the team.',
        pain: 'weekend rotas that change with the weather',
        task: 'the weekend rota',
        topic: 'cover for sunny weekends',
        gain: 'a sunny Saturday can be covered from the standby list the evening before',
        since: first,
      },
      companyRead: {
        contact_now: true,
        priority: 'high',
        reason_type: 'grounded',
        reason: `Martin opened your price overview on ${c.day(click)}, and their budget for the spring season is decided before the end of ${budget}.`,
        opener: `You wanted to go through the spring numbers with Rosalind Fane. What does she need to see to decide before the end of ${budget}?`,
      },
    });
  }

  // ----- Orsen Facility Services: opened three times, never spoken -----
  {
    const co = w.company({
      name: 'Orsen Facility Services',
      domain: 'orsen-facility.example',
      country: 'Germany',
      city: 'Hamburg',
      industry: 'Facility services',
      employees: 2100,
      about: 'Cleaning and reception services at 160 client sites in northern Germany.',
    });
    const svenja = w.person(co, 'Svenja Albers', 'Operations Director', '+49 40 66969 214');
    w.person(
      co,
      'Tobias Kranz',
      'Regional Manager North',
      '+49 40 66969 231',
      'When a cleaner calls in sick at five in the morning, who finds the replacement, and how?'
    );
    const lead = w.name('orsen', w.lead(svenja, 'attempting', c.ago(9, '09:00')));
    const first = c.ago(9, '08:50');
    const open = c.yesterday('19:25');
    w.sent(
      svenja,
      first,
      '160 client sites and one sick call at five',
      `Hi Svenja,

With 160 client sites, someone at Orsen gets a sick call at five in the morning almost every day, and the client notices if nobody shows up at six.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. The open shift goes to everyone nearby who is trained for that building.

How does your team fill those gaps today?`,
      { opened: open }
    );
    w.call(svenja, c.ago(5, '10:10'), 0, 'Call to Svenja Albers', 'No answer. Assistant says mornings before nine are best.', CALL_RESULTS.noAnswer);
    w.story(lead, {
      summary: [
        `No conversation yet, but she opened your email again on ${c.day(open)}.`,
        'Probably cares about sick calls at 160 client sites; not confirmed.',
        'Your last call got no answer. Her assistant suggests mornings before nine.',
      ],
      sentiment: 'medium',
      action: `Call before nine tomorrow, as her assistant suggested, and refer to the email she opened on ${c.day(open)}.`,
      draft: {
        subject: 'who covers the five o\'clock sick call',
        body: `Hi Svenja,

A cleaner who calls in sick at five leaves you about an hour before the client opens the doors. In most companies of your size, one person with a phone and a good memory solves that every morning.

The question I would start with is how many of those calls you get in a week, and how often the building stays uncleaned.

Do you have ten minutes before nine on ${c.weekday(c.workday(1, '08:30'))} to go through one normal morning?`,
        why: `She has opened the first email more than once, most recently on ${c.day(open)}, but never replied. The follow-up stays with the same topic and suggests a time before nine, because her assistant said that is when she can be reached. The interest is a guess based on opens only.`,
      },
      parts: {
        hook: 'Orsen looks after 160 client sites, and every one of them expects someone at six in the morning.',
        pain: 'sick calls at five in the morning that one person has to solve by phone',
        task: 'cover for sick calls',
        topic: 'early-morning sick calls',
        gain: 'an open shift reaches everyone nearby who is trained for that building',
        since: first,
      },
      companyRead: {
        contact_now: true,
        priority: 'high',
        reason_type: 'grounded',
        reason: `Svenja Albers opened your email again on ${c.day(open)}, and her assistant said she is easiest to reach before nine.`,
        opener: 'I wrote to you about sick calls at five in the morning. How many of those does your team get in a normal week?',
      },
    });
  }

  // ----- Linden Row Kindergartens: voicemail today -----
  {
    const co = w.company({
      name: 'Linden Row Kindergartens',
      domain: 'lindenrow.example',
      country: 'Germany',
      city: 'Cologne',
      industry: 'Childcare',
      employees: 520,
      about: '38 kindergartens in and around Cologne. The number of staff per group is set by law.',
    });
    const miriam = w.person(co, 'Miriam Feldkamp', 'Managing Director', '+49 221 4710 156');
    w.person(
      co,
      'Nele Hartwig',
      'Head of HR',
      '+49 221 4710 172',
      'How do you make sure in the morning that every group has the number of staff the law asks for?'
    );
    const lead = w.name('linden', w.lead(miriam, 'attempting', c.ago(16, '09:30')));
    const first = c.ago(16, '09:20');
    const voicemail = c.today(130, 2);
    w.sent(
      miriam,
      first,
      'Staff ratios in 38 kindergartens',
      `Hi Miriam,

When two people call in sick in the same kindergarten, a group may have to stay closed, and parents hear about it at half past seven.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. The minimum per group is a rule in the rota, and floaters from nearby sites get the open shift first.

How do you move people between your 38 kindergartens today?`,
      { opened: c.ago(12, '20:10') }
    );
    w.call(miriam, voicemail, 1, 'Call to Miriam Feldkamp', 'Left a voicemail: asked how they move staff between sites when someone is sick.', CALL_RESULTS.voicemail);
    w.story(lead, {
      summary: [
        'First contact. You left a voicemail today, no reply so far.',
        'Likely concern: groups that must close when the legal staff ratio is not met.',
        `Opened your email of ${c.day(first)} once, in the evening.`,
      ],
      sentiment: 'unknown',
      action: `Send a two-line email that refers to today's voicemail and your question of ${c.day(first)} about moving staff between sites.`,
      draft: {
        subject: 'my voicemail about floaters',
        body: `Hi Miriam,

I left you a short voicemail today. The question behind it: when two people are sick in one kindergarten, how do you find out who could come over from another one?

With 38 sites that is usually possible, but only if someone sees at seven where there is one person to spare.

Would a ten-minute call next week be useful, to go through one morning when a group had to close?`,
        why: 'There has been no reply yet, so the email stays short and continues the voicemail from today. The staff ratio is a legal requirement for every kindergarten, which makes it a safe assumption, but it is still an assumption.',
      },
      parts: {
        hook: 'Linden Row runs 38 kindergartens, and the law sets how many people each group needs.',
        pain: 'groups that have to close because two people are sick on the same day',
        task: 'the morning cover',
        topic: 'moving staff between sites',
        gain: 'the person to spare in one kindergarten is offered to the next one automatically',
        since: first,
      },
      companyRead: {
        contact_now: false,
        priority: 'low',
        reason_type: 'grounded',
        reason: 'You left a voicemail today.',
        opener: 'I left you a voicemail about moving staff between sites.',
      },
    });
  }

  // ----- Whitlow Rail Catering: stuck, but clicked -----
  {
    const co = w.company({
      name: 'Whitlow Rail Catering',
      domain: 'whitlowrail.example',
      country: 'United Kingdom',
      city: 'York',
      industry: 'Catering',
      employees: 390,
      about: 'Food and drinks on long-distance trains. Crews start from five depots.',
    });
    const callum = w.person(co, 'Callum Bryce', 'Head of Onboard Service', '+44 1632 960377');
    w.person(
      co,
      'Joanna Speight',
      'Crew Planning Manager',
      '+44 1632 960378',
      'How much of your week goes into rebuilding crews after a timetable change?'
    );
    const lead = w.name('whitlow', w.lead(callum, 'attempting', c.ago(23, '14:00')));
    const first = c.ago(23, '13:40');
    const click = c.ago(4, '12:25');
    w.sent(
      callum,
      first,
      'Crews when the timetable changes',
      `Hi Callum,

Every timetable change means that crews at five depots have to be rebuilt, and the rest times between two trains have to fit again.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Rest times are checked while the rota is being built.

How long did the last timetable change keep your planners busy?`,
      { opened: c.ago(21, '09:10') }
    );
    w.sent(
      callum,
      c.ago(13, '10:00'),
      'Rest times between two trains',
      `Hi Callum,

One example, because the topic is a bit abstract: a crew gets back to York at 23:10 and is planned for the 06:30. In a spreadsheet nobody sees that until someone complains.

Here is a two-minute video of how such a shift is refused while you plan.

Does that happen at your depots, or have you solved it another way?`,
      { clicked: click }
    );
    w.story(lead, {
      summary: [
        `Silent so far, but watched the video on rest times on ${c.day(click)}.`,
        'Rest times between two trains seem to be the topic that interests him.',
        'No conversation yet, and three weeks in the same stage.',
      ],
      sentiment: 'medium',
      action: `Call Callum about the rest-time video he opened on ${c.day(click)} and ask how the last timetable change went.`,
      draft: {
        subject: 'the 23:10 and the 06:30',
        body: `Hi Callum,

If a crew gets back at 23:10 and is planned for the 06:30, someone at Whitlow has to notice it. My guess is that this someone is Joanna Speight, and that it costs her an evening whenever the timetable changes.

The next change is the right moment to try it another way: one depot, the new timetable, your own crews.

Which of the five depots gives you the most trouble when the times move?`,
        why: `He watched the video about rest times on ${c.day(click)} and has not reacted to anything else, so the email stays with that one example. The question about the depot is easy to answer in one line, which suits someone who reads but does not write back.`,
      },
      parts: {
        hook: 'Whitlow plans train crews from five depots, and every timetable change starts the work again.',
        pain: 'rest times that nobody checks until someone complains',
        task: 'the crew rota',
        topic: 'rest times between two trains',
        gain: 'a shift that breaks a rest time is refused while you plan',
        since: first,
      },
      companyRead: {
        contact_now: true,
        priority: 'medium',
        reason_type: 'grounded',
        reason: `Callum Bryce watched your video on rest times on ${c.day(click)}, his first reaction in three weeks.`,
        opener: 'You had a look at the example with the 23:10 and the 06:30. Does that happen at your depots?',
      },
    });
  }

  // ----- Kestrel Bay Aquariums: demo recorded, no meeting in HubSpot -----
  {
    const co = w.company({
      name: 'Kestrel Bay Aquariums',
      domain: 'kestrelbay.example',
      country: 'Australia',
      city: 'Cairns',
      industry: 'Visitor attractions',
      employees: 310,
      about: 'Five public aquariums on the east coast of Australia, open every day of the year.',
    });
    const liam = w.name('kestrel-liam', w.person(co, 'Liam Corrigan', 'Visitor Operations Manager', '+61 7 5550 0138'));
    const lead = w.name('kestrel', w.lead(liam, 'connected', c.ago(5, '09:00')));
    const first = c.ago(18, '07:40');
    const demo = c.ago(5, '08:00');
    const today = c.today(210, 1);
    w.sent(
      liam,
      first,
      'School holidays at five aquariums',
      `Hi Liam,

In the school holidays your five sites need about twice the front-of-house team, and divers and keepers can't simply be swapped for each other.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Every shift knows which licence it needs.

How do you plan the holiday weeks today?`,
      { opened: c.ago(17, '23:20') }
    );
    w.received(
      liam,
      c.ago(14, '01:30'),
      'Re: School holidays at five aquariums',
      `Hi Nina,

With coffee, mostly. Happy to have a look, early morning your time is best for us.

Liam`
    );
    w.sent(
      liam,
      c.ago(4, '07:30'),
      'Trial with Cairns and Hobart',
      `Hi Liam,

You said the diver licences decide it: if the system never puts someone without a valid licence on a dive, you want it for all five sites.

The trial plan for Cairns and Hobart is attached, four weeks from the first of next month. I need the licence list with expiry dates to set it up.

Can you send me that list by ${c.weekday(c.workday(4, '12:00'))}?`,
      { opened: c.ago(3, '22:15') }
    );
    w.call(liam, today, 6, 'Call with Liam Corrigan', 'He has the trial plan and checks it with the site manager in Hobart. Licence list comes this week.');
    w.story(lead, {
      summary: [
        'Close to a trial. He confirmed today that the licence list comes this week.',
        'Divers without a valid licence must never end up on a dive shift.',
        'The site manager in Hobart still has to agree to the trial plan.',
      ],
      sentiment: 'high',
      action: 'Wait for the licence list this week, then set up Cairns and Hobart; ask about Hobart if nothing has come by the end of the week.',
      draft: {
        subject: 'Cairns and Hobart, next step',
        body: `Hi Liam,

Thanks to the call today I know what is missing: your licence list and a yes from Hobart.

For the list, name, licence type and expiry date are enough. With that I can set up both sites in two days, and your team plans the first holiday week in the system instead of the spreadsheet.

Would it help if I joined a short call with your site manager in Hobart?`,
        why: 'You spoke today, so the email only sums up what is open and offers help with the one person who has not agreed yet. The licence rule was the deciding point in the demo.',
      },
      parts: {
        hook: 'Kestrel Bay runs five aquariums, and some shifts need a licence that most people do not have.',
        pain: 'licences that expire without anyone noticing',
        task: 'the holiday rota',
        topic: 'diver licences in the rota',
        gain: 'nobody without a valid licence can be planned for a dive',
        since: first,
      },
      companyRead: {
        contact_now: false,
        priority: 'low',
        reason_type: 'grounded',
        reason: 'You spoke with Liam today and the next step is agreed.',
        opener: 'Has the licence list come together?',
      },
    });
    w.recording({
      id: 'rec-kestrel-demo',
      title: 'Kestrel Bay Aquariums: product demo',
      at: demo,
      minutes: 38,
      people: [liam],
      colleagues: ['theo.brandvold@tamberwick.example'],
      overview:
        'Liam showed how holiday weeks are planned today, in one spreadsheet per site. Theo Brandvold showed licences as a rule in the rota. Liam wants a trial with Cairns and Hobart if divers without a valid licence can never be assigned. He sends the licence list, Nina sends the trial plan.',
    });
    w.answer('recap', 'rec-kestrel-demo', {
      headline: 'Licence rule convinces Kestrel Bay, trial planned for Cairns and Hobart',
      summary:
        'Liam plans the school holidays in one spreadsheet per site and checks diver licences from memory. Theo showed how a licence becomes a condition for a shift, and Liam tried twice to assign someone whose licence had expired. He said this decides it for him. The other sites follow if Cairns and Hobart work.',
      decisions: ['Trial with Cairns and Hobart, four weeks from the first of next month', 'All five sites follow if the licence rule holds'],
      open_questions: ['Does the site manager in Hobart agree to the trial?', 'Who keeps the expiry dates up to date afterwards?'],
      next_steps: [
        { who: 'me', what: 'Send the trial plan for Cairns and Hobart' },
        { who: 'lead', name: 'Liam', what: 'Send the licence list with expiry dates', due: 'this week' },
        { who: 'team', name: 'Theo', what: 'Set up both sites once the list is there', due: 'within two days' },
      ],
    });
    w.answer('takeaway', 'rec-kestrel-demo', {
      subject: 'Trial with Cairns and Hobart',
      body: `Hi Liam,

You tried twice to put someone with an expired licence on a dive, and it was refused both times. That was the test you had in mind, so the plan is a trial with Cairns and Hobart, four weeks from the first of next month.

If it holds, the other three sites follow. For the start we only need your licence list with the expiry dates.

Can you send me the list by ${c.weekday(c.workday(4, '12:00'))}, so that Theo can set up both sites?`,
    });
    w.answer('slack-update', 'rec-kestrel-demo', {
      headline: 'Update - Kestrel Bay Aquariums',
      body: "Met with Liam, who runs visitor operations for all 5 aquariums. They plan school holidays in one spreadsheet per site and he checks diver licences from memory, which worries him. He tried twice to put someone with an expired licence on a dive and it was refused, and he said that decides it for him: if it holds in Cairns and Hobart, they want it for all 5 sites. Gate is the site manager in Hobart, who hasn't seen it yet. No other tool in play.",
      close: 'Trial plan is out; Liam sends the licence list this week, then Theo sets up both sites',
    });
    w.answer('call-actions', 'rec-kestrel-demo', {
      mine: ['Send the trial plan for Cairns and Hobart'],
      lead: ['Send the licence list with expiry dates this week', 'Get the site manager in Hobart on board'],
      questions: ['Who keeps the expiry dates up to date after the trial?'],
    });
  }

  // ----- Ostermark Bakeries: discovery call this week -----
  {
    const co = w.company({
      name: 'Ostermark Bakeries',
      domain: 'ostermark.example',
      country: 'Germany',
      city: 'Munich',
      industry: 'Bakeries',
      employees: 410,
      about: '32 bakery shops in Bavaria. Shops open at half past five, on Sundays too.',
    });
    const jonas = w.name('ostermark-jonas', w.person(co, 'Jonas Reinhold', 'Head of Retail', '+49 89 99998 143'));
    const lead = w.name('ostermark', w.lead(jonas, 'connected', c.ago(3, '11:15')));
    const first = c.ago(13, '09:05');
    const talk = c.ago(3, '10:30');
    w.sent(
      jonas,
      first,
      'Sunday shifts in 32 shops',
      `Hi Jonas,

32 shops that open at half past five, seven days a week: somebody has to want the Sunday shift, and it should not always be the same person.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Unpopular shifts are counted per person, so they can be shared out fairly.

How do your shop managers settle who works on Sunday?`,
      { opened: c.ago(12, '06:20') }
    );
    w.received(
      jonas,
      c.ago(10, '07:45'),
      'Re: Sunday shifts in 32 shops',
      `Hello Nina,

You have picked our favourite topic. We have lost two people over Sundays this year alone.

Let's talk, half an hour is fine.

Jonas Reinhold`
    );
    w.meeting([jonas], {
      at: talk,
      minutes: 30,
      title: 'Ostermark Bakeries: discovery call',
      body: 'Sunday shifts, sick leave in the shops, current tool. Jonas wants to see how fairness is counted.',
      booked: c.ago(9, '09:00'),
    });
    w.story(lead, {
      summary: [
        `Good first call on ${c.day(talk)}. Jonas offered a demo with two shop managers.`,
        'Two people left this year because of unfair Sunday shifts.',
        'The works council has to agree to any new planning tool.',
      ],
      owe: ['Send dates for a demo with two shop managers', 'Send the one-page summary for the works council'],
      sentiment: 'high',
      action: `Send the demo dates and the page for the works council that you promised on ${c.day(talk)}.`,
      competitors: [
        {
          competitor: 'Spreadsheets',
          context: 'Each shop keeps its own spreadsheet, and Sundays are settled by word of mouth.',
          when: c.iso(talk),
        },
      ],
      draft: {
        subject: 'Sundays, and one page for your works council',
        body: `Hi Jonas,

You said that two people left this year because the Sundays were always theirs. In the demo I would start there: every shop manager sees how many Sundays each person has had, before the next one is given out.

The page for your works council is attached. It says which data we keep, who can see it and what we leave out.

Would ${c.weekday(c.workday(4, '13:00'))} at 13:00 suit you and the two shop managers, after the lunch rush?`,
        why: `You promised two things on ${c.day(talk)}, demo dates and a page for the works council, and this email delivers both. The time after lunch fits shops that open at half past five.`,
      },
      parts: {
        hook: 'Ostermark runs 32 bakery shops that open at half past five, seven days a week.',
        pain: 'Sunday shifts that always land on the same people',
        task: 'the Sunday rota',
        topic: 'fair Sunday shifts',
        gain: 'every manager sees how many Sundays each person has had before giving out the next one',
        since: first,
      },
      companyRead: {
        contact_now: false,
        priority: 'low',
        reason_type: 'grounded',
        reason: 'You spoke only days ago and the demo dates are on your list.',
        opener: 'I promised you dates for the demo.',
      },
    });
    w.recording({
      id: 'rec-ostermark-discovery',
      title: 'Ostermark Bakeries: discovery call',
      at: talk,
      minutes: 31,
      people: [jonas],
      overview:
        'Jonas described Sunday shifts as the main reason people leave: two this year. Every shop has its own spreadsheet. He wants a demo with two shop managers. The works council has to agree, so he needs a page on data and access rights.',
    });
    w.answer('recap', 'rec-ostermark-discovery', {
      headline: 'Sunday shifts cost Ostermark two people this year',
      summary:
        'Jonas is responsible for 32 shops. Every shop plans in its own spreadsheet, and Sundays are settled by word of mouth. Two people left this year because they always got them. He wants fairness that shop managers can see, and suggested a demo with two of them himself. A works council has to agree before anything is introduced.',
      decisions: ['Demo with two shop managers', 'Works council is informed before the demo, not after it'],
      open_questions: ['Which data does the works council want to see first?', 'Can part-time contracts with fixed weekdays be planned as well?'],
      next_steps: [
        { who: 'me', what: 'Send three dates for the demo' },
        { who: 'me', what: 'Send one page on data and access rights for the works council' },
        { who: 'lead', name: 'Jonas', what: 'Pick two shop managers', due: 'before the demo' },
      ],
    });
    w.answer('takeaway', 'rec-ostermark-discovery', {
      subject: 'Sundays, and one page for your works council',
      body: `Hi Jonas,

Two people left this year because the Sundays were always theirs. That is where the demo starts: your shop managers see how many Sundays each person has had before they give out the next one.

You wanted to inform the works council before the demo and not afterwards. The page on data and access rights is attached for that.

Would ${c.weekday(c.workday(4, '13:00'))} at 13:00 suit you and the two shop managers?`,
    });
    w.answer('slack-update', 'rec-ostermark-discovery', {
      headline: 'Update - Ostermark Bakeries',
      body: "Met with Jonas, who is responsible for 32 bakery shops in Bavaria, approx 410 people. Every shop plans in its own spreadsheet and Sundays are settled by word of mouth. He said it straight away: two people left this year because they always got the Sundays, and he wants that visible for shop managers. He proposed the demo himself and brings 2 of them. The gate is the works council, they have to agree before anything goes live and he wants to tell them before the demo, not after. No competitor so far.",
      close: 'Sending 3 dates and the one-pager on data for the works council; Jonas picks the 2 shop managers',
    });
    w.answer('call-actions', 'rec-ostermark-discovery', {
      mine: ['Send three dates for the demo', 'Send one page on data and access rights for the works council'],
      lead: ['Pick two shop managers for the demo', 'Inform the works council'],
      questions: ['Can part-time contracts with fixed weekdays be planned?'],
    });
  }
}
