import type { World } from './world';

/** Accounts with a meeting coming up. The Quillstone demo is always the next one. */

export function quillstone(w: World): void {
  const c = w.clock;
  const co = w.company({
    name: 'Quillstone Hotels',
    domain: 'quillstone.example',
    country: 'United Kingdom',
    city: 'Bath',
    industry: 'Hotels',
    employees: 1100,
    about: '14 city and country hotels in England and Wales. About 900 people are paid by the hour.',
    lifecycle: 'opportunity',
  });
  const amelia = w.person(co, 'Amelia Thornbury', 'Head of Operations', '+44 1632 960214');
  const conrad = w.person(co, 'Conrad Whitlam', 'Finance Director', '+44 1632 960215');
  const lead = w.name('quillstone', w.lead(amelia, 'qualified', c.ago(8, '09:40')));

  const first = c.ago(17, '09:15');
  const call = c.ago(9, '14:00');
  const recapMail = c.ago(8, '09:20');
  const question = c.ago(5, '16:10');
  const answer = c.ago(4, '10:05');
  const demo = c.nextMeeting();

  w.sent(
    amelia,
    first,
    'Housekeeping rotas in 14 hotels',
    `Hi Amelia,

How many housekeepers a hotel needs depends on tonight's bookings, but the rota was written ten days ago. With 14 hotels, someone is overstaffed and someone is short almost every day.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Planners save 6 hours a week on average.

How do your hotels adjust the rota when occupancy changes?`,
    { opened: c.ago(16, '20:30') }
  );
  w.received(
    amelia,
    c.ago(15, '11:40'),
    'Re: Housekeeping rotas in 14 hotels',
    `Hi Nina,

They mostly don't. They call an agency, and I see the bill six weeks later.

Happy to talk. Next week works, afternoons.

Amelia`
  );
  w.meeting([amelia], {
    at: call,
    minutes: 30,
    title: 'Quillstone Hotels: first call',
    body: 'Current planning, agency costs, last year\'s test with another tool.',
    booked: c.ago(14, '10:00'),
  });
  w.sent(
    amelia,
    recapMail,
    'York on a full Saturday',
    `Hi Amelia,

Agency staff cost you about £46,000 a month, and you hear about it when the month is over. That is the number I would like to work on in the demo.

If you send me the York rota for one busy Saturday, we show you your own hotel and not an example.

Which day would you pick?`,
    { opened: c.ago(7, '08:10') }
  );
  w.received(
    amelia,
    question,
    'Re: York on a full Saturday',
    `Hi Nina,

York is attached, a Saturday with 96% occupancy. Two things I want to see:

1. It is seven in the morning and three housekeepers have called in sick. What happens?
2. Where do I see agency shifts, and can I see them before the month is over?

Conrad, our finance director, joins for the last 20 minutes. He will compare your price with the agency bill. And he will bring up last year's test with Dutyloop. Only the managers used the app, housekeeping never opened it.

Amelia`
  );
  w.sent(
    amelia,
    answer,
    'Re: York on a full Saturday',
    `Hi Amelia,

Thank you, York is in the system. Theo Brandvold joins me, and we start at seven in the morning with your three sick calls. After that you see the agency hours per hotel, day by day.

For Conrad we have the price for 900 people next to your agency costs.

Would you like someone from housekeeping to join, so that we hear what would make them open the app?`,
    { opened: c.ago(3, '17:25') }
  );
  const deal = w.deal({
    name: 'Quillstone Hotels, 14 hotels',
    stage: 'discovery',
    amount: 43_200,
    created: c.ago(8, '09:45'),
    close: c.monthEnd(2),
    people: [amelia, conrad],
    description: 'Shift planning for 14 hotels, about 900 hourly staff.',
  });

  const meeting = w.name(
    'quillstone-demo',
    w.meeting([amelia, conrad], {
      at: demo,
      minutes: 60,
      title: 'Quillstone Hotels: product demo',
      body: 'With Amelia Thornbury and, for the last 20 minutes, Conrad Whitlam (finance). Theo Brandvold shows the York hotel on a full Saturday: three sick calls at seven, then agency hours.',
      booked: c.ago(8, '15:00'),
    })
  );

  w.recording({
    id: 'rec-quillstone-first',
    title: 'Quillstone Hotels: first call',
    at: call,
    minutes: 29,
    people: [amelia],
    overview:
      'Amelia is responsible for operations in 14 hotels. Every hotel plans in its own spreadsheet. Agency staff cost about £46,000 a month, visible only after the month has closed. A test with Dutyloop in two hotels ended last year because housekeeping did not use the app. Amelia asked for a demo with real data from York.',
  });

  w.story(lead, {
    summary: [
      `Demo booked for ${c.day(demo)}, with finance joining for the last 20 minutes.`,
      'Agency staff cost about £46,000 a month, seen only once the month is over.',
      'Doubt from last year: housekeeping never opened the Dutyloop app.',
    ],
    owe: ['Show the York rota with three sick calls at seven', 'Have the price for 900 people ready for Conrad Whitlam'],
    sentiment: 'high',
    action: `Prepare the York Saturday with Theo and have the price for 900 people ready before the demo on ${c.day(demo)}.`,
    competitors: [
      {
        competitor: 'Dutyloop',
        context: 'Tested in two hotels last year. Only the managers used the app, housekeeping never opened it.',
        when: c.iso(question),
      },
    ],
    draft: {
      subject: 'York at seven in the morning',
      body: `Hi Amelia,

Everything is ready for ${c.weekday(demo)} at ${c.time(demo)}. We start with your York hotel at seven in the morning, three housekeepers missing and 96% occupancy.

One request: last year's test failed because housekeeping never opened the app. Ten minutes with someone from that team would tell us more than any slide.

Could the head housekeeper from York join for the first half?`,
      why: `The demo on ${c.day(demo)} is confirmed, so the email only adds the one thing that decided last year's test: whether housekeeping uses the app. Amelia raised it herself on ${c.day(question)}.`,
    },
    parts: {
      hook: 'Quillstone runs 14 hotels, and the rota is written ten days before anyone knows how full they are.',
      pain: 'agency costs that you see only when the month is over',
      task: 'the housekeeping rota',
      topic: 'sick calls and agency shifts in York',
      gain: 'you see agency hours per hotel on the day they happen',
      since: first,
    },
  });

  // ----- Brief and preparation -----

  w.answer('brief', meeting.id, {
    talking_points: [
      'Start in York at seven in the morning: 96% occupancy, three housekeepers off sick. Amelia sent this rota and asked for exactly this case.',
      `Agency shifts per hotel, day by day. She asked for it on ${c.day(question)}, because today she sees about £46,000 a month only after the month has closed.`,
      'The app from a housekeeper\'s point of view. In last year\'s test only the managers used it.',
      'Price for Conrad Whitlam: £3,600 a month for 900 people, next to £46,000 for agencies.',
      'A small start: two hotels, live in four weeks.',
    ],
    latest_concerns: [
      'Will housekeeping open the app this time?',
      'How does the price compare with the agency bill? Conrad will ask.',
    ],
    agenda_suggestion:
      'Short introduction with Theo, the York Saturday with three sick calls, the app as a housekeeper sees it, agency hours per hotel, price with Conrad, start date for two hotels',
  });
  w.answer('prep-agenda', meeting.id, {
    agenda: [
      {
        duration_min: 5,
        phase: 'Open',
        goal: 'Amelia confirms that sick calls and agency costs are still the two things she wants to see.',
        talking_points: [
          'Introduce Theo Brandvold, who has loaded the York rota.',
          'Ask whether someone from housekeeping could join.',
        ],
      },
      {
        duration_min: 10,
        phase: 'York today',
        goal: 'Hear in her words what a morning with three sick calls costs.',
        talking_points: [
          'Who gets the call at seven, and whom do they ring first?',
          'How often does it end with an agency?',
          'What happened in York on the Saturday she sent?',
        ],
      },
      {
        duration_min: 20,
        phase: 'Demo: seven in the morning',
        goal: 'She sees the three gaps closed without an agency.',
        talking_points: [
          'Three sick calls arrive in the app, and the open shifts go to everyone who is free and trained.',
          'Show the same shift on a housekeeper\'s phone, in Polish and Portuguese.',
          'Dutyloop failed at this point last year, so let Amelia click herself.',
        ],
      },
      {
        duration_min: 15,
        phase: 'Agency hours and price, with Conrad',
        goal: 'Conrad sees agency hours per hotel and can compare them with the price.',
        talking_points: [
          'Agency hours for all 14 hotels on one screen, updated daily.',
          '£3,600 a month for 900 people, next to £46,000 for agencies.',
          'Ask him which figure he would need for a decision.',
        ],
      },
      {
        duration_min: 10,
        phase: 'Next step',
        goal: 'Two hotels and a start date are agreed.',
        talking_points: [
          'Suggest York and one hotel that was not part of last year\'s test.',
          'Agree who from housekeeping takes part from the first day.',
        ],
      },
    ],
  });
  w.answer('prep-account', meeting.id, {
    account_brief: {
      company_overview:
        'Quillstone Hotels runs 14 hotels in England and Wales, most of them between 50 and 110 rooms, and employs about 1,100 people. It is family-owned and earns most of its revenue from weekend stays and weddings.',
      recent_signals: [
        {
          headline: 'Two more hotels planned in Wales',
          date: c.iso(c.ago(38, '09:00')),
          relevance: 'Sixteen hotels instead of 14. A tool that works in York has to be ready for two new teams.',
          url: 'https://www.quillstone.example/news/two-new-hotels',
        },
        {
          headline: 'Housekeeping jobs advertised in nine of 14 hotels',
          date: c.iso(c.ago(12, '09:00')),
          relevance: 'Fits what Amelia said about agency staff. The gaps are not limited to York.',
          url: 'https://www.quillstone.example/careers',
        },
        {
          headline: 'Conrad Whitlam became finance director this year',
          date: c.iso(c.ago(190, '09:00')),
          relevance: 'He did not decide on last year\'s test, so he may judge the topic afresh.',
          url: 'https://www.quillstone.example/about/team',
        },
      ],
    },
  });
  w.answer('prep-competitors', meeting.id, {
    competitor_intel: [
      {
        competitor: 'Dutyloop',
        first_mentioned: c.iso(call),
        context:
          'Tested in York and Bath last year for three months. Managers liked the forecast, housekeeping never opened the app, and the test was stopped.',
        our_angle:
          'Tamberwick is built around what staff do on their phones: swap shifts, report sick, take an open shift. Show that part first and let Amelia try it.',
      },
      {
        competitor: 'Spreadsheets',
        first_mentioned: c.iso(call),
        context: 'Every hotel has its own file, and head office sees cost only after the month has closed.',
        our_angle: 'Cover, overtime and labour cost of all 14 hotels on one screen, updated daily.',
      },
    ],
  });
  w.answer('prep-similar', meeting.id, {
    similar_past_meetings: [
      {
        title: 'Ellerwick Care Homes: product demo',
        date: c.iso(c.ago(1, '10:00')),
        attendees: ['Helen Ashdown', 'Femi Adeyemi', 'Theo Brandvold'],
        key_takeaways: [
          'The manager who does the planning asked the best questions, not head office.',
          'One real case from their own week was worth more than the tour of all functions.',
        ],
        what_worked: 'Letting the customer operate the system. She filled a gap herself and proposed the pilot right after.',
      },
      {
        title: 'Kestrel Bay Aquariums: product demo',
        date: c.iso(c.ago(5, '08:00')),
        attendees: ['Liam Corrigan', 'Theo Brandvold'],
        key_takeaways: [
          'He tried to break the most important rule, twice, before he believed it.',
          'The question who keeps the data up to date came at the very end.',
        ],
        what_worked: 'Starting with the one rule that decides for him, and leaving out the rest.',
      },
    ],
  });
  w.answer('prep-questions', meeting.id, {
    open_questions: [
      'On the Saturday you sent from York, how many of the gaps were filled by the agency, and what did that day cost?',
      'What would have had to be different last year for housekeeping to open the app?',
      'Conrad, below which agency figure per month would you call a pilot a success?',
      'Who decides whether two hotels can start next month, and who could stop it?',
      'What happens to the two new hotels in Wales if nothing changes until they open?',
    ],
  });

  w.answer('deal-review', deal.id, {
    headline: `Finance joins the demo on ${c.day(demo)}, two weeks after the first call. What decides it is whether housekeeping will use the app.`,
    timeline_read: [
      {
        date: c.iso(c.ago(15, '11:40')),
        source: 'email',
        one_liner: '"They call an agency, and I see the bill six weeks later."',
        read: 'She named the problem herself, in her first reply.',
      },
      {
        date: c.iso(call),
        source: 'meeting_transcript',
        one_liner: 'First call. About £46,000 a month for agency staff.',
        read: 'The number is large enough to carry the whole deal.',
      },
      {
        date: c.iso(question),
        source: 'email',
        one_liner: 'Amelia sends the York rota and brings finance into the demo.',
        read: 'She invites the person who pays without being asked.',
      },
    ],
    stage_position: {
      stage_label: 'Sales pipeline · Discovery',
      typical_motion:
        'In discovery the problem, its cost and the people involved become clear. All three are known here, which is early.',
      pacing: `${c.daysSince(c.ago(8, '09:45'))} days old and already at a demo with finance. Fast for 14 hotels.`,
    },
    stakeholder_map: [
      {
        name: 'Amelia Thornbury',
        role: 'Head of Operations',
        email: 'amelia.thornbury@quillstone.example',
        category: 'champion',
        presence: 'In the first call and in every email. Sent her own data for the demo.',
      },
      {
        name: 'Conrad Whitlam',
        role: 'Finance Director',
        email: 'conrad.whitlam@quillstone.example',
        category: 'decision_maker',
        presence: `No conversation yet. Joins the demo on ${c.day(demo)} for 20 minutes.`,
      },
    ],
    positive_signals: [
      {
        date: c.iso(question),
        what: 'She sent the rota of a real Saturday and said what she wants to see.',
        read: 'You know the test before you take it.',
      },
      {
        date: c.iso(question),
        what: 'Conrad Whitlam joins the first demo.',
        read: 'Price and agency costs can be compared with the person who decides on them.',
      },
    ],
    friction_signals: [
      {
        date: c.iso(call),
        what: 'A test with Dutyloop ended last year because housekeeping never opened the app.',
        read: 'They have failed at this once. A demo for managers alone would repeat the mistake.',
      },
    ],
    outstanding_threads: [
      'Will someone from housekeeping join the demo? No answer yet.',
      'Can people who work in two hotels be planned without double booking?',
    ],
    next_steps: [
      {
        title: 'Get a housekeeper into the demo',
        detail: 'Ask Amelia once more, by phone. The head housekeeper from York would be ideal.',
        when: 'before the demo',
        priority: 'now',
      },
      {
        title: 'Prepare one page for Conrad',
        detail: '£3,600 a month for 900 people on the left, £46,000 for agencies on the right, and the assumption in between.',
        when: 'before the demo',
        priority: 'now',
      },
      {
        title: 'Offer a start with two hotels',
        detail: 'York and one hotel that was not part of last year\'s test. It is the smaller yes, in case 14 hotels are too much at once.',
        when: 'at the end of the demo',
        priority: 'soon',
      },
    ],
    risks: [
      'The demo convinces the managers only, and the doubt about housekeeping stays.',
      'Conrad compares the price with last year\'s test instead of with the agency bill.',
    ],
  });

  // ----- After the first call -----

  w.answer('recap', 'rec-quillstone-first', {
    headline: 'Agency costs of £46,000 a month that nobody sees in time',
    summary:
      'Amelia is responsible for operations in 14 hotels. Every hotel writes its rota ten days ahead in a spreadsheet and calls an agency when people are missing. Head office sees the cost only after the month has closed. Last year they tested Dutyloop in York and Bath and stopped after three months, because housekeeping never opened the app. She asked for a demo with her own data and wants finance to be there.',
    decisions: ['Demo with the York rota instead of an example', 'Finance joins for the last part'],
    open_questions: ['Why did housekeeping not use the app last year?', 'Can people who work in two hotels be planned without double booking?'],
    next_steps: [
      { who: 'lead', name: 'Amelia', what: 'Send the York rota for one busy Saturday' },
      { who: 'team', name: 'Theo', what: 'Load the rota before the demo' },
      { who: 'me', what: 'Prepare the price for 900 people next to the agency costs' },
    ],
  });
  w.answer('takeaway', 'rec-quillstone-first', {
    subject: 'York on a full Saturday',
    body: `Hi Amelia,

Agency staff cost you about £46,000 a month, and you hear about it when the month is over. That is the number I would like to work on in the demo.

You also said that last year's test failed because housekeeping never opened the app. We will show you both sides, the manager's screen and the phone.

If you send me the York rota for one busy Saturday, we use your own hotel. Which day would you pick?`,
  });
  w.answer('slack-update', 'rec-quillstone-first', {
    headline: 'Update - Quillstone Hotels',
    body: "Met with Amelia, who runs operations for all 14 hotels, about 900 people on hourly contracts. She wants to see agency costs while they happen, that's approx £46k a month and she only gets the bill weeks later. Each hotel plans in its own spreadsheet. They tested Dutyloop in York and Bath last year and stopped after 3 months, managers liked it but housekeeping never opened the app. So the gate is adoption, not budget. She asked for the demo herself, with York's real data, and she's bringing their finance director.",
    close: 'Amelia sends the York rota; Theo loads it, then demo with her and finance',
  });
  w.answer('call-actions', 'rec-quillstone-first', {
    mine: ['Prepare the price for 900 people next to the agency costs', 'Bring Theo to the demo'],
    lead: ['Send the York rota for one busy Saturday', 'Invite the finance director'],
    questions: ['Can people who work in two hotels be planned without double booking?'],
  });
}

