import { CALL_RESULTS } from '../callResults';
import type { World } from './world';

/** Leads that have been quiet for a while, new ones, and those that are closed. */

export function warmLeads(w: World): void {
  const c = w.clock;

  // ----- Norrishaw Breweries -----
  {
    const co = w.company({
      name: 'Norrishaw Breweries',
      domain: 'norrishaw.example',
      country: 'United Kingdom',
      city: 'Liverpool',
      industry: 'Pubs and brewing',
      employees: 610,
      about: '26 pubs and a brewery in the north-west of England.',
    });
    const fiona = w.person(co, 'Fiona Garrity', 'People Director', '+44 151 496 0163');
    w.person(
      co,
      'Dermot Lacey',
      'Operations Director',
      '+44 151 496 0170',
      'Which of your 26 pubs goes over its hours most often, and when do you find out?'
    );
    const lead = w.name('norrishaw', w.lead(fiona, 'connected', c.ago(34, '10:00')));
    const talk = c.ago(34, '09:30');
    const open = c.ago(9, '17:45');
    w.call(
      fiona,
      talk,
      27,
      'Call with Fiona Garrity',
      'Staff turnover of 60% a year. Exit interviews name the same reason again and again: the rota comes out on Friday for the week that starts on Monday. She wants two weeks of notice. Dermot Lacey (operations) fears that managers lose flexibility.'
    );
    w.sent(
      fiona,
      c.ago(16, '11:10'),
      'Two weeks of notice without losing flexibility',
      `Hi Fiona,

You want the rota out two weeks ahead, and Dermot wants to be able to react to a sunny evening. Both work if the core team is fixed early and the rest stays open until two days before.

I have sketched that for one pub with 24 people.

Would it help if I went through the sketch with you and Dermot together?`,
      { opened: open }
    );
    w.story(lead, {
      summary: [
        `Quiet since your email with the sketch, which she opened on ${c.day(open)}.`,
        'Staff leave because the rota comes out only three days ahead.',
        'Dermot Lacey in operations fears that pub managers lose flexibility.',
      ],
      sentiment: 'medium',
      action: 'Ask Fiona for 20 minutes together with Dermot Lacey, because his concern is what holds this up.',
      draft: {
        subject: 'the sketch for one pub',
        body: `Hi Fiona,

The rota that comes out on Friday for Monday is the reason people give when they leave. The sketch shows how one pub could publish two weeks ahead and still keep four shifts open for a sunny evening.

What I can't judge from here is whether four are enough for Dermot. He knows which evenings go wrong.

Could the three of us look at one real week from one of your pubs, 20 minutes on ${c.weekday(c.workday(4, '11:00'))}?`,
        why: `She opened the sketch on ${c.day(open)} without replying. On the call on ${c.day(talk)} she named Dermot's worry about flexibility as the obstacle, so the email brings him in and gives him the part only he can answer.`,
      },
      parts: {
        hook: 'Norrishaw runs 26 pubs, and the rota comes out three days before the week starts.',
        pain: 'people who leave because they learn their shifts too late',
        task: 'the pub rota',
        topic: 'two weeks of notice for the rota',
        gain: 'the core team knows its shifts two weeks ahead, and a few stay open for busy evenings',
        since: talk,
      },
      companyRead: {
        contact_now: true,
        priority: 'medium',
        reason_type: 'grounded',
        reason: `Fiona Garrity opened your sketch for one pub on ${c.day(open)}, but the concern of her operations director is still unanswered.`,
        opener: 'Has Dermot had a look at the sketch? I would like to know whether four open shifts are enough for him.',
      },
    });
  }

  // ----- Pennant Row Contact Centres: a competitor's contract runs out -----
  {
    const co = w.company({
      name: 'Pennant Row Contact Centres',
      domain: 'pennantrow.example',
      country: 'United Kingdom',
      city: 'Newcastle',
      industry: 'Contact centres',
      employees: 1300,
      about: 'Five contact centres that work for retailers and travel companies.',
    });
    const bea = w.person(co, 'Beatriz Conde', 'Workforce Manager', '+44 191 498 0177');
    w.person(
      co,
      'Howard Tilley',
      'Operations Director',
      '+44 191 498 0181',
      'If you could change one thing about how your planning tool handles shift swaps, what would it be?'
    );
    const lead = w.name('pennant', w.lead(bea, 'attempting', c.ago(18, '10:45')));
    const talk = c.ago(18, '10:20');
    const last = c.ago(11, '09:50');
    const renewal = c.monthEnd(3);
    w.call(
      bea,
      talk,
      12,
      'Call with Beatriz Conde',
      `They use Rosterlane in all five centres. Contract ends on ${c.day(renewal)}, notice period is three months. Shift swaps still go through team leaders by email. She was short on time and asked for something in writing.`
    );
    w.sent(
      bea,
      last,
      'Shift swaps without the team leader',
      `Hi Beatriz,

You asked for something in writing, so here is the short version. In Tamberwick two agents agree a swap in the app, and it goes through if skills, rest time and weekly hours still fit. The team leader sees it and does nothing.

Your contract with Rosterlane ends on ${c.day(renewal)}.

Would a comparison on the swaps alone be enough to decide whether a closer look makes sense?`
    );
    w.story(lead, {
      summary: [
        `Uses Rosterlane; the contract ends on ${c.day(renewal)}, with three months of notice.`,
        'Shift swaps still go through team leaders by email.',
        `No reaction to your email of ${c.day(last)} so far.`,
      ],
      sentiment: 'medium',
      action: `Call Beatriz this week: with three months of notice, the decision on Rosterlane is due before the contract ends on ${c.day(renewal)}.`,
      competitors: [
        {
          competitor: 'Rosterlane',
          context: `In use in all five centres. The contract ends on ${c.day(renewal)}.`,
          when: c.iso(talk),
        },
      ],
      draft: {
        subject: 'your notice period and the swaps',
        body: `Hi Beatriz,

With three months of notice, the choice whether to stay with your current tool comes up very soon. If swaps by email are the one thing that bothers you, that alone may not be a reason to leave.

It becomes one if you count the hours. With 1,300 agents, even two swaps per person a month end up on your team leaders' desks.

Do you know roughly how many swaps they handle in a week? With that number I can tell you honestly whether changing would pay off.`,
        why: `The notice period from the call on ${c.day(talk)} makes this time-critical, and she has not answered the email of ${c.day(last)}. The question is about her own numbers and admits that staying could be right, which fits someone who was short on time and cautious.`,
      },
      parts: {
        hook: 'Pennant Row plans 1,300 agents in five centres.',
        pain: 'shift swaps that go through team leaders by email',
        task: 'shift swaps',
        topic: 'swaps without the team leader',
        gain: 'two agents agree a swap themselves, and it goes through if the rules allow it',
        since: talk,
      },
      companyRead: {
        contact_now: true,
        priority: 'high',
        reason_type: 'grounded',
        reason: `Their Rosterlane contract ends on ${c.day(renewal)} with three months of notice, so the decision is due now.`,
        opener: 'Your notice period with your current tool starts soon. How many shift swaps do your team leaders handle in a week?',
      },
    });
  }

  // ----- Rillamere Cove Holiday Parks: asked to be called after a date -----
  {
    const co = w.company({
      name: 'Rillamere Cove Holiday Parks',
      domain: 'rillamerecove.example',
      country: 'United Kingdom',
      city: 'Newquay',
      industry: 'Leisure and travel',
      employees: 850,
      about: 'Six holiday parks on the coast of Cornwall. 350 permanent and about 500 seasonal staff.',
    });
    const giulia = w.person(co, 'Giulia Bassani', 'HR Director', '+44 1632 960481');
    w.person(
      co,
      'Kit Penrose',
      'Parks Director',
      '+44 1632 960482',
      'On changeover Saturdays, how do you know by eight whether every park has enough people for the cleaning?'
    );
    const lead = w.name('rillamere', w.lead(giulia, 'connected', c.ago(40, '14:00')));
    const talk = c.ago(13, '15:10');
    const signed = c.ago(1, '12:00');
    w.meeting([giulia], {
      at: c.ago(40, '13:00'),
      minutes: 45,
      title: 'Rillamere Cove Holiday Parks: product demo',
      body: 'Changeover Saturdays: 600 cabins in five hours. Giulia liked that seasonal staff can pick shifts. Kit Penrose (parks) could not join.',
      booked: c.ago(47, '10:00'),
    });
    w.call(
      giulia,
      talk,
      9,
      'Call with Giulia Bassani',
      `Still interested. The season budget is signed off on ${c.day(signed)}. She asked me to call right after that. Wants Kit Penrose to see the changeover Saturday.`
    );
    w.story(lead, {
      summary: [
        `Interested since the demo. She asked for a call after ${c.day(signed)}, when the budget is signed.`,
        'Changeover Saturdays: 600 cabins have to be cleaned in five hours.',
        'Kit Penrose, who runs the parks, has not seen the product yet.',
      ],
      owe: [`Call Giulia now that the budget date, ${c.day(signed)}, has come`],
      sentiment: 'medium',
      action: `Call Giulia now: she asked for it after the season budget is signed off on ${c.day(signed)}.`,
      draft: {
        subject: 'after your budget date',
        body: `Hi Giulia,

Your season budget was due to be signed off on ${c.day(signed)}. If the line for planning is in it, the first changeover Saturday is about three months away, and that is enough time to start with two parks.

Kit missed the demo, and the changeover is his day. I would show him one thing only: 600 cabins, five hours, and who is still missing at eight.

Would he have 20 minutes on ${c.weekday(c.workday(3, '16:00'))}?`,
        why: `On the call on ${c.day(talk)} she named the budget date herself and asked for contact after it. Kit Penrose missed the demo and runs the day that matters, so the next step is with him.`,
      },
      parts: {
        hook: 'Rillamere Cove turns over 600 cabins on a Saturday, in six parks, within five hours.',
        pain: 'changeover days that start with too few people',
        task: 'the changeover rota',
        topic: 'changeover Saturdays',
        gain: 'you see on Thursday which park will be short on Saturday',
        since: c.ago(47, '10:00'),
      },
      companyRead: {
        contact_now: true,
        priority: 'high',
        reason_type: 'grounded',
        reason: `Giulia Bassani asked for a call after the season budget is signed off, and that date was ${c.day(signed)}.`,
        opener: 'You asked me to call once the season budget is through. Did the planning line make it in?',
      },
    });
  }

  // ----- Fjellberg Outdoor -----
  {
    const co = w.company({
      name: 'Fjellberg Outdoor',
      domain: 'fjellberg-outdoor.example',
      country: 'Sweden',
      city: 'Gothenburg',
      industry: 'Retail',
      employees: 560,
      about: '41 outdoor shops in Sweden.',
    });
    const henrik = w.person(co, 'Henrik Solbakken', 'Retail Director', '+46 31 390 06 18');
    w.person(
      co,
      'Annika Ståhl',
      'Head of HR',
      '+46 31 390 06 24',
      'How often do your shops borrow people from each other, and who arranges it?'
    );
    const lead = w.name('fjellberg', w.lead(henrik, 'attempting', c.ago(19, '09:00')));
    const first = c.ago(19, '08:40');
    const open = c.ago(15, '19:30');
    w.sent(
      henrik,
      first,
      'The first weekend with snow',
      `Hi Henrik,

The first weekend with snow probably fills all 41 shops at once, and the forecast tells you only four days ahead.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Extra shifts go out to everyone who is trained and close by.

How do your shops find additional people for such a weekend?`,
      { opened: open }
    );
    w.story(lead, {
      summary: [
        `No reply yet. He opened your first email on ${c.day(open)}.`,
        'Possible topic: extra staff for the first weekend with snow. Not confirmed.',
        'No conversation so far, so the need is a guess.',
      ],
      sentiment: 'unknown',
      action: `Try one call about the first snow weekend from your email of ${c.day(first)}; if he doesn't pick up, contact Annika Ståhl in HR.`,
      draft: {
        subject: 'extra people for a snow weekend',
        body: `Hi Henrik,

When all 41 shops need more people on the same weekend, borrowing from the shop next door stops working. That is when managers start to phone around.

I would like to understand how that works at Fjellberg before I suggest anything.

Is this your topic, or would Annika Ståhl be the better person to ask?`,
        why: `There is one opened email from ${c.day(first)} and nothing else, so the signal is thin. The email asks a small question and offers him an easy way to pass it on.`,
      },
      parts: {
        hook: 'Fjellberg runs 41 outdoor shops, and the first snow fills all of them on the same weekend.',
        pain: 'extra shifts that managers have to fill by phone',
        task: 'cover for busy weekends',
        topic: 'the first weekend with snow',
        gain: 'an extra shift goes to everyone who is trained and lives close by',
        since: first,
      },
      companyRead: {
        contact_now: true,
        priority: 'low',
        reason_type: 'speculation',
        reason: `Only one opened email so far, on ${c.day(open)}. Extra staff for busy weekends could be a topic worth asking about.`,
        opener: 'When all your shops need more people on the same weekend, how do you find them?',
      },
    });
  }

  // ----- Wattlebrook Dairy -----
  {
    const co = w.company({
      name: 'Wattlebrook Dairy',
      domain: 'wattlebrook.example',
      country: 'Australia',
      city: 'Melbourne',
      industry: 'Food production',
      employees: 640,
      about: 'Five dairy plants in Victoria that run around the clock.',
    });
    const bronwyn = w.person(co, 'Bronwyn Hale', 'General Manager Operations', '+61 3 5550 0192');
    w.person(
      co,
      'Declan Moss',
      'HR Manager',
      '+61 3 5550 0193',
      'How do you keep track of who has the hygiene training that a line needs?'
    );
    const lead = w.name('wattlebrook', w.lead(bronwyn, 'connected', c.ago(18, '08:30')));
    const first = c.ago(25, '07:50');
    const talk = c.ago(18, '08:00');
    w.sent(
      bronwyn,
      first,
      'Night shifts in five plants',
      `Hi Bronwyn,

Five plants that never stop mean that someone plans about 450 shifts a week, and every sick call at night lands on a shift supervisor.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites.

How do your supervisors find a replacement at two in the morning?`,
      { opened: c.ago(24, '22:40') }
    );
    w.call(
      bronwyn,
      talk,
      19,
      'Call with Bronwyn Hale',
      'Supervisors keep phone lists on paper. Overtime was 11% above plan last year. She wants a figure for what one plant would save before she talks to the board. I promised a calculation for the Ballarat plant.'
    );
    w.story(lead, {
      summary: [
        `Good call on ${c.day(talk)}, then silence, because your calculation is missing.`,
        'Overtime was 11% above plan last year; replacements come from paper phone lists.',
        'You promised a savings calculation for the Ballarat plant.',
      ],
      owe: ['Send the savings calculation for the Ballarat plant'],
      sentiment: 'medium',
      action: `Send the calculation for Ballarat that you promised on ${c.day(talk)}, before you call again.`,
      draft: {
        subject: 'the calculation for Ballarat',
        body: `Hi Bronwyn,

Here is the calculation for Ballarat. With 120 people and overtime 11% above plan, most of it comes from nights when the first free person was called, not the cheapest one.

If half of those shifts went to people who still have hours left in the week, the plant would save about 10,000 dollars a month. The assumptions are on the second page, please correct them.

Which of the figures would your board question first?`,
        why: `You owe her this since ${c.day(talk)}, and it is what she needs for her board. The figures come from the call. Check the calculation before you send it, because it uses assumptions she has not confirmed.`,
      },
      parts: {
        hook: 'Wattlebrook runs five plants around the clock.',
        pain: 'overtime that grows because supervisors call the first free person',
        task: 'night-time replacements',
        topic: 'overtime at the Ballarat plant',
        gain: 'a night shift goes first to people who still have hours left in the week',
        since: first,
      },
      companyRead: {
        contact_now: true,
        priority: 'medium',
        reason_type: 'grounded',
        reason: `You promised Bronwyn Hale a savings calculation for the Ballarat plant on ${c.day(talk)}, and nothing has gone out since.`,
        opener: 'I owe you the calculation for Ballarat. Can I check two assumptions with you before I send it?',
      },
    });
  }

  // ----- Velmoor Textiles -----
  {
    const co = w.company({
      name: 'Velmoor Textiles',
      domain: 'velmoor.example',
      country: 'United Kingdom',
      city: 'Huddersfield',
      industry: 'Manufacturing',
      employees: 430,
      about: 'Four weaving mills in West Yorkshire with three shifts a day.',
    });
    const imran = w.person(co, 'Imran Sayeed', 'Plant Operations Manager', '+44 1632 960529');
    const lead = w.name('velmoor', w.lead(imran, 'attempting', c.ago(16, '13:00')));
    const first = c.ago(16, '12:45');
    w.sent(
      imran,
      first,
      'Three shifts in four mills',
      `Hi Imran,

In a mill with three shifts, one missing loom operator can stop a whole row of machines.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Every shift knows which skills it needs, and you see tomorrow's gaps today.

How early do you know that an operator will be missing?`,
      { opened: c.ago(16, '15:05') }
    );
    w.call(imran, c.ago(10, '11:30'), 0, 'Call to Imran Sayeed', 'No answer.', CALL_RESULTS.noAnswer);
    w.story(lead, {
      summary: [
        'First contact. He opened the email within hours, and your call got no answer.',
        'Likely concern: machines that stand still when an operator is missing.',
        'Nothing confirmed yet.',
      ],
      sentiment: 'unknown',
      action: `Try a second call in the morning shift and refer to your question of ${c.day(first)} about missing operators.`,
      draft: {
        subject: 'one missing loom operator',
        body: `Hi Imran,

I tried to reach you by phone last week. My question was how early you know that a loom operator will be missing, because that decides whether a row of machines runs or stands still.

Some plants know the evening before, others when the shift starts.

Which of the two is it in your four mills?`,
        why: `He opened the first email within hours on ${c.day(first)}, which is a weak sign of interest, and the call got no answer. The follow-up asks a question that can be answered in a few words.`,
      },
      parts: {
        hook: 'Velmoor runs four mills with three shifts a day.',
        pain: 'machines that stand still because one operator is missing',
        task: 'the shift rota',
        topic: 'missing operators',
        gain: 'you see tomorrow\'s missing skills today',
        since: first,
      },
      personRead: {
        contact_now: true,
        priority: 'medium',
        reason_type: 'grounded',
        reason: `Imran Sayeed opened your email within hours on ${c.day(first)}, and your only call got no answer. A second try in the morning shift is due.`,
        opener: 'How early do you know that a loom operator will be missing tomorrow?',
      },
    });
  }

  // ----- Sable & Finch: silent for more than three weeks -----
  {
    const co = w.company({
      name: 'Sable & Finch',
      domain: 'sableandfinch.example',
      country: 'Canada',
      city: 'Toronto',
      industry: 'Department stores',
      employees: 1900,
      about: '12 department stores in Ontario and Quebec.',
    });
    const priyanka = w.person(co, 'Priyanka Desai', 'Director of Store Planning', '+1 416 555 0129');
    w.person(
      co,
      'Theodora Blythe',
      'VP Store Operations',
      '+1 416 555 0131',
      'When footfall in one store is higher than planned, how fast can you move people from another department?'
    );
    const lead = w.name('sable', w.lead(priyanka, 'attempting', c.ago(30, '16:00')));
    const talk = c.ago(30, '15:40');
    const last = c.ago(23, '16:20');
    w.call(
      priyanka,
      talk,
      14,
      'Call with Priyanka Desai',
      'They plan by department, not by store. On sale days one floor is full and the next one empty. She wanted to talk to store operations and get back to me within two weeks.'
    );
    w.sent(
      priyanka,
      last,
      'Moving people between floors',
      `Hi Priyanka,

You described sale days on which one floor is full and the next one empty. The reason was that every department plans for itself.

In Tamberwick one person can be trained for two departments, and the manager on duty moves them with one tap.

What did store operations say to the idea?`
    );
    w.story(lead, {
      summary: [
        `Silent since your email of ${c.day(last)}. She wanted to ask store operations.`,
        'Each department plans for itself, so one floor is full while another is empty.',
        'The answer from store operations (Theodora Blythe) is still open.',
      ],
      sentiment: 'low',
      action: `Contact Theodora Blythe in store operations directly, and tell Priyanka that you do.`,
      draft: {
        subject: 'one floor full, the next one empty',
        body: `Hi Priyanka,

You wanted to ask store operations whether people can move between floors on sale days. My guess is that the question got stuck because it sounds like a system change.

It could start much smaller: one store, two departments, one sale weekend.

Would it be easier if I explained that to Theodora Blythe myself, with you in copy?`,
        why: `She promised an answer from store operations on ${c.day(talk)} and has been silent since. The email offers to take that conversation off her hands and makes the first step smaller.`,
      },
      parts: {
        hook: 'Sable & Finch runs 12 department stores, and every department plans for itself.',
        pain: 'one floor that is full while the next one is empty',
        task: 'staffing on sale days',
        topic: 'moving people between floors',
        gain: 'the manager on duty moves a trained person to another floor with one tap',
        since: talk,
      },
      companyRead: {
        contact_now: true,
        priority: 'medium',
        reason_type: 'grounded',
        reason: `Priyanka Desai wanted to come back within two weeks after talking to store operations. That was on ${c.day(talk)}, and she has been silent since.`,
        opener: 'You wanted to ask store operations about moving people between floors. What came out of it?',
      },
    });
  }

  // ----- Clairval Ground Services: waiting for the works agreement -----
  {
    const co = w.company({
      name: 'Clairval Ground Services',
      domain: 'clairval-gs.example',
      country: 'France',
      city: 'Lyon',
      industry: 'Airport services',
      employees: 880,
      about: 'Ground handling at seven regional airports in France.',
    });
    const etienne = w.person(co, 'Étienne Marchand', 'Operations Director', '+33 1 99 00 41 72');
    w.person(
      co,
      'Solène Ferrand',
      'HR Manager',
      '+33 1 99 00 41 75',
      'When a flight is two hours late, how do you see which crew runs out of permitted hours?'
    );
    const lead = w.name('clairval', w.lead(etienne, 'connected', c.ago(41, '10:00')));
    const talk = c.ago(27, '10:30');
    w.meeting([etienne], {
      at: c.ago(41, '09:00'),
      minutes: 40,
      title: 'Clairval Ground Services: discovery call',
      body: 'Delays move the end of a shift, and maximum hours are checked by hand. Étienne wants an alert before a crew runs over.',
      booked: c.ago(48, '09:00'),
    });
    w.call(
      etienne,
      talk,
      11,
      'Call with Étienne Marchand',
      `New works agreement on working hours is being negotiated. He expects it to be signed by ${c.day(c.monthEnd(1))}. No new tool before that. He suggested talking again afterwards.`
    );
    w.story(lead, {
      summary: [
        `On hold until the new works agreement is signed, expected by ${c.day(c.monthEnd(1))}.`,
        'Late flights push crews over their permitted hours, and this is checked by hand.',
        'He suggested talking again once the agreement is signed.',
      ],
      sentiment: 'medium',
      action: `Ask Étienne which rules the new agreement will contain, so that you can show them when it is signed around ${c.day(c.monthEnd(1))}.`,
      draft: {
        subject: 'the new rules on working hours',
        body: `Hi Étienne,

You expect the new agreement on working hours by ${c.day(c.monthEnd(1))}. On the first day after that, your planners at seven airports have to apply rules that nobody has practised yet.

If you tell me which limits will change, I can set them up in advance and show you a normal day with two late flights.

Which of the new rules will be hardest to check by hand?`,
        why: `He put the topic on hold on ${c.day(talk)} because of the negotiations, so pushing for a decision would be wrong. The email respects that and prepares the day after the signature.`,
      },
      parts: {
        hook: 'Clairval handles flights at seven airports, and one late arrival moves the end of a shift.',
        pain: 'maximum hours that are checked by hand',
        task: 'the crew rota',
        topic: 'the new works agreement',
        gain: 'you get an alert before a crew runs out of permitted hours',
        since: c.ago(48, '09:00'),
      },
      companyRead: {
        contact_now: true,
        priority: 'low',
        reason_type: 'grounded',
        reason: `Étienne Marchand expects the new works agreement by ${c.day(c.monthEnd(1))} and wanted to talk after that. The new rules are worth asking about beforehand.`,
        opener: 'How are the talks about working hours going? I would like to know which limits will change.',
      },
    });
  }
}

