import type { World } from './world';

/** Accounts with a recent meeting, a customer, and a lost deal. */

export function bramblewood(w: World): void {
  const c = w.clock;
  const co = w.company({
    name: 'Bramblewood Care Homes',
    domain: 'bramblewood.example',
    country: 'United Kingdom',
    city: 'York',
    industry: 'Health care',
    employees: 720,
    about: '11 care homes in Yorkshire. About 640 people work in shifts, day and night.',
    lifecycle: 'opportunity',
  });
  const helen = w.name('bramblewood-helen', w.person(co, 'Helen Ashdown', 'HR Director', '+44 1632 960271'));
  const femi = w.person(co, 'Femi Adeyemi', 'Manager, Ashgrove House', '+44 1632 960274');
  const lead = w.name('bramblewood', w.lead(helen, 'qualified', c.today(200, 3)));

  const first = c.ago(22, '09:30');
  const call = c.ago(15, '11:00');
  const mail = c.ago(14, '10:20');
  const reply = c.ago(9, '16:45');
  const demo = c.ago(1, '10:00');
  const board = c.workday(8, '09:00');
  const back = c.workday(5, '12:00');

  w.sent(
    helen,
    first,
    'Night shifts in 11 care homes',
    `Hi Helen,

A care home can't leave a night shift open. So somebody calls an agency, and the agency knows that you have no choice.

At Tarnwick we make shift-planning software for companies with hourly staff on several sites. Open shifts go to your own people first, across all homes.

Who decides at Bramblewood when an agency is called?`,
    { opened: c.ago(21, '07:30') }
  );
  w.call(
    helen,
    call,
    22,
    'Call with Helen Ashdown',
    'Agency nurses cost about £31,000 a month. Every home plans four weeks ahead on paper. At least one registered nurse per shift is required. Rosterlane was looked at two years ago, too complicated for the care staff. Femi Adeyemi runs Ashgrove House and is her most critical manager. She wants him in the demo.'
  );
  w.sent(
    helen,
    mail,
    'A demo that Femi can take apart',
    `Hi Helen,

You called Femi your most critical manager. Then he should have the keyboard in the demo and not me.

We prepare one week in Ashgrove House: a nurse is missing on Thursday night, and two carers are new.

Would he send us the names of the roles and the qualifications he plans with? Without names of people, please.`,
    { opened: c.ago(13, '08:05') }
  );
  w.received(
    helen,
    reply,
    'Re: A demo that Femi can take apart',
    `Hi Nina,

He laughed, and he is in.

The list of roles is attached. Please keep it to an hour, he has the afternoon shift.

Helen`
  );
  w.meeting([helen, femi], {
    at: demo,
    minutes: 60,
    title: 'Bramblewood Care Homes: product demo',
    body: 'Helen Ashdown and Femi Adeyemi (manager of Ashgrove House). Theo Brandvold from our side. One week in Ashgrove House with a nurse missing on Thursday night.',
    booked: c.ago(8, '09:10'),
  });
  w.note(
    helen,
    c.ago(1, '11:20'),
    `Demo with Helen and Femi went well. Femi filled the Thursday night himself. Helen proposed a pilot in Ashgrove and Millbrook before the board meets on ${c.day(board)}.`
  );
  const deal = w.name(
    'bramblewood-deal',
    w.deal({
      name: 'Bramblewood, 11 care homes',
      stage: 'demo',
      amount: 30_720,
      created: c.ago(15, '12:00'),
      close: c.monthEnd(2),
      people: [helen, femi],
      description: 'Shift planning for 11 care homes, 640 people in shifts. Pilot in two homes first.',
    })
  );

  w.recording({
    id: 'rec-bramblewood-demo',
    title: 'Bramblewood Care Homes: product demo',
    at: demo,
    minutes: 54,
    people: [helen, femi],
    colleagues: ['theo.brandvold@tarnwick.example'],
    overview:
      'Demo with one week from Ashgrove House. Femi filled a missing night shift himself and tried to leave two new carers alone at night, which the system refused. Helen proposed a pilot in two homes before the board meets. Open: the rule for new carers in the first six weeks, and who enters qualifications.',
  });

  w.story(lead, {
    summary: [
      `Demo on ${c.day(demo)} went well. Helen proposed a pilot in two homes herself.`,
      'Agency nurses cost about £31,000 a month, mostly for night shifts.',
      `The board meets on ${c.day(board)}. She needs the pilot plan before that.`,
    ],
    owe: ['Send the pilot plan for Ashgrove and Millbrook', 'Send the page on qualifications that Femi asked for'],
    sentiment: 'high',
    action: `Send the pilot plan for Ashgrove and Millbrook today, so that Helen has it well before the board meeting on ${c.day(board)}.`,
    competitors: [
      {
        competitor: 'Rosterlane',
        context: 'Looked at two years ago. Too complicated for the care staff.',
        when: c.iso(call),
      },
    ],
    draft: {
      subject: 'Pilot plan for Ashgrove and Millbrook',
      body: `Hi Helen,

Femi tried to leave two new carers alone on a night shift, and the system said no. I think that was the moment he stopped looking for the catch.

The plan for the pilot is attached: Ashgrove and Millbrook, four weeks, with the £31,000 for agency nurses as the number we measure against. The page on qualifications for Femi is in there too.

Is ${c.weekday(back)} early enough for your comments, so that the plan is final before the board meets on ${c.day(board)}?`,
      why: `Helen proposed the pilot in the demo on ${c.day(demo)} and needs a plan for the board on ${c.day(board)}. The email delivers what was promised, ties the pilot to the agency costs she named on ${c.day(call)}, and asks for one date.`,
    },
    parts: {
      hook: 'Bramblewood runs 11 care homes, and no night shift can stay open.',
      pain: 'agency nurses who are called because nobody sees who else is free',
      task: 'the night rota',
      topic: 'the pilot in Ashgrove and Millbrook',
      gain: 'an open night shift goes to your own nurses in all 11 homes first',
      since: first,
    },
  });

  w.answer('recap', 'rec-bramblewood-demo', {
    headline: 'Helen wants a pilot in two homes before the board meets',
    summary: `Theo showed one week in Ashgrove House with a nurse missing on Thursday night. Femi, who plans that home, took over the keyboard and filled the gap with a nurse from Millbrook. He then tried to leave two new carers alone at night, and the system refused. Helen named £31,000 a month for agency nurses as the number that counts, and proposed a pilot in two homes before the board meets on ${c.day(board)}.`,
    decisions: [
      'Four-week pilot in Ashgrove House and Millbrook',
      'Success is measured by the monthly cost of agency nurses',
      'Femi is responsible for the pilot in both homes',
    ],
    open_questions: [
      'How long do new carers count as new: six weeks, or until their training is signed off?',
      'Who enters qualifications, HR or each home?',
      'Does the board need a price for all 11 homes, or only for the pilot?',
    ],
    next_steps: [
      { who: 'me', what: 'Send the pilot plan with dates and the measure for success', due: c.weekday(c.workday(1, '12:00')) },
      { who: 'team', name: 'Theo', what: 'Set up the rule for new carers and test it with Femi\'s roles', due: 'before the pilot starts' },
      { who: 'lead', name: 'Femi', what: 'Send the list of qualifications for Millbrook', due: c.weekday(back) },
      { who: 'lead', name: 'Helen', what: 'Put the pilot on the agenda of the board meeting', due: c.day(board) },
      { who: 'shared', what: 'Short call after the board meeting to agree the start date' },
    ],
  });
  w.answer('takeaway', 'rec-bramblewood-demo', {
    subject: 'Pilot in Ashgrove and Millbrook',
    body: `Hi Helen,

Femi filled the Thursday night with a nurse from Millbrook, and then tried to leave two new carers alone on a night shift. The system refused. After that you suggested the pilot, and I think the timing is right.

We measure it by one number, the £31,000 you spend on agency nurses each month. The plan for four weeks in both homes is attached.

Can you and Femi send me your comments by ${c.weekday(back)}, so that it is final before the board meets on ${c.day(board)}?`,
  });
  w.answer('slack-update', 'rec-bramblewood-demo', {
    headline: 'Update - Bramblewood Care Homes',
    body: "Met with Helen, HR director for 11 care homes and 640 shift staff, and Femi, who runs Ashgrove House and was brought in as the critic. Helen proposed a pilot in two homes herself. Femi took the keyboard, filled a missing night nurse from another home, then tried to leave two new carers alone at night and it was refused. He's on our side now. Agency nurses cost them approx £31k a month and that's the number they'll judge us by. They plan on paper; Rosterlane was too complicated for the carers two years ago. Gate is timing, the board meets in about two weeks.",
    close: `Pilot plan goes to Helen on ${c.weekday(c.workday(1, '12:00'))}; Theo sets up the rule for new carers; Helen takes it to the board`,
  });
  w.answer('call-actions', 'rec-bramblewood-demo', {
    mine: ['Send the pilot plan with dates and the measure for success', 'Send the page on qualifications to Femi'],
    lead: ['Send the list of qualifications for Millbrook', 'Put the pilot on the agenda of the board meeting'],
    questions: ['How long do new carers count as new?', 'Who enters qualifications, HR or each home?'],
  });

  w.answer('deal-review', deal.id, {
    headline: `Helen proposed the pilot herself. Everything now depends on the board meeting on ${c.day(board)}.`,
    timeline_read: [
      { date: c.iso(call), source: 'call', one_liner: 'Agency nurses cost about £31,000 a month.', read: 'A clear number in the first call. It can carry the whole business case.' },
      { date: c.iso(reply), source: 'email', one_liner: 'Helen brings her most critical manager into the demo.', read: 'She tests you on the hardest person first. That is a sign of serious interest.' },
      { date: c.iso(demo), source: 'meeting_transcript', one_liner: 'Femi fills the night shift himself, Helen proposes a pilot.', read: 'The critic is convinced, and the next step came from the customer.' },
    ],
    stage_position: {
      stage_label: 'Sales pipeline · Demo done',
      typical_motion: 'After a demo the customer should name a test or ask for an offer. Helen did the first within the hour.',
      pacing: `The deal is ${c.daysSince(c.ago(15, '12:00'))} days old and already at a pilot. That is fast for 11 homes.`,
    },
    stakeholder_map: [
      { name: 'Helen Ashdown', role: 'HR Director', email: 'helen.ashdown@bramblewood.example', category: 'champion', presence: 'In every conversation. Takes the pilot to the board.' },
      { name: 'Femi Adeyemi', role: 'Manager, Ashgrove House', email: 'femi.adeyemi@bramblewood.example', category: 'supporter', presence: `In the demo on ${c.day(demo)}, first as a critic. Runs the pilot.` },
      { name: 'The board', role: 'Decides on the pilot', email: null, category: 'decision_maker', presence: 'Not in any conversation so far. No names known.' },
    ],
    positive_signals: [
      { date: c.iso(demo), what: 'The pilot was Helen\'s idea.', read: 'She has a reason to defend it in front of the board.' },
      { date: c.iso(demo), what: 'Femi took over the keyboard.', read: 'The person who has to work with it every day has tried it and wants it.' },
    ],
    friction_signals: [
      { date: c.iso(demo), what: 'The board decides, and nobody on it has been named.', read: 'Decision-maker missing. Helen has to explain it alone unless you give her something to show.' },
    ],
    outstanding_threads: ['How long do new carers count as new?', 'Does the board need a price for all 11 homes?'],
    next_steps: [
      { title: 'Send the pilot plan', detail: 'Two homes, four weeks, agency costs as the measure. One page that Helen can put in front of the board.', when: 'today', priority: 'now' },
      { title: 'Ask who sits on the board', detail: 'Ask Helen who usually has the first question, and about what.', when: 'in the same email', priority: 'now' },
      { title: 'Settle the rule for new carers', detail: 'Theo and Femi agree on six weeks or signed-off training, before the pilot starts.', when: 'this week', priority: 'soon' },
      { title: 'Book the call after the board meeting', detail: `Fix a date with Helen now, for the day after ${c.day(board)}.`, when: 'this week', priority: 'soon' },
    ],
    risks: ['The board postpones the topic because the plan arrives too late.', 'A price for 11 homes comes up in the meeting and nobody has one ready.'],
  });
}