export function calderPine(w: World): void {
  const c = w.clock;
  const co = w.company({
    name: 'Calder & Pine Logistics',
    domain: 'calderpine.example',
    country: 'United Kingdom',
    city: 'Leeds',
    industry: 'Logistics',
    employees: 940,
    about: 'Warehousing and overnight deliveries from nine depots in the north of England. About 800 people work in shifts.',
    lifecycle: 'opportunity',
  });
  const marcus = w.person(co, 'Marcus Oyelaran', 'Operations Director', '+44 113 496 0187');
  const imogen = w.person(co, 'Imogen Castell', 'Finance Director', '+44 113 496 0190');
  const gordon = w.person(co, 'Gordon Tweddle', 'IT Manager', '+44 113 496 0195');
  const lead = w.name('calder', w.lead(marcus, 'qualified', c.ago(62, '12:00')));

  const first = c.ago(62, '10:30');
  const demo = c.ago(48, '14:00');
  const itMail = c.ago(41, '09:10');
  const itAnswer = c.ago(40, '11:30');
  const offer = c.ago(21, '10:15');
  const reply = c.ago(18, '15:50');
  const walk = c.ago(6, '11:00');
  const figures = c.ago(5, '14:20');
  const review = c.workday(1, '14:00');
  const agencyEnds = c.monthEnd(1);

  w.call(
    marcus,
    first,
    26,
    'Call with Marcus Oyelaran',
    'Nine depots, night shifts from 22:00. When someone is missing he uses agency drivers and pickers, about £24,000 a month. Rota per depot in a spreadsheet. Wants one view of tonight before 16:00.'
  );
  w.meeting([marcus, imogen], {
    at: demo,
    minutes: 60,
    title: 'Calder & Pine Logistics: product demo',
    body: 'Imogen Castell (finance) was there for the whole hour. She asked what the agency saving is based on. Marcus: the view of all nine depots for tonight is what he has been missing.',
    booked: c.ago(58, '10:00'),
  });
  w.received(
    gordon,
    itMail,
    'Questions from IT',
    `Hello Nina,

Marcus asked me to look at this. Two points from my side:

1. Can our people sign in with their existing company account?
2. In which country is the data stored?

Gordon Tweddle`
  );
  w.sent(
    gordon,
    itAnswer,
    'Re: Questions from IT',
    `Hello Gordon,

1. Yes, with your existing company accounts. Setting it up takes about an hour with one of our colleagues.
2. In the UK, in two data centres.

The short security summary is attached. Is there anything else you need before you can say yes?`,
    { opened: c.ago(40, '13:05') }
  );
  w.received(gordon, c.ago(37, '10:40'), 'Re: Questions from IT', `Hello Nina,

That is fine for me. No objections from IT.

Gordon Tweddle`);
  w.sent(
    marcus,
    offer,
    'Offer for nine depots',
    `Hi Marcus,

Here is the offer for all nine depots and 800 people: £38,400 for the first year, set-up included. The price is valid until ${c.day(c.monthEnd(0))}.

You said that you need the view of tonight before four in the afternoon. That is part of the set-up in week two.

Do you want to go through it together before it goes to Imogen?`,
    { clicked: c.ago(20, '08:35') }
  );
  w.received(
    marcus,
    reply,
    'Re: Offer for nine depots',
    `Hi Nina,

Looks fine to me. Imogen asks where the saving comes from. She wants to see it for our depots and not as an average of your customers.

Can you walk me through it, so I can explain it to her?

Marcus`
  );
  w.meeting([marcus], {
    at: walk,
    minutes: 45,
    title: 'Calder & Pine Logistics: walkthrough of the offer',
    body: `Line by line with Marcus. Agency contract is renewed at the end of ${c.month(agencyEnds)}. He asked whether three depots could go first. Imogen was not there.`,
    booked: c.ago(13, '09:00'),
  });
  w.sent(
    marcus,
    figures,
    'Leeds, Hull and Carlisle first',
    `Hi Marcus,

As discussed, here is the smaller start: Leeds, Hull and Carlisle, 280 people, £13,440 for the first year. The other six depots can join at the same price per person.

On the second page you find the agency hours of these three depots for the last three months, from your own figures. If a third of the short-notice shifts are filled by your own people, that is £2,900 a month.

Can Imogen join ${c.weekday(review)}'s call for the first 15 minutes?`,
    { opened: c.ago(4, '18:50') }
  );
  w.sent(
    marcus,
    c.today(160, 1),
    `Our call on ${c.weekday(review)}`,
    `Hi Marcus,

A short confirmation for ${c.weekday(review)} at ${c.time(review)}. I will start with the agency hours for Leeds, Hull and Carlisle, because that is Imogen's question.

Would you like me to send her the page beforehand?`
  );
  const deal = w.name(
    'calder-deal',
    w.deal({
      name: 'Calder & Pine, nine depots',
      stage: 'offer',
      amount: 38_400,
      created: first,
      close: c.monthEnd(0),
      people: [marcus, imogen, gordon],
      description: 'Shift planning for nine depots and 800 people. A smaller start with three depots is on the table.',
    })
  );
  const meeting = w.name(
    'calder-review',
    w.meeting([marcus, imogen], {
      at: review,
      minutes: 30,
      title: 'Calder & Pine Logistics: pricing review',
      body: 'Marcus Oyelaran, and Imogen Castell if she can make it. Topic: agency hours in Leeds, Hull and Carlisle, and the smaller start with three depots.',
      booked: c.ago(6, '12:10'),
    })
  );

  w.recording({
    id: 'rec-calder-walkthrough',
    title: 'Calder & Pine Logistics: walkthrough of the offer',
    at: walk,
    minutes: 44,
    people: [marcus],
    overview:
      'Marcus went through the offer line by line. He agrees with scope and price. Imogen Castell wants to see the saving for their own depots. Marcus asked for a smaller start with Leeds, Hull and Carlisle. The agency contract is renewed at the end of next month, and he would like to order fewer hours by then.',
  });
  w.answer('recap', 'rec-calder-walkthrough', {
    headline: 'Marcus wants to start with three depots, Imogen needs proof',
    summary: `Marcus accepts scope and price for nine depots. Imogen Castell in finance does not sign on an average of other customers, she wants to see the saving for their own sites. He brought up a smaller start with Leeds, Hull and Carlisle himself. The agency contract is renewed at the end of ${c.month(agencyEnds)}, and he would like to order fewer hours by then.`,
    decisions: ['Second option with Leeds, Hull and Carlisle', 'Agency hours of these three depots become the basis for the calculation'],
    open_questions: ['Does Imogen accept the calculation?', 'Can the other six depots join later at the same price?'],
    next_steps: [
      { who: 'lead', name: 'Marcus', what: 'Send the agency hours of the last three months' },
      { who: 'me', what: 'Send the option for three depots with the calculation', due: 'this week' },
      { who: 'lead', name: 'Marcus', what: 'Bring Imogen into the next call' },
    ],
  });
  w.answer('takeaway', 'rec-calder-walkthrough', {
    subject: 'Leeds, Hull and Carlisle first',
    body: `Hi Marcus,

You asked for a smaller start, and I think that is the right way to answer Imogen. Three depots, your own agency hours, and after three months she decides on facts.

To calculate it I need the agency hours of Leeds, Hull and Carlisle for the last three months.

Can you send them by ${c.weekday(c.workday(2, '12:00'))}, and can Imogen join our next call for the first 15 minutes?`,
  });
  w.answer('slack-update', 'rec-calder-walkthrough', {
    headline: 'Update - Calder & Pine Logistics',
    body: "Went through the offer with Marcus, who runs operations for 9 depots and 800 people. He's fine with scope and price, £38.4k for the first year. He proposed starting smaller himself: Leeds, Hull and Carlisle, 280 people. The gate is Imogen in finance. She was in the demo but hasn't been on a call since, and she won't sign on an average of other customers, she wants the saving for their own depots. Their agency contract is up for renewal at the end of next month and he wants to order fewer hours by then, so there's a real date.",
    close: 'Sending the 3-depot option with their own agency hours; Marcus brings Imogen to the pricing call',
  });
  w.answer('call-actions', 'rec-calder-walkthrough', {
    mine: ['Send the option for three depots with the calculation'],
    lead: ['Send the agency hours of the last three months', 'Bring Imogen into the next call'],
    questions: ['Can the other six depots join later at the same price?'],
  });

  w.story(lead, {
    summary: [
      `Offer is out since ${c.day(offer)}. Pricing call on ${c.day(review)}.`,
      'Marcus is convinced; Imogen Castell in finance wants proof for their own depots.',
      `Agency contract is renewed at the end of ${c.month(agencyEnds)}, which sets the date.`,
    ],
    owe: ['Go through the agency hours of Leeds, Hull and Carlisle with Imogen Castell'],
    sentiment: 'high',
    action: `Send Imogen Castell the page with the agency hours before the call on ${c.day(review)}, because her question decides.`,
    draft: {
      subject: 'the agency hours, before our call',
      body: `Hi Marcus,

Imogen asked where the saving comes from. The answer is on one page: agency hours for Leeds, Hull and Carlisle over the last three months, and what a third of them would cost if your own people took the shifts.

If she sees it before ${c.weekday(review)}, the call can be about the start and not about the calculation.

May I send it to her directly, with you in copy?`,
      why: `Imogen has not taken part since the demo on ${c.day(demo)}, although the decision is hers. The email asks for direct access to her and gives a good reason for it, before the call on ${c.day(review)}.`,
    },
    parts: {
      hook: 'Calder & Pine runs nine depots, and the night shift starts at ten.',
      pain: 'agency shifts at short notice',
      task: 'the night rota',
      topic: 'agency hours in Leeds, Hull and Carlisle',
      gain: 'you see tonight\'s gaps in all nine depots before four in the afternoon',
      since: first,
    },
  });

  w.answer('brief', meeting.id, {
    talking_points: [
      'Start with Imogen\'s question: where does the saving come from? The page with the agency hours of Leeds, Hull and Carlisle answers it.',
      `The smaller start from your email of ${c.day(figures)}: 280 people, £13,440 for the first year.`,
      `The date behind it all: the agency contract is renewed at the end of ${c.month(agencyEnds)}.`,
      `IT has no objections. Gordon Tweddle confirmed that on ${c.day(c.ago(37, '10:40'))}.`,
    ],
    latest_concerns: [
      'Imogen does not accept averages of other customers as proof.',
      'Can the other six depots join later at the same price per person?',
    ],
    agenda_suggestion:
      'Agency hours of the three depots, Imogen\'s questions on the calculation, three depots or nine, start before the agency contract is renewed, who signs and when',
  });
  w.answer('prep-agenda', meeting.id, {
    agenda: [
      {
        duration_min: 10,
        phase: 'The calculation',
        goal: 'Imogen agrees that the agency hours are right, whatever she thinks of the offer.',
        talking_points: [
          'Agency hours of Leeds, Hull and Carlisle, taken from the figures Marcus sent.',
          'Assumption: a third of the short-notice shifts go to their own people. Ask her whether she would use a quarter.',
        ],
      },
      {
        duration_min: 8,
        phase: 'Objections',
        goal: 'Everything that could stop a signature is on the table.',
        talking_points: [
          'What does she need beyond the page?',
          'Price for the six other depots: same price per person, fixed for twelve months.',
        ],
      },
      {
        duration_min: 7,
        phase: 'Three depots or nine',
        goal: 'One of the two options is chosen.',
        talking_points: [
          'Three depots: £13,440 for the first year, a decision on the rest after three months.',
          'Nine depots: £38,400, with one set-up instead of two.',
        ],
      },
      {
        duration_min: 5,
        phase: 'Next step',
        goal: 'Date and signature are agreed.',
        talking_points: [
          `The agency contract is renewed at the end of ${c.month(agencyEnds)}. Count back four weeks for the set-up.`,
          'Who signs, and is anyone away in the next two weeks?',
        ],
      },
    ],
  });
  w.answer('prep-account', meeting.id, {
    account_brief: {
      company_overview:
        'Calder & Pine Logistics stores and delivers goods for food and household brands from nine depots in the north of England. About 940 people work there, 800 of them in shifts. Most deliveries leave between ten at night and four in the morning.',
      recent_signals: [
        {
          headline: 'New contract with a grocery chain announced',
          date: c.iso(c.ago(55, '09:00')),
          relevance: 'More volume at night, so gaps in the rota will cost more than today.',
          url: 'https://www.calderpine.example/news/grocery-contract',
        },
        {
          headline: '30 open positions for night pickers in Hull and Carlisle',
          date: c.iso(c.ago(16, '09:00')),
          relevance: 'Two of the three depots for the smaller start are short of people. That supports the calculation.',
          url: 'https://www.calderpine.example/jobs',
        },
      ],
    },
  });
  w.answer('prep-competitors', meeting.id, { competitor_intel: [] });
  w.answer('prep-questions', meeting.id, {
    open_questions: [
      'Imogen, which figure on the page would you question first?',
      'What would the agency contract look like if you could order a third fewer hours?',
      'If the three depots work, what else has to happen before the other six follow?',
      'Who else has to agree before one of you can sign?',
    ],
  });

  w.answer('deal-review', deal.id, {
    headline: 'Marcus is sold on it. Imogen decides, and she has not been on a call since the demo.',
    timeline_read: [
      {
        date: c.iso(first),
        source: 'call',
        one_liner: 'First call. Agency staff cost about £24,000 a month.',
        read: 'He put a number on the problem himself, in the first 26 minutes.',
      },
      {
        date: c.iso(demo),
        source: 'meeting',
        one_liner: 'Demo with Marcus and Imogen Castell, a full hour.',
        read: 'Finance was there early and asked the right question: what is the saving based on?',
      },
      {
        date: c.iso(c.ago(37, '10:40')),
        source: 'email',
        one_liner: 'Gordon Tweddle: "No objections from IT."',
        read: 'The usual blocker is out of the way, in writing.',
      },
      {
        date: c.iso(offer),
        source: 'email',
        one_liner: 'Offer for nine depots, £38,400, sent to Marcus only.',
        read: 'The offer went out without Imogen, so Marcus had to explain it alone.',
      },
      {
        date: c.iso(walk),
        source: 'meeting_transcript',
        one_liner: 'Marcus asks for a smaller start with Leeds, Hull and Carlisle.',
        read: 'This is the second way to a yes, and it came from him.',
      },
      {
        date: c.iso(figures),
        source: 'email',
        one_liner: 'Option for three depots, with their own agency hours.',
        read: 'Answers Imogen\'s question, but there is no sign yet that she has seen it.',
      },
    ],
    stage_position: {
      stage_label: 'Sales pipeline · Offer sent',
      typical_motion:
        'At this stage the person who signs has the numbers and asks about terms. Here the numbers are with Marcus, and the person who signs has not reacted yet.',
      pacing: `The deal is ${c.daysSince(first)} days old. For nine depots and three departments that is normal. The offer has been out for ${c.daysSince(offer)} days, which is where it starts to get slow.`,
    },
    stakeholder_map: [
      {
        name: 'Marcus Oyelaran',
        role: 'Operations Director',
        email: 'marcus.oyelaran@calderpine.example',
        category: 'champion',
        presence: 'In every conversation. Proposed the three depots himself.',
      },
      {
        name: 'Imogen Castell',
        role: 'Finance Director',
        email: 'imogen.castell@calderpine.example',
        category: 'decision_maker',
        presence: `In the demo on ${c.day(demo)}. Not on the offer, not in the walkthrough.`,
      },
      {
        name: 'Gordon Tweddle',
        role: 'IT Manager',
        email: 'gordon.tweddle@calderpine.example',
        category: 'supporter',
        presence: 'Two questions by email, both answered. No objections.',
      },
    ],
    positive_signals: [
      {
        date: c.iso(walk),
        what: 'Marcus suggested the smaller start with three depots.',
        read: 'He is looking for a way to make it happen, not for a reason to wait.',
      },
      {
        date: c.iso(walk),
        what: `The agency contract is renewed at the end of ${c.month(agencyEnds)}.`,
        read: 'A real date on their side. Every week after it costs them money.',
      },
      {
        date: c.iso(c.ago(37, '10:40')),
        what: 'IT has agreed in writing.',
        read: 'No surprise to expect from this side.',
      },
    ],
    friction_signals: [
      {
        date: c.iso(reply),
        what: 'Imogen asks where the saving comes from, through Marcus.',
        read: 'A decision-maker who is missing from the conversation. Marcus has to sell it alone.',
      },
      {
        date: c.iso(offer),
        what: 'The offer went out before the saving had been calculated for their own depots.',
        read: 'A price without a business case. The page with the agency hours repairs that, if she reads it.',
      },
    ],
    outstanding_threads: [
      'Imogen: what is the saving based on? The answer is ready, but she has not confirmed it.',
      'Can the other six depots join later at the same price per person?',
    ],
    next_steps: [
      {
        title: 'Get the page to Imogen before the call',
        detail: `Ask Marcus today whether you may send her the agency hours of Leeds, Hull and Carlisle directly, with him in copy.`,
        when: `before the call on ${c.weekday(review)}`,
        priority: 'now',
      },
      {
        title: 'Open the pricing review with her question',
        detail: 'Ten minutes on the calculation, before anything about price. Ask which figure she would question first.',
        when: `in the call on ${c.day(review)}`,
        priority: 'now',
      },
      {
        title: 'Put both options on one page',
        detail: 'Three depots for £13,440 and nine for £38,400, with the same price per person, so that a no to nine does not become a no.',
        when: 'right after the call',
        priority: 'soon',
      },
      {
        title: 'Count back from the agency contract',
        detail: `The set-up takes four weeks. To order fewer hours by the end of ${c.month(agencyEnds)}, they have to sign soon. Say so once, with the dates.`,
        when: 'this week',
        priority: 'soon',
      },
    ],
    risks: [
      'Imogen does not join the call, and the question goes back and forth through Marcus for another two weeks.',
      `The agency contract is renewed at the end of ${c.month(agencyEnds)} with the same hours, and the reason to hurry is gone.`,
    ],
  });
}