export function coldLeads(w: World): void {
  const c = w.clock;

  // ----- Tessaro Ceramics -----
  {
    const co = w.company({
      name: 'Tessaro Ceramics',
      domain: 'tessaro-ceramics.example',
      country: 'Italy',
      city: 'Modena',
      industry: 'Manufacturing',
      employees: 720,
      about: 'Six ceramics plants in northern Italy. The kilns run day and night.',
    });
    const paolo = w.person(co, 'Paolo Renzetti', 'HR Manager', null);
    const lead = w.name('tessaro', w.lead(paolo, 'connected', c.ago(52, '10:00')));
    const demo = c.ago(52, '09:00');
    const last = c.ago(34, '10:15');
    w.meeting([paolo], {
      at: demo,
      minutes: 45,
      title: 'Tessaro Ceramics: product demo',
      body: 'Kiln crews rotate every six days. Paolo likes the plan for a whole year. Dutyloop is offering as well. Decision was planned for this quarter.',
      booked: c.ago(59, '09:00'),
    });
    w.sent(
      paolo,
      last,
      'Six-day rotation for the kiln crews',
      `Hi Paolo,

You asked whether a six-day rotation can be planned for a whole year at once. It can, and holidays are filled from the reserve crew.

I have attached the plan for one kiln as an example.

Does this match the way your shift leaders work?`,
      { opened: last }
    );
    w.story(lead, {
      summary: [
        `Silent since ${c.day(last)}, although he opened the example plan the same day.`,
        'Needs a six-day rotation for kiln crews, planned for a whole year.',
        'Dutyloop is offering as well; the decision was planned for this quarter.',
      ],
      sentiment: 'low',
      action: `Ask Paolo directly whether the decision between you and Dutyloop has been made, with the kiln plan of ${c.day(last)} as the reason to write.`,
      competitors: [
        { competitor: 'Dutyloop', context: 'Made an offer at the same time. Paolo compares the two.', when: c.iso(demo) },
      ],
      draft: {
        subject: 'the kiln plan, yes or no',
        body: `Hi Paolo,

You planned to decide this quarter, and there were two offers on your table. If the other one was the better fit, one line is enough and I will close the file.

If it is still open, the point that matters is the six-day rotation. The plan for one kiln shows it for a full year, with holidays filled from the reserve crew.

Has the decision been made?`,
        why: `Five weeks without an answer, and a decision date that is close or has passed. A direct question gets a clearer reaction than another argument. The rotation was the one requirement he repeated in the demo on ${c.day(demo)}.`,
      },
      parts: {
        hook: 'Tessaro runs kilns day and night in six plants, with crews that rotate every six days.',
        pain: 'a rotation that has to be planned by hand for the whole year',
        task: 'the crew rotation',
        topic: 'the six-day rotation',
        gain: 'a whole year of rotations is planned at once, holidays included',
        since: c.ago(59, '09:00'),
      },
      companyRead: {
        contact_now: true,
        priority: 'medium',
        reason_type: 'grounded',
        reason: `Paolo Renzetti planned to decide between you and Dutyloop this quarter and has been silent since ${c.day(last)}.`,
        opener: 'You wanted to decide this quarter. Is the six-day rotation still the point that matters most?',
      },
    });
  }

  // ----- Marrow Creek Foods: asked to talk again after the budget -----
  {
    const co = w.company({
      name: 'Marrow Creek Foods',
      domain: 'marrowcreek.example',
      country: 'United States',
      city: 'Omaha',
      industry: 'Food production',
      employees: 2600,
      about: 'Seven food plants in the Midwest.',
    });
    const lorraine = w.person(co, 'Lorraine Tibbets', 'VP Operations', '+1 402 555 0164');
    w.person(
      co,
      'Dwight Ansell',
      'Plant Manager',
      '+1 402 555 0168',
      'On a Monday with ten people missing, what do you stop first: a line, or someone\'s day off?'
    );
    const lead = w.name('marrow', w.lead(lorraine, 'connected', c.ago(68, '16:00')));
    const talk = c.ago(41, '16:30');
    w.meeting([lorraine], {
      at: c.ago(68, '16:00'),
      minutes: 50,
      title: 'Marrow Creek Foods: product demo',
      body: 'Absence on Mondays is at 9%. Lorraine wants to see by five in the morning which line can run. Two plants could start: Omaha and Lincoln.',
      booked: c.ago(75, '15:00'),
    });
    w.call(
      lorraine,
      talk,
      13,
      'Call with Lorraine Tibbets',
      'Wants to do it. The budget for next year is approved in about six weeks, then Omaha and Lincoln can start. She asked me to call her when it is through, not before.'
    );
    w.story(lead, {
      summary: [
        `Positive, but on hold: on ${c.day(talk)} she asked you to wait for the budget.`,
        'Nine percent absence on Mondays; she needs to know by five which lines can run.',
        'The six weeks she named are over, so the budget should be decided.',
      ],
      owe: ['Call Lorraine now that the budget should be decided'],
      sentiment: 'medium',
      action: `Call Lorraine: on ${c.day(talk)} she said the budget takes about six weeks, and that time has now passed.`,
      draft: {
        subject: 'Omaha and Lincoln, after the budget',
        body: `Hi Lorraine,

When we spoke on ${c.day(talk)}, the budget needed about six more weeks, and you wanted to start with Omaha and Lincoln once it is through.

If it is, both plants can be ready before the end of next month. The first thing you would see is which lines can run on a Monday, by five in the morning.

Has the budget been approved, and is Dwight Ansell the right person to plan the start in Omaha with?`,
        why: `She set the date herself on ${c.day(talk)}: not before the budget, about six weeks. That time is over. The email repeats her own plan for the two plants, so she only has to confirm it.`,
      },
      parts: {
        hook: 'Marrow Creek runs seven plants, and on Mondays nine percent of the people are missing.',
        pain: 'mornings when nobody knows which line can run',
        task: 'the Monday line-up',
        topic: 'absence on Mondays',
        gain: 'you know by five in the morning which lines can run',
        since: c.ago(75, '15:00'),
      },
      companyRead: {
        contact_now: true,
        priority: 'high',
        reason_type: 'grounded',
        reason: `On ${c.day(talk)} Lorraine Tibbets asked for a call once next year's budget is approved, in about six weeks. That time is up.`,
        opener: 'You asked me to wait for the budget. Is it through, and are Omaha and Lincoln still the two plants to start with?',
      },
    });
  }

  // ----- Vossmere Laundries -----
  {
    const co = w.company({
      name: 'Vossmere Laundries',
      domain: 'vossmere.example',
      country: 'Germany',
      city: 'Frankfurt',
      industry: 'Laundry services',
      employees: 280,
      about: 'Six laundries that work for hospitals and hotels.',
    });
    const katrin = w.person(co, 'Katrin Ellwanger', 'Managing Director', '+49 69 90009 187');
    const lead = w.name('vossmere', w.lead(katrin, 'connected', c.ago(45, '11:00')));
    const talk = c.ago(45, '10:30');
    const last = c.ago(38, '09:40');
    const leaves = c.month(c.monthEnd(7));
    w.call(
      katrin,
      talk,
      22,
      'Call with Katrin Ellwanger',
      `Hospitals need clean laundry on Sundays as well. Today one planner does all six sites, and she retires in ${leaves}. Katrin wants to have a solution before that.`
    );
    w.sent(
      katrin,
      last,
      'When your planner retires',
      `Hi Katrin,

One person plans all six laundries, and she retires in ${leaves}. What she knows about people, machines and hospitals is not written down anywhere.

A good start would be to put her rules into the system while she is still there.

Shall we do that for one laundry next month?`,
      { opened: c.ago(37, '12:10') }
    );
    w.story(lead, {
      summary: [
        `Silent since ${c.day(last)}, after a good first call.`,
        `The only planner for six laundries retires in ${leaves}.`,
        'Your suggestion to start with one laundry has no answer yet.',
      ],
      sentiment: 'low',
      action: `Call Katrin about the planner who retires in ${leaves}; the time to record her rules is getting shorter.`,
      draft: {
        subject: `before ${leaves}`,
        body: `Hi Katrin,

Your planner knows which hospital needs what on a Sunday, and who can't work with whom. In ${leaves} that knowledge leaves with her.

Two hours with her would be enough to write down the rules for one laundry. That is useful for you even if you decide against us.

Would she have time for that in the second half of ${c.month(c.monday(4))}?`,
        why: `The retirement is the only hard date in this story, mentioned on ${c.day(talk)}. The offer of two hours is small and has a value of its own, which suits a lead who has gone quiet.`,
      },
      parts: {
        hook: `Vossmere plans six laundries through one person, who retires in ${leaves}.`,
        pain: 'knowledge about people and hospitals that is not written down',
        task: 'the laundry rota',
        topic: 'the handover from your planner',
        gain: 'the rules your planner carries in her head are in the system before she leaves',
        since: talk,
      },
      companyRead: {
        contact_now: true,
        priority: 'medium',
        reason_type: 'grounded',
        reason: `The only planner for all six laundries retires in ${leaves}, and Katrin Ellwanger has not answered your suggestion of ${c.day(last)}.`,
        opener: `Your planner retires in ${leaves}. Has someone started to write down how she does it?`,
      },
    });
  }

  // ----- Pemberlow Leisure Centres: time for a yes or no -----
  {
    const co = w.company({
      name: 'Pemberlow Leisure Centres',
      domain: 'pemberlow.example',
      country: 'United Kingdom',
      city: 'Birmingham',
      industry: 'Sports and leisure',
      employees: 900,
      about: '17 leisure centres with pools in the Midlands.',
    });
    const stuart = w.person(co, 'Stuart Linwood', 'Head of Operations', '+44 121 496 0155');
    const lead = w.name('pemberlow', w.lead(stuart, 'attempting', c.ago(97, '10:00')));
    const first = c.ago(97, '09:30');
    const last = c.ago(58, '10:10');
    w.sent(
      stuart,
      first,
      'Lifeguards at 17 pools',
      `Hi Stuart,

A pool without a lifeguard has to close, and at 17 centres that is probably decided by one phone call at seven in the morning.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Certificates are part of the rota.

How do your centres cover a missing lifeguard today?`,
      { opened: c.ago(96, '08:15') }
    );
    w.sent(
      stuart,
      c.ago(83, '11:00'),
      'Lifeguard certificates',
      `Hi Stuart,

A short addition: certificates run out after two years, and with 300 lifeguards that is about three a week.

Who keeps track of that at Pemberlow?`
    );
    w.sent(
      stuart,
      last,
      'Pools and the summer holidays',
      `Hi Stuart,

In the holidays all 17 pools need more lifeguards at once. If that was tight last summer, now would be the time to change something.

Is this a topic for you this year?`
    );
    w.story(lead, {
      summary: [
        `Three emails since ${c.day(first)}, one open, no reply.`,
        'Assumed topic: lifeguard cover and certificates. Never confirmed.',
        'Time for a clear yes or no.',
      ],
      sentiment: 'low',
      action: `The lead has gone cold: send a last email that names the three attempts since ${c.day(first)} and asks for a yes or no.`,
      draft: {
        subject: 'should I close this for Pemberlow?',
        body: `Hi Stuart,

I have written three times about lifeguard cover at your 17 pools. No answer usually means that the timing is wrong, that someone else is in charge, or that it is not a problem.

Any of these is fine, and one word is enough for me to close the file.

If it is still worth a look, who at Pemberlow gets the call at seven when a lifeguard is missing?`,
        why: `Nothing has come back since ${c.day(first)}, so another argument would not help. The email makes a no easy and leaves one simple question for the case that he is just the wrong person.`,
      },
      parts: {
        hook: 'Pemberlow runs 17 leisure centres, and a pool without a lifeguard has to close.',
        pain: 'pools that close because one certificate has run out',
        task: 'lifeguard cover',
        topic: 'lifeguard cover',
        gain: 'only people with a valid certificate can be planned for the pool',
        since: first,
      },
      personRead: {
        contact_now: false,
        priority: 'low',
        reason_type: 'grounded',
        reason: 'Three emails without a reply. A last email that asks for a yes or no fits better than a call.',
        opener: 'Who at Pemberlow gets the call at seven when a lifeguard is missing?',
      },
    });
  }

  // ----- Torvane Couriers -----
  {
    const co = w.company({
      name: 'Torvane Couriers',
      domain: 'torvane.example',
      country: 'Canada',
      city: 'Montreal',
      industry: 'Logistics',
      employees: 760,
      about: 'Parcel deliveries from nine depots in Quebec.',
    });
    const chantal = w.person(co, 'Chantal Dubreuil', 'HR Director', '+1 514 555 0183');
    const lead = w.name('torvane', w.lead(chantal, 'connected', c.ago(88, '15:00')));
    const talk = c.ago(88, '15:20');
    const last = c.ago(73, '15:45');
    const payroll = c.month(c.monthEnd(1));
    w.call(
      chantal,
      talk,
      17,
      'Call with Chantal Dubreuil',
      `Changing the payroll system at the moment, no capacity for a second project. The change should be done by the end of ${payroll}. Interested in the driver app, because drivers never come into the office.`
    );
    w.sent(
      chantal,
      last,
      'After the payroll change',
      `Hi Chantal,

First the payroll system, then everything else: that makes sense.

I will come back to you when it is running. If you decide on the interfaces in the meantime, keep one open for shift data.

Would it help if I sent our description of the interface to your project team?`
    );
    w.story(lead, {
      summary: [
        `Parked by agreement since ${c.day(last)}, until the new payroll system runs.`,
        'Drivers never come into the office, so she likes the idea of an app.',
        `The payroll project should be finished by the end of ${payroll}.`,
      ],
      sentiment: 'medium',
      action: `Ask how the payroll change is going, which she named on ${c.day(talk)} as the reason to wait.`,
      draft: {
        subject: 'how is the payroll change going?',
        body: `Hi Chantal,

Your new payroll system was due by the end of ${payroll}, and the drivers' shifts were the next item on your list.

If the interfaces are being decided now, one page on how shift data gets into payroll could save your project team a second round later. It is attached and works with any planning tool.

Is ${payroll} still realistic?`,
        why: `She asked for patience on ${c.day(talk)} and gave a reason with a date. The email keeps to that, brings something useful for the current project and asks about the date instead of a meeting.`,
      },
      parts: {
        hook: 'Torvane delivers from nine depots, and most drivers never see the office.',
        pain: 'drivers who learn about changes too late',
        task: 'the driver rota',
        topic: 'the app for your drivers',
        gain: 'every driver sees a changed start time on the phone',
        since: talk,
      },
      personRead: {
        contact_now: true,
        priority: 'medium',
        reason_type: 'grounded',
        reason: `Chantal Dubreuil asked you to wait for the new payroll system, which is due by the end of ${payroll}. Interfaces are being decided now.`,
        opener: 'How is the payroll change going? The shifts for your drivers were next on the list.',
      },
    });
  }

  // ----- Larkhollow Farm Shops -----
  {
    const co = w.company({
      name: 'Larkhollow Farm Shops',
      domain: 'larkhollow.example',
      country: 'United Kingdom',
      city: 'Hereford',
      industry: 'Retail',
      employees: 190,
      about: 'Eight farm shops with cafes in the west of England.',
    });
    const beatrice = w.person(co, 'Beatrice Amory', 'Operations Manager', '+44 1632 960612');
    const lead = w.name('larkhollow', w.lead(beatrice, 'attempting', c.ago(103, '10:00')));
    const talk = c.ago(103, '10:15');
    const last = c.ago(96, '09:35');
    w.call(
      beatrice,
      talk,
      8,
      'Call with Beatrice Amory',
      'Eight shops, 190 people, planned in one spreadsheet that works. Two more shops are planned for next year. She sees a need once they open.'
    );
    w.sent(
      beatrice,
      last,
      'When you go from eight to ten shops',
      `Hi Beatrice,

One spreadsheet for eight shops works because you know everyone. With ten that gets harder.

I will get in touch again when the new shops are closer. Until then: which of the two opens first?`
    );
    w.story(lead, {
      summary: [
        `No contact since ${c.day(last)}. She saw no need at the time.`,
        'One spreadsheet is enough for eight shops, but two more are planned.',
        'The opening dates of the new shops are not known.',
      ],
      sentiment: 'low',
      action: `Ask when the two new shops open, because on ${c.day(talk)} she said that is when the need starts.`,
      draft: {
        subject: 'your two new shops',
        body: `Hi Beatrice,

When we spoke in ${c.month(talk)}, two new shops were planned, and you expected your spreadsheet to reach its limit then.

The best moment to change is about six weeks before the first opening. New people start with the app, and nobody has to unlearn anything.

When does the first of the two open?`,
        why: `The need depends on one event, the new shops, which she named herself on ${c.day(talk)}. One question about the date is enough to know whether this lead is worth more time now.`,
      },
      parts: {
        hook: 'Larkhollow runs eight farm shops from one spreadsheet, and two more are planned.',
        pain: 'a spreadsheet that only works while one person knows everyone',
        task: 'the shop rota',
        topic: 'the two new shops',
        gain: 'a new shop starts with the app from its first day',
        since: talk,
      },
      personRead: {
        contact_now: true,
        priority: 'low',
        reason_type: 'grounded',
        reason: `Beatrice Amory expects a need once the two new shops open. She said so on ${c.day(talk)}, and the dates are not known yet.`,
        opener: 'When does the first of your two new shops open?',
      },
    });
  }
}

