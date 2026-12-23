import { CALL_RESULTS } from '../callResults';
import type { World } from './world';

/** What isn't about one lead: calls without a contact, the playbook, the day wrap and new prospects. */

/** Calls and emails that aren't linked to anyone, so the activity goals have something to count. */
export function otherActivity(w: World): void {
  const c = w.clock;
  const email = (at: string, subject: string) =>
    w.add(
      'emails',
      {
        hs_timestamp: at,
        hs_email_subject: subject,
        hs_email_text: '',
        hs_email_direction: 'EMAIL',
        hs_email_status: 'SENT',
      },
      at
    );

  w.call(null, c.today(45, 8), 2, 'Switchboard, hotel group in Kent', 'Asked for the head of operations. Best after three.');
  w.call(null, c.today(70, 7), 0, 'Reception, bakery chain in Devon', 'No answer.', CALL_RESULTS.noAnswer);
  w.call(null, c.today(120, 5), 3, 'Switchboard, garden centre group in Essex', 'Got the direct number of the HR manager.');
  w.call(null, c.today(175, 4), 1, 'Reception, care home group in Fife', 'Left a message.', CALL_RESULTS.voicemail);
  w.call(null, c.today(215, 3), 4, 'Switchboard, cinema group in Kent', 'They plan with paper. Name of the operations manager noted.');
  email(c.today(100, 6), 'Rotas in your eight garden centres');
  email(c.today(225, 2), 'Weekend cover in your cinemas');

  // Earlier in the same week.
  const weekday = new Date(c.nowMs).getDay();
  const perDay = [
    { calls: 4, emails: 5 },
    { calls: 11, emails: 6 },
    { calls: 9, emails: 7 },
    { calls: 12, emails: 5 },
  ];
  const daysSoFar = weekday === 0 ? 6 : weekday - 1;
  for (let back = 1; back <= daysSoFar; back++) {
    const at = new Date(c.nowMs);
    at.setDate(at.getDate() - back);
    if (at.getDay() === 6) continue;
    const n = perDay[(back - 1) % perDay.length];
    const time = (hour: number, minute: number) =>
      new Date(at.getFullYear(), at.getMonth(), at.getDate(), hour, minute).toISOString();
    for (let i = 0; i < n.calls; i++) {
      w.call(null, time(9 + Math.floor(i / 2), 10 + (i % 2) * 25), 2, 'Switchboard', '', i % 3 === 0 ? CALL_RESULTS.noAnswer : CALL_RESULTS.connected);
    }
    for (let i = 0; i < n.emails; i++) email(time(14, 5 + i * 8), 'First email');
  }
}