export function otherMeetings(w: World): void {
  const c = w.clock;

  // ----- Tanglin Vale: first conversation -----
  {
    const co = w.company({
      name: 'Tanglin Vale Supermarkets',
      domain: 'tanglinvale.example',
      country: 'Singapore',
      city: 'Singapore',
      industry: 'Food retail',
      employees: 1450,
      about: '28 supermarkets in Singapore. About 60% of the store staff work part-time.',
    });
    const weiling = w.person(co, 'Wei Ling Tan', 'HR Director', '+65 5550 0118');
    const lead = w.name('tanglin', w.lead(weiling, 'connected', c.ago(9, '08:30')));
    const first = c.ago(13, '08:20');
    const reply = c.ago(9, '04:15');
    const at = c.workday(2, '09:00');
    w.sent(
      weiling,
      first,
      'Part-time staff in 28 supermarkets',
      `Hi Wei Ling,

When more than half of a store's team works part-time, the rota is a new puzzle every week, and public holidays make it harder.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Part-timers enter when they can work, and the rota is built from that.

How do your stores collect this today?`,
      { opened: c.ago(12, '03:40') }
    );
    w.received(
      weiling,
      reply,
      'Re: Part-time staff in 28 supermarkets',
      `Dear Nina,

Each store uses a chat group. Before public holidays our managers spend a full day on it.

I would like to understand how this works with students, who change their hours every term. Can we speak in your morning?

Wei Ling Tan`
    );
    w.sent(
      weiling,
      c.ago(8, '08:10'),
      'Re: Part-time staff in 28 supermarkets',
      `Hi Wei Ling,

With pleasure. The invitation for ${c.weekday(at)} at ${c.time(at)} my time is on its way.

I would like to start with your students: how they tell you about a new timetable, and what happens in the first week of a term.

Is there a store manager who should join us?`,
      { opened: c.ago(7, '02:55') }
    );
    const meeting = w.name(
      'tanglin-call',
      w.meeting([weiling], {
        at,
        minutes: 30,
        title: 'Tanglin Vale Supermarkets: discovery call',
        body: 'First conversation with Wei Ling Tan. Topics: students with changing hours, public holidays, chat groups per store.',
        booked: c.ago(8, '08:15'),
      })
    );
    w.story(lead, {
      summary: [
        `First conversation on ${c.day(at)}. She replied to your first email within days.`,
        'Students change their hours every term, and public holidays cost managers a full day.',
        'Whether she can decide alone is not known yet.',
      ],
      sentiment: 'high',
      action: `Prepare the call on ${c.day(at)} around students and public holidays, the two points from her email of ${c.day(reply)}.`,
      draft: {
        subject: 'students and their new timetables',
        body: `Hi Wei Ling,

For our call on ${c.weekday(at)} I would like to take one store and one new term as an example. Twenty students send new hours in the same week, and the rota for the public holiday is due.

If you tell me which store struggles most with that, I will prepare it with realistic numbers.

Which one would you choose?`,
        why: `The call is booked, so the email only sharpens it. Students and public holidays are the two points she named on ${c.day(reply)}.`,
      },
      parts: {
        hook: 'Tanglin Vale runs 28 supermarkets, and more than half of the store staff work part-time.',
        pain: 'a full day of planning before every public holiday',
        task: 'the store rota',
        topic: 'students who change their hours every term',
        gain: 'part-timers enter their own hours, and the rota is built from them',
        since: first,
      },
    });
    w.answer('brief', meeting.id, {
      talking_points: [
        `Students who change their hours every term. She named this first in her reply of ${c.day(reply)}.`,
        'Public holidays: her managers spend a full day on the rota before each one.',
        'Chat groups per store: how many people are in them, and who answers?',
        'Her role in a decision for 28 stores. Not known yet.',
      ],
      latest_concerns: ['How does the system deal with availability that changes several times a year?'],
      agenda_suggestion:
        'Short introduction, one store in the first week of a term, public holidays, what the chat groups cost in time, who would decide, demo with a store manager',
    });
    w.answer('prep-agenda', meeting.id, {
      agenda: [
        {
          duration_min: 3,
          phase: 'Open',
          goal: 'She knows that the call is about her stores and not about a presentation.',
          talking_points: ['Thank her for the early reply.', 'Agree on the plan: one store, one new term, one public holiday.'],
        },
        {
          duration_min: 15,
          phase: 'Current situation',
          goal: 'Understand how one store plans the first week of a term.',
          talking_points: [
            'How do students send their new hours, and to whom?',
            'What did the last public holiday cost, in hours and in overtime?',
            'Which store does it well, and what is different there?',
          ],
        },
        {
          duration_min: 7,
          phase: 'What would be different',
          goal: 'She sees one picture of how it could work.',
          talking_points: ['Part-timers enter their hours once per term.', 'The rota for the holiday is suggested, the manager approves it.'],
        },
        {
          duration_min: 5,
          phase: 'Next step',
          goal: 'A demo with a store manager has a date.',
          talking_points: ['Who should be there?', 'Mornings in Europe, afternoons in Singapore.'],
        },
      ],
    });
    w.answer('prep-account', meeting.id, {
      account_brief: {
        company_overview:
          'Tanglin Vale runs 28 neighbourhood supermarkets in Singapore and employs about 1,450 people. Most stores are open from seven in the morning until eleven at night, every day of the year.',
        recent_signals: [
          {
            headline: 'Three stores move to longer opening hours',
            date: c.iso(c.ago(31, '09:00')),
            relevance: 'More hours to fill with the same team. That makes part-timers more important.',
            url: 'https://www.tanglinvale.example/news/opening-hours',
          },
        ],
      },
    });
    w.answer('prep-competitors', meeting.id, {
      competitor_intel: [
        {
          competitor: 'Chat groups',
          first_mentioned: c.iso(reply),
          context: 'Each store collects availability in a chat group.',
          our_angle: 'Staff enter their hours in an app, and the rota is built from that instead of from messages.',
        },
      ],
    });
    w.answer('prep-similar', meeting.id, {
      similar_past_meetings: [
        {
          title: 'Ostermark Bakeries: discovery call',
          date: c.iso(c.ago(3, '10:30')),
          attendees: ['Jonas Reinhold'],
          key_takeaways: [
            'One concrete problem, unpopular shifts, carried the whole conversation.',
            'The people who have to agree later should be named in the first call.',
          ],
          what_worked: 'Asking what the problem costs. He answered with two people who had left.',
        },
      ],
    });
    w.answer('prep-questions', meeting.id, {
      open_questions: [
        'What happens in a store in the first week of a new term?',
        'What did the last public holiday cost you in planning time and overtime?',
        'If you changed one thing in all 28 stores, who would have to agree?',
        'What have you tried so far, and why is it still the chat group?',
      ],
    });
  }

  // ----- Maple Hollow: the pilot is running -----
  {
    const co = w.company({
      name: 'Maple Hollow Clinics',
      domain: 'maplehollow.example',
      country: 'Canada',
      city: 'Kingston',
      industry: 'Health care',
      employees: 1050,
      about: '12 day clinics in Ontario. About 870 nurses and assistants work in shifts.',
      lifecycle: 'opportunity',
    });
    const owen = w.person(co, 'Owen Mackay', 'Director of Nursing Operations', '+1 613 555 0147');
    const colette = w.person(co, 'Colette Arsenault', 'Chief Nursing Officer', '+1 613 555 0150');
    const lead = w.name('maple', w.lead(owen, 'qualified', c.ago(55, '16:00')));
    const first = c.ago(72, '15:30');
    const demo = c.ago(55, '15:00');
    const start = c.ago(24, '15:00');
    const check = c.ago(10, '16:00');
    const fault = c.ago(5, '14:40');
    const fix = c.ago(4, '17:15');
    const at = c.workday(3, '16:00');
    w.call(
      owen,
      first,
      20,
      'Call with Owen Mackay',
      'Shift swaps need two signatures and take two days. Nurses leave because of it. 12 clinics, about 870 people.'
    );
    w.meeting([owen, colette], {
      at: demo,
      minutes: 60,
      title: 'Maple Hollow Clinics: product demo',
      body: 'With Colette Arsenault, chief nursing officer. She wants proof in two clinics before she decides for all twelve.',
      booked: c.ago(63, '15:00'),
    });
    w.meeting([owen], {
      at: start,
      minutes: 30,
      title: 'Maple Hollow Clinics: pilot start',
      body: 'Kingston and Guelph are live. Goal: swaps approved within four hours, 80% of the nurses use the app.',
      booked: c.ago(31, '15:00'),
    });
    w.call(
      owen,
      check,
      15,
      'Call with Owen Mackay',
      '83% of the nurses use the app after two weeks. A swap takes two hours on average, before it was two days. One fault: on-call hours are counted as full hours.'
    );
    w.received(
      owen,
      fault,
      'On-call hours',
      `Hi Nina,

The pilot runs well, but on-call hours still count as full hours in Guelph. Payroll noticed it.

Colette will ask about that when we meet. Can it be fixed by then?

Owen`
    );
    w.sent(
      owen,
      fix,
      'Re: On-call hours',
      `Hi Owen,

It is fixed. On-call hours count at the rate you set, and Theo has corrected the past two weeks in Guelph. Payroll can export the file again.

For ${c.weekday(at)} I suggest that we go through three numbers with Colette: how many nurses use the app, how long a swap takes, and what the correction changed.

Is there a fourth number she will ask for?`,
      { opened: c.ago(3, '18:20') }
    );
    w.deal({
      name: 'Maple Hollow, twelve clinics',
      stage: 'trial',
      amount: 41_760,
      created: c.ago(55, '17:00'),
      close: c.monthEnd(1),
      people: [owen, colette],
      description: 'Pilot in Kingston and Guelph. Decision on all twelve clinics after the pilot.',
    });
    const meeting = w.name(
      'maple-pilot',
      w.meeting([owen, colette], {
        at,
        minutes: 45,
        title: 'Maple Hollow Clinics: pilot follow-up',
        body: 'Owen Mackay and Colette Arsenault. Results after four weeks in Kingston and Guelph, the corrected on-call hours, decision on the other ten clinics.',
        booked: c.ago(9, '16:00'),
      })
    );
    w.story(lead, {
      summary: [
        `Pilot runs well. Results meeting with the chief nursing officer on ${c.day(at)}.`,
        '83% of the nurses use the app, and a swap takes two hours instead of two days.',
        `Wrongly counted on-call hours in Guelph are fixed since ${c.day(fix)}.`,
      ],
      owe: ['Bring the three pilot figures for Colette Arsenault'],
      sentiment: 'high',
      action: `Check the corrected on-call hours in Guelph yourself before ${c.day(at)}, because Colette Arsenault will ask about them.`,
      draft: {
        subject: 'three numbers for Colette',
        body: `Hi Owen,

For ${c.weekday(at)} I have three numbers: 83% of the nurses use the app, a swap takes two hours instead of two days, and the on-call hours in Guelph are correct again.

What I can't answer is what the two days cost you before the pilot. Colette will probably want to know.

Do you have the number of swaps per month from the time before?`,
        why: `The meeting on ${c.day(at)} decides about ten more clinics. The email gives Owen the results he can use and asks for the one figure that is missing for a comparison.`,
      },
      parts: {
        hook: 'Maple Hollow runs twelve day clinics, and two of them are testing the app.',
        pain: 'shift swaps that need two signatures and two days',
        task: 'shift swaps',
        topic: 'the pilot in Kingston and Guelph',
        gain: 'a swap is approved within hours',
        since: first,
      },
    });
    w.answer('brief', meeting.id, {
      talking_points: [
        'Results after four weeks: 83% of the nurses use the app, a swap takes two hours instead of two days.',
        `On-call hours in Guelph: the fault is fixed since ${c.day(fix)}, and payroll can export the corrected file.`,
        'The goal set at the start was 80% usage and swaps within four hours. Both are met.',
        'Decision on the other ten clinics, and in which order.',
      ],
      latest_concerns: [
        'Colette will ask how the wrong on-call hours could happen, and how you make sure that it stays fixed.',
        'Do ten clinics at once overload the head nurses?',
      ],
      agenda_suggestion:
        'The two goals from the start, results in Kingston and Guelph, the on-call hours and what was changed, order of the other ten clinics, start date',
    });
    w.answer('prep-agenda', meeting.id, {
      agenda: [
        {
          duration_min: 5,
          phase: 'Open',
          goal: 'Everyone remembers the two goals that were agreed at the start.',
          talking_points: ['80% of the nurses use the app.', 'Swaps are approved within four hours.'],
        },
        {
          duration_min: 12,
          phase: 'Results',
          goal: 'Colette hears the results from Owen and not from you.',
          talking_points: ['Ask Owen to describe one swap from last week.', '83% usage, two hours per swap.'],
        },
        {
          duration_min: 10,
          phase: 'On-call hours',
          goal: 'The fault is explained once, openly, and closed.',
          talking_points: ['What was wrong, what was corrected, and who checked it.', 'How payroll would notice it earlier next time.'],
        },
        {
          duration_min: 12,
          phase: 'The other ten clinics',
          goal: 'Agree on order and speed.',
          talking_points: ['Three groups, two weeks apart.', 'One head nurse from Kingston helps the next group.'],
        },
        {
          duration_min: 6,
          phase: 'Next step',
          goal: 'Colette says what she needs for a signature.',
          talking_points: ['Is there anything apart from the numbers?', 'Date for the contract.'],
        },
      ],
    });
    w.answer('prep-account', meeting.id, {
      account_brief: {
        company_overview:
          'Maple Hollow runs 12 day clinics in Ontario, most of them for minor surgery and rehabilitation. It employs about 1,050 people, 870 of them in shifts. Kingston and Guelph are the two largest sites.',
        recent_signals: [
          {
            headline: 'Programme to keep nursing staff announced',
            date: c.iso(c.ago(44, '09:00')),
            relevance: 'Faster shift swaps fit this goal. Colette can report the pilot as a first result.',
            url: 'https://www.maplehollow.example/news/nursing-programme',
          },
        ],
      },
    });
    w.answer('prep-competitors', meeting.id, { competitor_intel: [] });
    w.answer('prep-questions', meeting.id, {
      open_questions: [
        'Colette, what would you have to see in the numbers to decide on the other ten clinics?',
        'How many swaps did you have per month before the pilot, and who approved them?',
        'What did the wrong on-call hours cost payroll in extra work?',
        'Which clinic should not be in the first group, and why?',
      ],
    });
    w.answer('deal-review', w.linked('contacts', owen.id, 'deals')[0], {
      headline: `The pilot has met both goals. The meeting with Colette Arsenault on ${c.day(at)} decides on ten more clinics.`,
      timeline_read: [
        { date: c.iso(first), source: 'call', one_liner: 'Swaps need two signatures and two days.', read: 'A clear problem, and it costs them staff.' },
        { date: c.iso(demo), source: 'meeting', one_liner: 'Demo with the chief nursing officer. She asks for proof in two clinics.', read: 'The decision-maker set the test herself. That is a conditional yes.' },
        { date: c.iso(start), source: 'meeting', one_liner: 'Kingston and Guelph go live with two written goals.', read: 'Goals with numbers make the end of the pilot a decision and not a discussion.' },
        { date: c.iso(check), source: 'call', one_liner: '83% usage, two hours per swap, one fault with on-call hours.', read: 'Both goals met after two weeks. The fault is small, but payroll saw it.' },
        { date: c.iso(fix), source: 'email', one_liner: 'On-call hours corrected in Guelph.', read: 'Fixed within a day, before the results meeting.' },
      ],
      stage_position: {
        stage_label: 'Sales pipeline · Trial',
        typical_motion: 'A trial should end with a date on which the results are judged. This one has the date and the decision-maker in the room.',
        pacing: `The deal is ${c.daysSince(c.ago(55, '17:00'))} days old, with a pilot of four weeks. That is quick for twelve clinics.`,
      },
      stakeholder_map: [
        { name: 'Owen Mackay', role: 'Director of Nursing Operations', email: 'owen.mackay@maplehollow.example', category: 'champion', presence: 'In every call, runs the pilot.' },
        { name: 'Colette Arsenault', role: 'Chief Nursing Officer', email: 'colette.arsenault@maplehollow.example', category: 'decision_maker', presence: `In the demo on ${c.day(demo)}, and in the results meeting on ${c.day(at)}.` },
      ],
      positive_signals: [
        { date: c.iso(check), what: '83% of the nurses use the app after two weeks.', read: 'Above the goal, and usage is what such projects usually fail on.' },
        { date: c.iso(demo), what: 'Colette named the condition for her yes.', read: 'You know what you have to prove, and you have proved it.' },
      ],
      friction_signals: [
        { date: c.iso(fault), what: 'Payroll noticed wrong on-call hours.', read: 'A department that was not involved has met the product through a fault. Explain it once and openly.' },
      ],
      outstanding_threads: ['How many swaps were there per month before the pilot? Without that figure the comparison is incomplete.'],
      next_steps: [
        { title: 'Check Guelph yourself', detail: 'Compare the corrected on-call hours of two nurses with the payroll file before Colette asks.', when: 'before the meeting', priority: 'now' },
        { title: 'Let Owen present the results', detail: 'Send him the three figures on one page today, so that Colette hears them from her own colleague.', when: 'tomorrow', priority: 'now' },
        { title: 'Bring a plan for ten clinics', detail: 'Three groups, two weeks apart, with a head nurse from Kingston as support.', when: `in the meeting on ${c.day(at)}`, priority: 'soon' },
      ],
      risks: ['The on-call fault takes up the whole meeting, and the decision moves to the next month.'],
    });
  }

  // ----- Norrhaga Foods: from the trial to all plants -----
  {
    const co = w.company({
      name: 'Norrhaga Foods',
      domain: 'norrhaga.example',
      country: 'Sweden',
      city: 'Stockholm',
      industry: 'Food production',
      employees: 1200,
      about: 'Six plants for frozen and chilled food in central Sweden. 975 people work in shifts.',
      lifecycle: 'opportunity',
    });
    const elsa = w.person(co, 'Elsa Norling', 'Head of Production Planning', '+46 8 465 004 37');
    const gunnel = w.person(co, 'Gunnel Hedman', 'Chief Operating Officer', '+46 8 465 004 41');
    const lead = w.name('norrhaga', w.lead(elsa, 'qualified', c.ago(80, '10:00')));
    const first = c.ago(88, '09:30');
    const start = c.ago(52, '09:00');
    const result = c.ago(9, '10:00');
    const mail = c.ago(3, '09:50');
    const at = c.workday(4, '10:00');
    const board = c.workday(9, '09:00');
    w.call(
      elsa,
      first,
      24,
      'Call with Elsa Norling',
      'Six plants, 975 people in shifts. Planned separately, so nobody can help out in the next plant. Overtime is the biggest cost item she can influence.'
    );
    w.meeting([elsa, gunnel], {
      at: c.ago(80, '09:00'),
      minutes: 60,
      title: 'Norrhaga Foods: product demo',
      body: 'Gunnel Hedman (COO) wants a trial in two plants and a number at the end: overtime.',
      booked: c.ago(86, '09:00'),
    });
    w.meeting([elsa], {
      at: start,
      minutes: 30,
      title: 'Norrhaga Foods: trial start',
      body: 'Örebro and Västerås, six weeks. Measure: overtime hours compared with the same weeks last year.',
      booked: c.ago(60, '09:00'),
    });
    w.call(
      elsa,
      result,
      18,
      'Call with Elsa Norling',
      `Trial finished. Overtime is down by 14% in both plants together. Gunnel Hedman takes it to the board on ${c.day(board)}. The union wants to be informed before the other plants start.`
    );
    w.sent(
      elsa,
      mail,
      'Four more plants, in which order?',
      `Hi Elsa,

Overtime is down by 14% in Örebro and Västerås. For the board you will need a plan for the other four plants, so I have sketched one: two plants at a time, four weeks each.

The union should hear about it from you before the board does. A page for that is attached.

Which two plants would you start with?`,
      { opened: c.ago(2, '14:30') }
    );
    w.sent(
      elsa,
      c.today(190, 2),
      `Agenda for ${c.weekday(at)}`,
      `Hi Elsa,

Three points for ${c.weekday(at)}: the order of the four plants, the page for the union, and what Gunnel needs for the board.

Is there anything you would add?`
    );
    w.deal({
      name: 'Norrhaga Foods, six plants',
      stage: 'trial',
      amount: 46_800,
      created: c.ago(80, '11:00'),
      close: c.monthEnd(1),
      people: [elsa, gunnel],
      description: 'Trial in Örebro and Västerås is finished. Decision on six plants by the board.',
    });
    const meeting = w.name(
      'norrhaga-rollout',
      w.meeting([elsa], {
        at,
        minutes: 45,
        title: 'Norrhaga Foods: rollout plan',
        body: `Elsa Norling. Order of the four plants, information for the union, page for the board on ${c.day(board)}.`,
        booked: c.ago(9, '10:30'),
      })
    );
    w.story(lead, {
      summary: [
        `Trial finished with 14% less overtime. The board decides on ${c.day(board)}.`,
        'Next: a plan for the other four plants, and information for the union.',
        'Gunnel Hedman takes it to the board; Elsa prepares it.',
      ],
      owe: ['Bring the plan for four plants', 'Help with the page for the board'],
      sentiment: 'high',
      action: `Agree the order of the four plants with Elsa on ${c.day(at)}, so that the plan is ready for the board on ${c.day(board)}.`,
      draft: {
        subject: 'one page for the board',
        body: `Hi Elsa,

The board meets on ${c.day(board)} and will ask two things: does the result from two plants hold for six, and what does it take from your people?

For the first there is the 14% from Örebro and Västerås. For the second we need your view, because you know what four weeks of set-up meant there.

Could you write down three sentences on that before ${c.weekday(at)}, so that I can add them to the page?`,
        why: `Everything depends on the board meeting on ${c.day(board)}. The email gives Elsa a small task that only she can do and makes the page better than one written by a supplier.`,
      },
      parts: {
        hook: 'Norrhaga runs six plants, and two of them have tested the software for six weeks.',
        pain: 'overtime in one plant while the next one has people to spare',
        task: 'the plant rota',
        topic: 'the plan for the other four plants',
        gain: 'plants can help each other out before overtime is needed',
        since: first,
      },
    });
    w.answer('brief', meeting.id, {
      talking_points: [
        'The result: 14% less overtime in Örebro and Västerås over six weeks.',
        `The plan from your email of ${c.day(mail)}: two plants at a time, four weeks each.`,
        'The union wants to be informed before the next plants start. The page is with Elsa.',
        `What Gunnel Hedman needs for the board on ${c.day(board)}.`,
      ],
      latest_concerns: [
        'Does the result from two plants hold for all six?',
        'The union must not hear about it from the board.',
      ],
      agenda_suggestion:
        'Order of the four plants, who informs the union and when, the page for the board, what Gunnel will be asked, contract and start date',
    });
    w.answer('prep-agenda', meeting.id, {
      agenda: [
        {
          duration_min: 5,
          phase: 'Open',
          goal: 'Agree on what has to be finished before the board meets.',
          talking_points: [`The board meets on ${c.day(board)}.`, 'What does Gunnel want to have by when?'],
        },
        {
          duration_min: 15,
          phase: 'Order of the plants',
          goal: 'Two plants are chosen for the first round.',
          talking_points: ['Which plants share people today?', 'Where is overtime highest?', 'Four weeks per round, as in Örebro.'],
        },
        {
          duration_min: 10,
          phase: 'Union',
          goal: 'It is clear who talks to them, and when.',
          talking_points: ['Go through the page together.', 'Which question will come first?'],
        },
        {
          duration_min: 10,
          phase: 'Page for the board',
          goal: 'One page with result, plan and price.',
          talking_points: ['14% less overtime, how it was measured, and for which weeks.', 'Three sentences from Elsa on the effort.'],
        },
        {
          duration_min: 5,
          phase: 'Next step',
          goal: 'Every open point has a name and a date.',
          talking_points: ['Draft of the page two days before the board meets.'],
        },
      ],
    });
    w.answer('prep-account', meeting.id, {
      account_brief: {
        company_overview:
          'Norrhaga Foods makes frozen and chilled food for supermarkets in Scandinavia. Six plants in central Sweden, about 1,200 employees, three shifts on most lines.',
        recent_signals: [
          {
            headline: 'New line for ready meals in Västerås',
            date: c.iso(c.ago(27, '09:00')),
            relevance: 'More shifts in one of the two trial plants. The overtime figure should be checked again after the start.',
            url: 'https://www.norrhaga.example/news/new-line',
          },
          {
            headline: 'Half-year report names labour cost as the main pressure',
            date: c.iso(c.ago(63, '09:00')),
            relevance: 'The board already has the topic on its list. Overtime is the part they can influence.',
            url: 'https://www.norrhaga.example/investors/half-year-report',
          },
        ],
      },
    });
    w.answer('prep-competitors', meeting.id, { competitor_intel: [] });
    w.answer('prep-questions', meeting.id, {
      open_questions: [
        'Which of the four plants would you leave until last, and why?',
        'What will the board ask that the page does not answer yet?',
        'What did the four weeks of set-up in Örebro cost your own team?',
        'If the board says "not all at once", what would you suggest?',
      ],
    });
    w.answer('deal-review', w.linked('contacts', elsa.id, 'deals')[0], {
      headline: `Strong result, 14% less overtime. The board meeting on ${c.day(board)} is the only gate left.`,
      timeline_read: [
        { date: c.iso(first), source: 'call', one_liner: 'Six plants plan separately, overtime is the main cost she can influence.', read: 'The problem had a number from the start.' },
        { date: c.iso(c.ago(80, '09:00')), source: 'meeting', one_liner: 'COO Gunnel Hedman asks for a trial and one number.', read: 'The person who decides defined the test.' },
        { date: c.iso(start), source: 'meeting', one_liner: 'Trial starts in Örebro and Västerås.', read: 'Measured against the same weeks last year, so the result can stand up to questions.' },
        { date: c.iso(result), source: 'call', one_liner: '14% less overtime. Gunnel takes it to the board.', read: 'She carries it herself, which is the best sign in this deal.' },
      ],
      stage_position: {
        stage_label: 'Sales pipeline · Trial',
        typical_motion: 'After a good trial, the plan for the rest and the contract should follow within weeks. The plan is in progress, the contract has not been discussed yet.',
        pacing: `The deal is ${c.daysSince(c.ago(80, '11:00'))} days old, six weeks of it trial. That is normal for six plants and a board decision.`,
      },
      stakeholder_map: [
        { name: 'Elsa Norling', role: 'Head of Production Planning', email: 'elsa.norling@norrhaga.example', category: 'champion', presence: 'Runs the trial and prepares the page for the board.' },
        { name: 'Gunnel Hedman', role: 'Chief Operating Officer', email: 'gunnel.hedman@norrhaga.example', category: 'decision_maker', presence: `In the demo on ${c.day(c.ago(80, '09:00'))}. Presents the result to the board.` },
      ],
      positive_signals: [
        { date: c.iso(result), what: 'Overtime fell by 14% in both plants together.', read: 'This is the number Gunnel asked for.' },
        { date: c.iso(result), what: 'Gunnel takes it to the board herself.', read: 'You have a sponsor in the room where the decision is made.' },
      ],
      friction_signals: [
        { date: c.iso(result), what: 'The union has not been informed yet.', read: 'If they hear about it from someone else, four plants can wait for months.' },
      ],
      outstanding_threads: ['Who informs the union, and when?', 'Contract terms for six plants have not come up yet.'],
      next_steps: [
        { title: 'Agree the first two plants', detail: 'Go through overtime and shared staff per plant with Elsa and choose two.', when: `in the call on ${c.day(at)}`, priority: 'now' },
        { title: 'Settle the talk with the union', detail: 'Ask Elsa for a name and a date before the board meets.', when: `before ${c.day(board)}`, priority: 'now' },
        { title: 'Send Gunnel the contract draft', detail: 'So that the board decides on something concrete. Six plants, £46,800 for the first year.', when: 'two days before the board meets', priority: 'soon' },
      ],
      risks: ['The board asks for a third trial plant instead of a decision.', 'The union objects because it was informed too late.'],
    });
  }
}