export function newAndClosed(w: World): void {
  const c = w.clock;

  // ----- Mirrabel Lane Cafes: nobody has written yet -----
  {
    const co = w.company({
      name: 'Mirrabel Lane Cafes',
      domain: 'mirrabel-lane.example',
      country: 'Australia',
      city: 'Sydney',
      industry: 'Restaurants and cafes',
      employees: 330,
      about: '19 cafes in Sydney and Canberra.',
    });
    const jasmine = w.person(co, 'Jasmine Kwon', 'Operations Lead', '+61 2 5550 0147');
    const lead = w.name('mirrabel', w.lead(jasmine, 'new', c.ago(6, '08:00')));
    w.openers.set(
      lead.id,
      'With 19 cafes, someone is probably short of a barista every morning. Who finds out first, you or the guests?'
    );
    w.story(lead, {
      summary: [
        'New lead. Nobody has contacted her yet.',
        'Fits well: 19 cafes with hourly staff in two cities.',
        'Her needs are not known yet.',
      ],
      sentiment: 'unknown',
      action: 'Send a first email about early-morning gaps in 19 cafes, then call two days later.',
      draft: {
        subject: 'Early shifts in 19 cafes',
        body: `Hi Jasmine,

19 cafes that open before seven mean that a sick barista is noticed when the queue is already at the door.

At Tamberwick we make shift-planning software for companies with hourly staff on several sites. Cobbler & Rye, a group of 24 cafes, cut unplanned overtime by 18% in its first six months.

How do your cafes find a replacement for an early shift today?`,
        why: 'There is no history, so this is a first contact based on her role and the number of cafes. Cobbler & Rye is the closest reference and may be named.',
      },
      parts: {
        hook: 'Mirrabel Lane runs 19 cafes that open before seven.',
        pain: 'early shifts that nobody covers',
        task: 'the early shifts',
        topic: 'gaps in the early shift',
        gain: 'an open early shift reaches everyone who is free the evening before',
        since: c.ago(6, '08:00'),
      },
    });
  }

  // ----- Dunmere Print Works: too small -----
  {
    const co = w.company({
      name: 'Dunmere Print Works',
      domain: 'dunmere.example',
      country: 'United Kingdom',
      city: 'Derby',
      industry: 'Printing',
      employees: 95,
      about: 'A printing company with two sites.',
      lifecycle: 'other',
    });
    const alan = w.person(co, 'Alan Prowse', 'Production Manager', '+44 1632 960845');
    const lead = w.name('dunmere', w.lead(alan, 'unqualified', c.ago(52, '14:00')));
    const talk = c.ago(52, '13:40');
    w.call(
      alan,
      talk,
      7,
      'Call with Alan Prowse',
      'Two sites, 95 people, fixed shifts that hardly change. No need. Agreed to leave it.'
    );
    w.story(lead, {
      summary: [
        `Closed on ${c.day(talk)}: no need, and too small.`,
        'Two sites with fixed shifts that hardly ever change.',
        'Nothing is open.',
      ],
      sentiment: 'low',
      action: `Leave it closed, as agreed on ${c.day(talk)}, unless Dunmere opens more sites.`,
      draft: {
        subject: 'closing the file on Dunmere',
        body: `Hi Alan,

As agreed, I have closed the file. Fixed shifts at two sites don't need planning software.

If you open a third site or the shifts start to vary, that changes.

Would you mind telling me if it comes to that?`,
        why: `The call on ${c.day(talk)} ended with a clear no for good reasons. If you write at all, keep it to a friendly close.`,
      },
      parts: {
        hook: 'Dunmere prints at two sites with fixed shifts.',
        pain: 'shifts that hardly change',
        task: 'the shift plan',
        topic: 'fixed shifts at two sites',
        gain: 'nothing changes until there are more sites',
        since: talk,
      },
    });
  }
}
