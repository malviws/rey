import type {
  BetaMessageParam,
  BetaToolResultBlockParam,
  MessageCreateParamsStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { memoryMap } from './cache';
import { assertComplete, brokeOff, getClaude, requestSettings } from './claude';
import { getConfig, isSampleMode, logError } from './config';
import { daysAgo, daysSince, localDateKey, todayForPrompt } from './dates';
import { loadDayPlan } from './dayPlan';
import { dealOutcome } from './dealReview';
import { friendlyError } from './errors';
import { findTranscriptsForContactEmail } from './fireflies';
import { formatMoney, leadDisplayName, leadStageName } from './format';
import { DEAL_REVIEW_PROPERTIES, getHubSpotClient, HubSpotError } from './hubspot';
import { stuckInStage, warmestFirst } from './insights';
import { isObject } from './json';
import { firstNameOf, sellerBlock, sellerIntro, type SellerProfile } from './profile';
import { MATERIAL_NOTE, trimText } from './promptContext';
import { sampleChatAnswer } from './sample/chat';
import type { Score, ScoredLead } from './score';
import { buildTimeline, stripHtml, type TimelineItem } from './timeline';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface StreamEvent {
  kind: 'text_delta' | 'tool_use' | 'done' | 'error';
  text?: string;
  tool?: string;
  error?: string;
}

function systemPrompt(p: SellerProfile): string {
  const me = firstNameOf(p);
  return `You are Rey, the assistant of ${sellerIntro(p)}. You know ${me}'s HubSpot pipeline.

${sellerBlock(p)}

A snapshot of the current pipeline follows below. Use it to answer ${me}'s questions.

If a question needs more than the snapshot has, such as who attends a meeting, what a lead wrote last or what is holding up a deal, call the matching tool. Don't tell ${me} to open a page if a tool can fetch the answer. Don't make anything up.

Tools:
- get_meeting_detail(meetingId): the whole meeting record: attendees with name, role and company, the description, and the contact's recent history.
- get_lead_detail(leadId): the whole lead record: contact, recent history (the last 10 or so items) and recorded meetings.
- get_deal_detail(dealId): the whole deal record: amount, stage, dates, contacts and recent history.

${MATERIAL_NOTE}

Tone: peer to peer, terse, concrete. No filler, no "as an AI assistant", no greeting. Just answer. Reply in the language of the question.

Confidentiality: you may talk to ${me} about any lead or deal by name. In a text meant for a customer, never name other leads or customers and never describe their results or problems, unless the proof points in the seller block name them.

Format: plain text. Short bullet lists when you list leads or deals, prose otherwise. Bold is fine. No headings, tables or code fences, no em-dashes (—). Under 250 words unless the question really needs more.`;
}

const SNAPSHOT_TTL_MS = 60_000;

/** Open deals, the one that should close next first. */
async function dealLines(ownerId: number): Promise<string[]> {
  const hs = getHubSpotClient();
  let deals, pipelines;
  try {
    [deals, pipelines] = await Promise.all([
      hs.searchAllDealsByOwner(ownerId, [...DEAL_REVIEW_PROPERTIES, 'notes_last_contacted']),
      hs.getDealPipelines(),
    ]);
  } catch (e) {
    // Questions about leads still work with a key that may not read deals.
    if (e instanceof HubSpotError && e.status === 403) return ['OPEN DEALS: unknown, the HubSpot key has no permission to read deals', ''];
    throw e;
  }

  const { currency } = getConfig().hubspot.account;
  const open = deals
    .map(deal => {
      const stages = pipelines.find(x => x.id === deal.properties.pipeline)?.stages;
      return { id: deal.id, p: deal.properties, stage: stages?.find(s => s.id === deal.properties.dealstage) };
    })
    .filter(d => dealOutcome(d.stage) === 'open')
    .sort((a, b) => (a.p.closedate || '9999').localeCompare(b.p.closedate || '9999'));
  if (open.length === 0) return ['OPEN DEALS: none', ''];
  return [
    `OPEN DEALS, NEXT CLOSE DATE FIRST (${open.length}):`,
    ...open.slice(0, 25).map(({ id, p, stage }) =>
      [
        `  - [${id}] ${p.dealname || '(deal without a name)'}: ${p.amount ? formatMoney(p.amount, p.deal_currency_code || currency) : 'no amount'}`,
        `stage ${stage?.label ?? 'unknown'}`,
        p.closedate ? `close date ${localDateKey(new Date(p.closedate))}` : 'no close date',
        `created ${daysAgo(daysSince(p.createdate))}`,
        p.notes_last_contacted && `last contact ${daysAgo(daysSince(p.notes_last_contacted))}`,
        p.hs_next_step && `next step: ${trimText(p.hs_next_step, 200)}`,
      ]
        .filter(Boolean)
        .join(', ')
    ),
    '',
  ];
}

/** The pipeline in a page of text: next meetings, open deals and the leads that need something, with IDs for the tools. */
async function pipelineSnapshot(ownerId: number): Promise<string> {
  const cache = memoryMap<{ ts: number; text: string }>('ask-rey-snapshot');
  const hit = cache.get('snapshot');
  if (hit && Date.now() - hit.ts < SNAPSHOT_TTL_MS) return hit.text;

  const hs = getHubSpotClient();
  const [{ scored, categorised: queues, meetings, stages }, deals] = await Promise.all([
    loadDayPlan(ownerId),
    dealLines(ownerId),
  ]);

  // The search result doesn't say who attends, so each meeting is read once more.
  const meetingLines = await Promise.all(
    meetings.map(async m => {
      const start = new Date(m.startTime);
      const day = start.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
      const time = start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      let who = '';
      let description = '';
      try {
        const meeting = await hs.getMeeting(m.id);
        description = stripHtml(meeting.properties.hs_meeting_body).replace(/\s+/g, ' ');
        const contactId = meeting.associations?.contacts?.results?.[0]?.id;
        if (contactId) {
          const c = (await hs.getContact(contactId)).properties;
          const name = [c.firstname, c.lastname].filter(Boolean).join(' ') || c.email || '';
          who = ` with ${name}${c.company ? ` (${c.company})` : ''}`;
        }
      } catch {
        /* the meeting is still useful without its attendee */
      }
      return (
        `  - [${m.id}] ${day} ${time}: ${m.title}${who}` +
        (description ? `\n      ${trimText(description, 240)}` : '')
      );
    })
  );

  const count = (score: Score) => scored.filter(s => s.score === score).length;
  const lines = [
    `TODAY: ${todayForPrompt()}`,
    `LEADS: ${scored.length}, of which ${count('hot')} hot (last contact within 7 days), ${count('warm')} warm (within 30 days), ${count('cold')} cold (longer ago, or never)`,
    '',
  ];
  if (meetingLines.length > 0) {
    lines.push(`MEETINGS IN THE NEXT 7 DAYS (${meetingLines.length}):`, ...meetingLines, '');
  }
  lines.push(...deals);
  const block = (title: string, items: ScoredLead[], max: number, signal: (s: ScoredLead) => string) => {
    if (items.length === 0) return;
    lines.push(`${title} (${items.length}):`);
    for (const s of items.slice(0, max)) {
      const p = s.lead.properties;
      const company = p.hs_associated_company_name || p.hs_associated_company_domain || 'unknown company';
      lines.push(
        `  - [${s.lead.id}] ${leadDisplayName(p)}, ${company}, stage ${leadStageName(p, stages)}: ${signal(s)}`
      );
    }
    lines.push('');
  };
  const lastSignal = (s: ScoredLead) => {
    const t = s.lead.properties.hs_last_engagement_type;
    const what =
      t === 'EMAIL_CLICK'
        ? 'clicked a link'
        : t === 'EMAIL_OPEN'
          ? 'opened an email'
          : t === 'OUTGOING_EMAIL'
            ? 'was sent an email, no reply'
            : (t || 'last activity').toLowerCase().replace(/_/g, ' ');
    return `${what} ${daysAgo(daysSince(s.lastActivityIso))}`;
  };
  const hot = scored.filter(s => s.score === 'hot');
  block('HOT LEADS, LATEST CONTACT FIRST', hot, 25, lastSignal);
  block('REPLIES OWED', queues.awaitsReply, 12, s => `wrote ${daysAgo(daysSince(s.lastActivityIso))}`);
  block('CALL CANDIDATES THAT ARE NOT HOT', warmestFirst(queues.callList).filter(s => s.score !== 'hot'), 15, lastSignal);
  block('GOING COLD', queues.goingCold, 10, s => `silent for ${daysSince(s.lastActivityIso) ?? '?'} days`);
  block('STUCK IN A STAGE', queues.stuckInStage, 10, s => `${stuckInStage(s.lead).daysInStage ?? '?'} days in this stage`);

  const text = lines.join('\n').trim();
  cache.set('snapshot', { ts: Date.now(), text });
  return text;
}

// ----- Tools -----

const TOOLS = [
  {
    name: 'get_meeting_detail',
    description:
      "Full details of one upcoming meeting from the snapshot: attendees with name, role and company, the description, and the contact's recent history (the last 10 or so emails, notes, calls and meetings). Call this for any question about a specific meeting that needs more than its line in the snapshot.",
    input_schema: {
      type: 'object',
      properties: {
        meetingId: { type: 'string', description: 'The number in [brackets] in front of the meeting in the snapshot.' },
      },
      required: ['meetingId'],
    },
    eager_input_streaming: true,
  },
  {
    name: 'get_lead_detail',
    description:
      'Full details of one lead: contact name, email, role, company and pipeline stage, the last 10 or so items of the history with their text, and recorded meetings. Call this for any question about what a lead said, what was discussed, or for writing to them.',
    input_schema: {
      type: 'object',
      properties: {
        leadId: { type: 'string', description: 'The number in [brackets] in front of the lead in the snapshot.' },
      },
      required: ['leadId'],
    },
    eager_input_streaming: true,
  },
  {
    name: 'get_deal_detail',
    description:
      'Full details of one deal: amount, stage, dates, the people involved with their roles, and the last 15 or so items logged on the deal, its company and its contacts, with their text. Call this for any question about what is holding up a deal, who decides, or what to do next on it.',
    input_schema: {
      type: 'object',
      properties: {
        dealId: { type: 'string', description: 'The number in [brackets] in front of the deal in the snapshot.' },
      },
      required: ['dealId'],
    },
    eager_input_streaming: true,
  },
];

function historyLine(item: TimelineItem): { date: string; type: string; text: string } {
  const date = item.iso ? localDateKey(new Date(item.iso)) : 'unknown';
  const join = (...parts: Array<string | null | undefined>) => parts.filter(Boolean).join(' | ');
  switch (item.type) {
    case 'email':
      return {
        date,
        type: item.direction === 'INCOMING' ? 'email received' : 'email sent',
        text: join(item.subject, trimText(item.body, 700)),
      };
    case 'note':
      return { date, type: 'note', text: trimText(item.body || '(empty)', 700) };
    case 'call':
      return { date, type: 'call', text: join(item.title, trimText(item.body, 500)) };
    case 'meeting':
      return { date, type: 'meeting', text: join(item.title, item.outcome, trimText(item.body, 500)) };
    case 'task':
      return { date, type: 'task', text: join(item.subject, item.status) };
    case 'meeting_transcript':
      return { date, type: 'recorded meeting', text: join(item.title, trimText(item.overview, 700)) };
  }
}

async function meetingDetail(meetingId: string): Promise<unknown> {
  const hs = getHubSpotClient();
  const m = await hs.getMeeting(meetingId);
  const contactIds = (m.associations?.contacts?.results ?? []).map(a => a.id);
  const contacts = await Promise.all(contactIds.map(id => hs.getContact(id).catch(() => null)));
  const history = contactIds[0]
    ? await hs
        .getContactEngagementsFull(contactIds[0])
        .then(r => buildTimeline(r.engagements).slice(0, 10).map(historyLine))
        .catch(() => 'The history could not be read from HubSpot.')
    : [];
  return {
    title: m.properties.hs_meeting_title || '(untitled)',
    start: m.properties.hs_meeting_start_time || '',
    end: m.properties.hs_meeting_end_time || '',
    description: trimText(stripHtml(m.properties.hs_meeting_body), 2000),
    attendees: contacts.flatMap(c =>
      c
        ? [
            {
              name: [c.properties.firstname, c.properties.lastname].filter(Boolean).join(' '),
              email: c.properties.email || '',
              role: c.properties.jobtitle || '',
              company: c.properties.company || '',
            },
          ]
        : []
    ),
    recent_history: history,
  };
}

async function leadDetail(leadId: string): Promise<unknown> {
  const hs = getHubSpotClient();
  const detail = await hs.getLeadDetail(leadId);
  const p = detail.lead.properties;
  const c = detail.contact?.properties;
  const email = c?.email || p.hs_associated_contact_email || '';
  const transcripts = await findTranscriptsForContactEmail(email);
  return {
    name: leadDisplayName(p),
    company: p.hs_associated_company_name || p.hs_associated_company_domain || '',
    role: p.hs_contact_job_title || c?.jobtitle || '',
    stage: detail.stageName,
    email,
    recent_history: buildTimeline(detail.engagements).slice(0, 10).map(historyLine),
    recorded_meetings: transcripts.slice(0, 3).map(t => ({
      date: t.dateString?.slice(0, 10) || '',
      title: t.title,
      participants: t.participants || [],
      overview: trimText(t.summary?.overview || t.summary?.short_summary || '', 800),
    })),
  };
}

async function dealDetail(dealId: string): Promise<unknown> {
  const { deal, company, contacts, engagements, stage } = await getHubSpotClient().getDealReviewBundle(dealId);
  const p = deal.properties;
  const day = (iso: string | null | undefined) => (iso ? localDateKey(new Date(iso)) : '');
  return {
    name: p.dealname || '(deal without a name)',
    company: company?.properties.name || '',
    amount: p.amount ? formatMoney(p.amount, p.deal_currency_code || getConfig().hubspot.account.currency) : '',
    stage: stage?.label || '',
    created: day(p.createdate),
    close_date: day(p.closedate),
    next_step: p.hs_next_step || '',
    description: trimText(p.description || '', 1000),
    contacts: contacts.map(c => ({
      name: [c.properties.firstname, c.properties.lastname].filter(Boolean).join(' '),
      role: c.properties.jobtitle || '',
      email: c.properties.email || '',
    })),
    recent_history: buildTimeline(engagements).slice(0, 15).map(historyLine),
  };
}

async function runTool(name: string, input: unknown): Promise<{ content: string; is_error?: boolean }> {
  const id = (key: string) => {
    const v = isObject(input) ? input[key] : undefined;
    return typeof v === 'string' && /^\d+$/.test(v.trim()) ? v.trim() : null;
  };
  try {
    if (name === 'get_meeting_detail' && id('meetingId')) {
      return { content: JSON.stringify(await meetingDetail(id('meetingId')!)) };
    }
    if (name === 'get_lead_detail' && id('leadId')) {
      return { content: JSON.stringify(await leadDetail(id('leadId')!)) };
    }
    if (name === 'get_deal_detail' && id('dealId')) {
      return { content: JSON.stringify(await dealDetail(id('dealId')!)) };
    }
    return { content: 'Unknown tool, or the ID is missing or not a number.', is_error: true };
  } catch (e) {
    return { content: friendlyError(e).message, is_error: true };
  }
}

// ----- Conversation -----

const MAX_HISTORY = 20;
const MAX_MESSAGE_CHARS = 8_000;
const MAX_TURNS = 6;
const MAX_STREAM_RETRIES = 2;

/** The API wants the first message to come from the user. */
function toApiMessages(messages: ChatMessage[]): BetaMessageParam[] {
  const recent = messages
    .slice(-MAX_HISTORY)
    .map(m => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_CHARS) }))
    .filter(m => m.content.trim() !== '');
  const firstUser = recent.findIndex(m => m.role === 'user');
  return firstUser < 0 ? [] : recent.slice(firstUser);
}