export function juniperLane(w: World): void {
  const c = w.clock;
  const co = w.company({
    name: 'Juniper Lane Fitness',
    domain: 'juniperlane.example',
    country: 'United States',
    city: 'Austin',
    industry: 'Sports and leisure',
    employees: 780,
    about: '22 fitness studios in Texas. About 700 trainers and front-desk staff, most of them part-time.',
    lifecycle: 'opportunity',
  });
  const tasha = w.person(co, 'Tasha Rowland', 'VP Studio Operations', '+1 512 555 0172');
  const marguerite = w.person(co, 'Marguerite Sloane', 'CFO', '+1 512 555 0175');
  const lead = w.name('juniper', w.lead(tasha, 'qualified', c.ago(12, '17:00')));
  const first = c.ago(20, '16:20');
  const intro = c.ago(12, '16:00');
  const mail = c.ago(8, '16:30');
  const open = c.ago(4, '19:10');
  const rest = c.day(c.monthEnd(1));
  w.sent(
    tasha,
    first,
    'Substitutes for 22 studios',
    `Hi Tasha,

A class without a trainer is cancelled an hour before it starts, and 20 members remember it. With 22 studios that must happen every week.

At Tarnwick we make shift-planning software for companies with hourly staff on several sites. A substitute with the right certificate is found in minutes.

Who looks for substitutes at Juniper Lane today?`,
    { opened: c.ago(19, '14:15') }
  );
  w.received(
    tasha,
    c.ago(17, '18:05'),
    'Re: Substitutes for 22 studios',
    `Hi Nina,

I do, on my way home, by text message. So yes, let's talk.

Tasha`
  );
  w.meeting([tasha], {
    at: intro,
    minutes: 30,
    title: 'Juniper Lane Fitness: intro',
    body: `About 14 classes a week are cancelled. Trainers have certificates per class type. Marguerite Sloane (CFO) has to agree. Their current tool runs until ${rest}.`,
    booked: c.ago(16, '16:00'),
  });
  w.sent(
    tasha,
    mail,
    '14 cancelled classes a week',
    `Hi Tasha,

14 cancelled classes a week, about 20 members each: that is 280 people who came for nothing. I would show Marguerite that number before any price.

The two-page example for a chain of your size is attached.

Would you like to see it with three of your own studios?`,
    { clicked: open }
  );
  const deal = w.deal({
    name: 'Juniper Lane Fitness, 22 studios',
    stage: 'discovery',
    amount: 33_600,
    created: c.ago(12, '17:00'),
    close: c.monthEnd(3),
    people: [tasha, marguerite],
    description: 'Shift planning and substitutes for 22 studios, about 700 people.',
  });
  w.story(lead, {
    summary: [
      `Interested. Opened your example for a chain of her size on ${c.day(open)}.`,
      '14 classes a week are cancelled because no substitute is found in time.',
      'Marguerite Sloane (CFO) has to agree and has not been involved yet.',
    ],
    sentiment: 'medium',
    action: `Call Tasha: she opened the example on ${c.day(open)}, and the next step is a session with three of her studios.`,
    draft: {
      subject: 'three studios as a test case',
      body: `Hi Tasha,

280 members a week who come for a cancelled class: I would like to check that number with you before we show it to Marguerite.

Three studios are enough. If you send me last week's cancellations, I will show you which of them a substitute from another studio could have saved.

Which three would you take?`,
      why: `She opened the example on ${c.day(open)} but has not replied. The email turns the number from the call on ${c.day(intro)} into a small task and prepares the talk with the CFO.`,
    },
    parts: {
      hook: 'Juniper Lane runs 22 studios, and a class without a trainer is cancelled an hour before it starts.',
      pain: 'substitutes who are found by text message, or not at all',
      task: 'finding substitutes',
      topic: 'the 14 cancelled classes a week',
      gain: 'a substitute with the right certificate is asked automatically',
      since: first,
    },
  });
  w.answer('deal-review', deal.id, {
    headline: 'Good start with Tasha, but the CFO does not know about it yet.',
    timeline_read: [
      { date: c.iso(c.ago(17, '18:05')), source: 'email', one_liner: '"I do, on my way home, by text message."', read: 'She is affected herself. That makes her a strong ally.' },
      { date: c.iso(intro), source: 'meeting', one_liner: 'Intro call. 14 classes a week are cancelled.', read: 'A number that a CFO understands, if it is confirmed.' },
      { date: c.iso(open), source: 'email', one_liner: 'She opened the two-page example.', read: 'Still interested, but the next step is not agreed.' },
    ],
    stage_position: {
      stage_label: 'Sales pipeline · Discovery',
      typical_motion: 'In discovery the problem, the people involved and the date become clear. The problem is clear, the people only in part.',
      pacing: `${c.daysSince(c.ago(12, '17:00'))} days old. Normal, but ${c.daysSince(mail)} days have passed since your last email without an answer.`,
    },
    stakeholder_map: [
      { name: 'Tasha Rowland', role: 'VP Studio Operations', email: 'tasha.rowland@juniperlane.example', category: 'champion', presence: 'Reply by email and the intro call.' },
      { name: 'Marguerite Sloane', role: 'CFO', email: 'marguerite.sloane@juniperlane.example', category: 'decision_maker', presence: 'Named in the intro call. No contact so far.' },
    ],
    positive_signals: [{ date: c.iso(intro), what: `The contract for their current tool ends on ${rest}.`, read: 'There is a date by which something has to be decided.' }],
    friction_signals: [{ date: c.iso(mail), what: 'No reply to the example.', read: 'It was opened, so the topic is alive. What is missing is a concrete next step.' }],
    outstanding_threads: ['Is the number of 14 cancelled classes right for all 22 studios?'],
    next_steps: [
      { title: 'Call Tasha about three studios', detail: 'Ask for last week\'s cancellations in three studios and offer to go through them together.', when: 'today', priority: 'now' },
      { title: 'Prepare one page for Marguerite', detail: 'Cancelled classes, members affected, what a substitute costs. No product description.', when: 'after the call', priority: 'soon' },
    ],
    risks: ['The current contract is extended because nobody involves the CFO in time.'],
  });
}