export function overviewAnswers(w: World): void {
  const c = w.clock;
  const lead = (key: string) => w.objects.leads.get(w.id(key))!.properties;
  const silentFor = (key: string) => c.daysSince(lead(key).hs_last_engagement_timestamp ?? '');
  const inStageFor = (key: string) => c.daysSince(lead(key).hs_v2_date_entered_current_stage ?? '');
  const days = (n: number) => (n === 1 ? '1 day' : `${n} days`);

  const demoAt = w.objects.meetings.get(w.id('quillstone-demo'))!.properties.hs_meeting_start_time ?? '';
  const demoToday = c.iso(demoAt) === c.iso(new Date(c.nowMs).toISOString());
  const demoWhen = demoToday ? `today at ${c.time(demoAt)}` : `on ${c.weekday(demoAt)} at ${c.time(demoAt)}`;

  const pick = (type: string, key: string, action: string, reason: string, estimateMin: number) => ({
    type,
    action,
    reason,
    estimateMin,
    leadId: w.id(key),
    leadName: [lead(key).hs_associated_contact_firstname, lead(key).hs_associated_contact_lastname].join(' '),
    company: lead(key).hs_associated_company_name ?? '',
  });

  w.answer('playbook', '', {
    brief: `Quillstone Hotels has its product demo ${demoWhen}, and four people are waiting for a reply. Dana Whitcomb at Hollin Ridge has waited longest, ${days(silentFor('hollin'))} now, and Grace Holloway at Pellworth Pharmacies wrote yesterday. Martin Eccleshall at Halcyon Grove clicked a link in your email last night, so he is the call to make first. I'd start with the Quillstone brief, then reply to Dana.`,
    picks: [
      {
        type: 'meeting',
        action: `Read the brief for the Quillstone Hotels demo at ${c.time(demoAt)}`,
        reason: demoToday ? 'Your next meeting, and the only demo today.' : 'Your next meeting.',
        estimateMin: 2,
        meetingId: w.id('quillstone-demo'),
      },
      pick('reply', 'hollin', 'Reply to Dana Whitcomb at Hollin Ridge', `Waiting for ${days(silentFor('hollin'))}, longer than anyone else.`, 4),
      pick('reply', 'pellworth', 'Reply to Grace Holloway at Pellworth Pharmacies', 'Wrote yesterday, while the topic is fresh.', 4),
      pick('call', 'halcyon', 'Call Martin Eccleshall at Halcyon Grove', 'Clicked a link in your email yesterday evening.', 5),
      pick('call', 'orsen', 'Call Svenja Albers at Orsen Facility Services', 'Opened your email yesterday, no conversation so far.', 5),
      pick('sequence', 'vossmere', 'Plan a revival sequence for Katrin Ellwanger at Vossmere', `Silent for ${days(silentFor('vossmere'))} after a connected call.`, 8),
      pick('unfreeze', 'rillamere', 'Get Giulia Bassani at Rillamere Cove moving', `${days(inStageFor('rillamere'))} in Connected, last call ${days(silentFor('rillamere'))} ago.`, 12),
      pick('breakup', 'tessaro', 'Ask Paolo Renzetti at Tessaro for a yes or no', `Opened an email ${days(silentFor('tessaro'))} ago, nothing since.`, 6),
    ],
  });

  // The day wrap repeats the numbers above it, so they are counted the same way.
  const start = new Date(c.nowMs);
  start.setHours(0, 0, 0, 0);
  const isToday = (iso: string | null | undefined) => {
    const t = Date.parse(iso ?? '');
    return t >= start.getTime() && t < start.getTime() + 86_400_000;
  };
  const calls = [...w.objects.calls.values()].filter(r => isToday(r.properties.hs_timestamp)).length;
  const emails = [...w.objects.emails.values()].filter(
    r => r.properties.hs_email_direction === 'EMAIL' && isToday(r.properties.hs_timestamp)
  ).length;
  w.answer('wrap', '', {
    summary: `${calls} calls and ${emails} emails went out today. Helen Ashdown at Ellerwick moved to Qualified, and Isla Farquhar at Greyfin is now Connected, so the pipeline moved in two places. The replies are what is left: four people wrote and have no answer yet.`,
    highlights: [
      'Moved Helen Ashdown (Ellerwick) to Qualified',
      'Moved Isla Farquhar (Greyfin) to Connected',
      `${calls} calls made, ${emails} emails sent`,
    ],
    tomorrows_focus:
      'Clear the four replies before nine, starting with Dana Whitcomb at Hollin Ridge, who has waited longest. After that, the leads going cold.',
  });

  w.answer('prospects', '', {
    candidates: [
      {
        name: 'Marlpit Hostels',
        domain: 'marlpit-hostels.example',
        hq_country: 'United Kingdom',
        industry: 'Hotels and hostels',
        size: 'about 420 employees, 17 hostels',
        fit_signals: ['17 hostels in nine cities', 'Reception staffed around the clock'],
        timing_signals: ['Three new hostels announced for next year'],
        fit_rationale: 'Hourly staff on 17 sites, open day and night, and growing.',
        contact_role: 'Head of Operations',
        sources: ['https://www.marlpit-hostels.example/about', 'https://www.marlpit-hostels.example/news/new-hostels'],
      },
      {
        name: 'Aldermere Dental',
        domain: 'aldermere-dental.example',
        hq_country: 'United Kingdom',
        industry: 'Health care',
        size: 'about 610 employees, 44 practices',
        fit_signals: ['44 practices, most of them open six days a week', 'Assistants work at several practices'],
        timing_signals: ['Took over nine practices this year'],
        fit_rationale: 'Many small sites that share staff, with nine new ones to bring in.',
        contact_role: 'HR Director',
        sources: ['https://www.aldermere-dental.example/practices'],
      },
      {
        name: 'Brackenmoor Forecourts',
        domain: 'brackenmoor.example',
        hq_country: 'United Kingdom',
        industry: 'Petrol stations and convenience',
        size: 'about 780 employees, 52 stations',
        fit_signals: ['52 stations, half of them open all night', 'Two people per shift required at night'],
        timing_signals: ['Advertises for 60 night-shift positions'],
        fit_rationale: 'Night shifts on 52 sites with a fixed minimum of two people.',
        contact_role: 'Retail Operations Director',
        sources: ['https://www.brackenmoor.example/jobs', 'https://www.brackenmoor.example/about-us'],
      },
      {
        name: 'Vossmere Laundries',
        domain: 'vossmere.example',
        hq_country: 'Germany',
        industry: 'Laundry services',
        size: 'about 280 employees, 6 sites',
        fit_signals: ['Six laundries working for hospitals', 'Weekend shifts'],
        timing_signals: [],
        fit_rationale: 'Hourly staff on six sites with weekend work.',
        contact_role: 'Managing Director',
        sources: ['https://www.vossmere.example/standorte'],
      },
      {
        name: 'Osterby Bus',
        domain: 'osterby-bus.example',
        hq_country: 'Denmark',
        industry: 'Public transport',
        size: 'about 1,150 employees, 8 depots',
        fit_signals: ['Eight depots', 'Drivers with fixed rest times'],
        timing_signals: ['Won the contract for 14 more routes'],
        fit_rationale: 'Drivers at eight depots with legal rest times, and more routes to staff.',
        contact_role: 'Operations Director',
        sources: ['https://www.osterby-bus.example/nyheder/ruter'],
      },
      {
        name: 'Tidewell Spas',
        domain: 'tidewell.example',
        hq_country: 'Ireland',
        industry: 'Leisure and wellness',
        size: 'about 340 employees, 9 spas',
        fit_signals: ['Nine day spas', 'Therapists with different qualifications'],
        timing_signals: ['New head of operations since last month'],
        fit_rationale: 'Qualified staff on nine sites, and a new head of operations.',
        contact_role: 'Head of Operations',
        sources: ['https://www.tidewell.example/our-spas', 'https://www.tidewell.example/press'],
      },
      {
        name: 'Kilnford Veterinary',
        domain: 'kilnford-vets.example',
        hq_country: 'United Kingdom',
        industry: 'Veterinary services',
        size: 'about 520 employees, 31 clinics',
        fit_signals: ['31 clinics, five with a night service', 'On-call shifts at weekends'],
        timing_signals: ['Opens two clinics next quarter'],
        fit_rationale: 'On-call and night shifts across 31 clinics.',
        contact_role: 'People Director',
        sources: ['https://www.kilnford-vets.example/clinics'],
      },
      {
        name: 'Corvane Car Parks',
        domain: 'corvane.example',
        hq_country: 'Netherlands',
        industry: 'Parking',
        size: 'about 260 employees, 38 car parks',
        fit_signals: ['38 staffed car parks', 'Shifts from six in the morning until midnight'],
        timing_signals: [],
        fit_rationale: 'Small teams on 38 sites, with long opening hours.',
        contact_role: 'Head of Operations',
        sources: ['https://www.corvane.example/locaties'],
      },
    ],
  });
}