export async function* askReyStream(ownerId: number, messages: ChatMessage[]): AsyncGenerator<StreamEvent> {
  try {
    if (isSampleMode()) {
      yield* sampleStream(messages);
      return;
    }

    const apiMessages = toApiMessages(messages);
    if (apiMessages.length === 0) throw new Error('Type a question first.');
    const snapshot = await pipelineSnapshot(ownerId);
    const client = getClaude();
    const params = {
      ...requestSettings('medium'),
      max_tokens: 32_000,
      // The instructions stay the same for weeks, the snapshot for a minute, so
      // each gets a cache mark of its own.
      system: [
        { type: 'text', text: systemPrompt(getConfig().profile), cache_control: { type: 'ephemeral' } },
        { type: 'text', text: `PIPELINE SNAPSHOT\n\n${snapshot}`, cache_control: { type: 'ephemeral' } },
      ],
      tools: TOOLS,
    };

    let retries = 0;
    for (let turn = 0; turn < MAX_TURNS; ) {
      const stream = client.beta.messages.stream({
        ...params,
        messages: apiMessages,
      } as unknown as MessageCreateParamsStreaming);

      let wroteText = false;
      let message;
      try {
        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            wroteText = true;
            yield { kind: 'text_delta', text: event.delta.text };
          }
        }
        message = await stream.finalMessage();
      } catch (e) {
        // Worth another try as long as nothing has been shown yet.
        if (!brokeOff(e) || wroteText || retries >= MAX_STREAM_RETRIES) throw e;
        retries++;
        continue;
      }
      retries = 0;
      turn++;

      if (message.stop_reason !== 'tool_use') {
        assertComplete(message);
        yield { kind: 'done' };
        return;
      }

      const results: BetaToolResultBlockParam[] = [];
      for (const block of message.content) {
        if (block.type !== 'tool_use') continue;
        yield { kind: 'tool_use', tool: block.name };
        const result = await runTool(block.name, block.input);
        results.push({ type: 'tool_result', tool_use_id: block.id, ...result });
      }
      // The answer goes back exactly as it came, including its thinking blocks.
      apiMessages.push({ role: 'assistant', content: message.content as BetaMessageParam['content'] });
      apiMessages.push({ role: 'user', content: results });
    }
    throw new Error('This question took too many look-ups. Try asking for one lead or meeting at a time.');
  } catch (e) {
    const { status, message } = friendlyError(e);
    if (status !== 409) logError('ask-rey', e);
    yield { kind: 'error', error: message };
  }
}

/** The prepared answers for sample data, sent in small pieces like the real thing. */
async function* sampleStream(messages: ChatMessage[]): AsyncGenerator<StreamEvent> {
  const question = [...messages].reverse().find(m => m.role === 'user')?.content ?? '';
  const { tool, text } = sampleChatAnswer(question);
  const pause = (ms: number) => new Promise(r => setTimeout(r, ms));
  await pause(250);
  if (tool) {
    yield { kind: 'tool_use', tool };
    await pause(500);
  }
  for (const piece of text.match(/\S+\s*|\s+/g) ?? []) {
    yield { kind: 'text_delta', text: piece };
    await pause(12);
  }
  yield { kind: 'done' };
}