export function closedDeals(w: World): void {
  const c = w.clock;

  // ----- Cobbler & Rye: a customer -----
  {
    const co = w.company({
      name: 'Cobbler & Rye',
      domain: 'cobblerandrye.example',
      country: 'United Kingdom',
      city: 'London',
      industry: 'Restaurants and cafes',
      employees: 640,
      about: '24 cafes in London and the south-east. Customer since last year.',
      lifecycle: 'customer',
    });
    const orla = w.person(co, 'Orla Fenwick', 'Head of Operations', '+44 20 7946 0133');
    const won = c.ago(262, '15:00');
    const review = c.ago(39, '10:00');
    w.call(orla, c.ago(330, '10:00'), 25, 'Call with Orla Fenwick', 'Unplanned overtime is the problem. 24 cafes, about 600 people.');
    w.meeting([orla], {
      at: c.ago(305, '10:00'),
      minutes: 60,
      title: 'Cobbler & Rye: product demo',
      body: 'Orla and two cafe managers. They want to start with six cafes.',
      booked: c.ago(312, '10:00'),
    });
    w.note(orla, won, 'Contract signed for all 24 cafes.');
    w.meeting([orla], {
      at: review,
      minutes: 45,
      title: 'Cobbler & Rye: half-year review',
      body: 'Unplanned overtime is down by 18% after six months. Orla agrees to be named as a reference. Two new cafes open next quarter.',
      booked: c.ago(50, '10:00'),
    });
    const deal = w.deal({
      name: 'Cobbler & Rye, 24 cafes',
      stage: 'won',
      amount: 28_800,
      created: c.ago(330, '11:00'),
      close: won,
      people: [orla],
      wonReason: 'Unplanned overtime. The trial in six cafes convinced the managers.',
    });
    w.story(co, {
      summary: [
        `Customer since ${c.month(won)}, with all 24 cafes.`,
        'Unplanned overtime is down by 18% after six months.',
        'Two new cafes open next quarter and should start with the app.',
      ],
      sentiment: 'high',
      action: 'Ask Orla when the two new cafes open, and whether she knows someone who has the same problem.',
      draft: {
        subject: 'the two new cafes',
        body: `Hi Orla,

Two new cafes next quarter: if they start with the app on their first day, nobody has to learn anything twice.

When does the first one open?`,
        why: 'A short question that keeps the contact alive and prepares the extension.',
      },
      parts: {
        hook: 'Cobbler & Rye runs 24 cafes, and two more open next quarter.',
        pain: 'unplanned overtime',
        task: 'the cafe rota',
        topic: 'the two new cafes',
        gain: 'a new cafe starts with the app from its first day',
        since: c.ago(330, '10:00'),
      },
    });
    w.answer('deal-review', deal.id, {
      headline: 'Won after a trial in six cafes. Two new cafes and a reference are the next chances.',
      timeline_read: [
        { date: c.iso(c.ago(330, '10:00')), source: 'call', one_liner: 'Orla names unplanned overtime as the problem.', read: 'One problem, one number, one person in charge.' },
        { date: c.iso(c.ago(305, '10:00')), source: 'meeting', one_liner: 'Demo with two cafe managers in the room.', read: 'The later users were there from the start.' },
        { date: c.iso(won), source: 'stage_change', one_liner: 'Contract for all 24 cafes.', read: 'Ten weeks from first call to signature.' },
        { date: c.iso(review), source: 'meeting', one_liner: '18% less unplanned overtime after six months.', read: 'A result that she allows you to use.' },
      ],
      stage_position: {
        stage_label: 'Sales pipeline · Closed won',
        typical_motion: 'After signing, the first months decide whether a customer grows. This one has a measured result.',
        pacing: 'Closed within ten weeks, with a trial in between.',
      },
      stakeholder_map: [
        { name: 'Orla Fenwick', role: 'Head of Operations', email: 'orla.fenwick@cobblerandrye.example', category: 'champion', presence: 'In every conversation, before and after signing.' },
      ],
      positive_signals: [
        { date: c.iso(review), what: 'Unplanned overtime is down by 18%.', read: 'The strongest proof point you have.' },
        { date: c.iso(review), what: 'Two new cafes open next quarter.', read: 'They can start with the app from the first day.' },
      ],
      friction_signals: [],
      outstanding_threads: ['When exactly do the two new cafes open?'],
      next_steps: [
        { title: 'Ask for an introduction', detail: 'Orla knows other operators of her size. Ask her for one name, with the half-year result as the reason.', when: 'this month', priority: 'soon' },
        { title: 'Add the two new cafes', detail: 'Send Orla the short amendment six weeks before the first opening.', when: 'as soon as the date is known', priority: 'later' },
      ],
      risks: [],
    });
  }

  // ----- Penrillion Theatres: lost -----
  {
    const co = w.company({
      name: 'Penrillion Theatres',
      domain: 'penrillion.example',
      country: 'United Kingdom',
      city: 'Plymouth',
      industry: 'Culture and events',
      employees: 430,
      about: 'Seven theatres in the south-west of England.',
    });
    const gareth = w.person(co, 'Gareth Penhale', 'General Manager', '+44 1632 960918');
    const lost = c.ago(121, '15:30');
    const lead = w.name('penrillion', w.lead(gareth, 'unqualified', lost));
    const first = c.ago(214, '10:00');
    const demo = c.ago(196, '14:00');
    const offer = c.ago(170, '11:00');
    w.call(gareth, first, 20, 'Call with Gareth Penhale', 'Front-of-house staff per show, seven theatres. Ticketing system decides how many people are needed.');
    w.meeting([gareth], {
      at: demo,
      minutes: 45,
      title: 'Penrillion Theatres: product demo',
      body: 'Gareth liked the open shifts. He asked twice about a link to the ticketing system.',
      booked: c.ago(203, '10:00'),
    });
    w.sent(
      gareth,
      offer,
      'Offer for seven theatres',
      `Hi Gareth,

Here is the offer for seven theatres: £19,200 for the first year.

The link to your ticketing system is planned, but it is not part of this version. Until then your team can upload the numbers per show as a file.

Does that work for the start of the season?`,
      { opened: c.ago(169, '09:00') }
    );
    w.received(
      gareth,
      lost,
      'Re: Offer for seven theatres',
      `Hi Nina,

We have decided for Dutyloop. Our ticketing supplier offers it as a package, and the numbers per show arrive by themselves.

Thanks for your time. You were the better demo, for what it's worth.

Gareth`
    );
    const deal = w.deal({
      name: 'Penrillion Theatres, seven sites',
      stage: 'lost',
      amount: 19_200,
      created: c.ago(214, '11:00'),
      close: lost,
      people: [gareth],
      lostReason: 'Chose Dutyloop, sold as a package by their ticketing supplier.',
    });
    w.story(lead, {
      summary: [
        `Lost on ${c.day(lost)}. They chose Dutyloop.`,
        'The link to the ticketing system decided it, not the product itself.',
        'Gareth called yours the better demo.',
      ],
      sentiment: 'low',
      action: 'Leave it closed for now, and get in touch once the link to ticketing systems is available.',
      competitors: [
        { competitor: 'Dutyloop', context: 'Sold as a package by their ticketing supplier. The numbers per show arrive automatically.', when: c.iso(lost) },
      ],
      draft: {
        subject: 'one question about your decision',
        body: `Hi Gareth,

You wrote that the link to your ticketing system decided it. That was fair, and we have taken it up.

I would like to learn one thing from it. When you compared the two, was the link a must from the beginning, or did it become one when your supplier offered the package?

One line is enough. And if anything changes with the package next season, would you let me know?`,
        why: `The deal was lost on ${c.day(lost)} for one clear reason. The email asks about it without trying to reopen the decision.`,
      },
      parts: {
        hook: 'Penrillion runs seven theatres, and every show needs a different number of people.',
        pain: 'staff numbers that follow the ticket sales',
        task: 'the front-of-house rota',
        topic: 'the link to your ticketing system',
        gain: 'the number of people follows the ticket sales',
        since: first,
      },
    });
    w.answer('deal-review', deal.id, {
      headline: 'Lost to a package. The link to the ticketing system was named twice and not taken seriously enough.',
      timeline_read: [
        { date: c.iso(first), source: 'call', one_liner: 'The ticketing system decides how many people are needed.', read: 'The deciding requirement came up in the first call.' },
        { date: c.iso(demo), source: 'meeting', one_liner: 'Gareth asks twice about the link to the ticketing system.', read: 'A question that is asked twice is a condition.' },
        { date: c.iso(offer), source: 'email', one_liner: 'Offer without the link, with a file upload instead.', read: 'From here on the offer competed with a package that had solved it.' },
        { date: c.iso(lost), source: 'email', one_liner: 'Decision for Dutyloop.', read: 'Friendly and clear, with the reason in the first sentence.' },
      ],
      stage_position: {
        stage_label: 'Sales pipeline · Closed lost',
        typical_motion: 'A lost deal is worth one question about the reason. Here the reason is already known.',
        pacing: 'Three months from first call to decision. Seven weeks passed between the offer and the answer.',
      },
      stakeholder_map: [
        { name: 'Gareth Penhale', role: 'General Manager', email: 'gareth.penhale@penrillion.example', category: 'decision_maker', presence: 'The only contact in the whole deal.' },
      ],
      positive_signals: [{ date: c.iso(lost), what: '"You were the better demo, for what it\'s worth."', read: 'The door is open if the package disappoints.' }],
      friction_signals: [
        { date: c.iso(demo), what: 'The missing link to the ticketing system.', read: 'The practical blocker that nobody owned.' },
        { date: c.iso(offer), what: 'Seven weeks of silence after the offer.', read: 'In that time the supplier made its package.' },
      ],
      outstanding_threads: [],
      next_steps: [
        { title: 'Ask one question about the decision', detail: 'Was the link a must from the start, or only once the package was on the table? One line by email.', when: 'this week', priority: 'soon' },
        { title: 'Come back when the link exists', detail: 'Tell Gareth when ticketing systems can be connected, with a date and no pitch.', when: 'when it is released', priority: 'later' },
      ],
      risks: [],
      could_have_been_done: [
        'After the second question about the link, ask what happens without it. That would have shown that it was a condition.',
        'Speak to the ticketing supplier before the offer went out.',
        'Call after one week without an answer, instead of waiting for seven.',
      ],
    });
  }
}
