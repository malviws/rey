import type { EngagementRecord, LeadDetail } from './hubspot';
import type { FirefliesTranscript } from './fireflies';

export type TimelineItem =
  | {
      type: 'email';
      id: string;
      ts: number;
      iso: string;
      subject: string;
      body: string;
      direction: 'INCOMING' | 'OUTGOING' | null;
      from: string;
      to: string;
      status: string | null;
    }
  | { type: 'note'; id: string; ts: number; iso: string; body: string }
  | {
      type: 'call';
      id: string;
      ts: number;
      iso: string;
      title: string;
      body: string;
      durationMs: number | null;
      direction: string | null;
      disposition: string | null;
      status: string | null;
    }
  | {
      type: 'meeting';
      id: string;
      ts: number;
      iso: string;
      title: string;
      body: string;
      outcome: string | null;
      startTime: string | null;
      endTime: string | null;
    }
  | {
      type: 'task';
      id: string;
      ts: number;
      iso: string;
      subject: string;
      body: string;
      status: string | null;
      priority: string | null;
    }
  | {
      type: 'meeting_transcript';
      id: string;
      ts: number;
      iso: string;
      title: string;
      durationMin: number;
      participants: string[];
      overview: string;
      transcriptId: string;
    };

export interface TimelineSummary {
  emails: number;
  notes: number;
  calls: number;
  meetings: number;
  tasks: number;
}

function pickTimestamp(rec: EngagementRecord): { iso: string; ts: number } {
  const iso = rec.properties.hs_timestamp || rec.properties.hs_createdate || rec.createdAt || '';
  const ts = iso ? new Date(iso).getTime() : 0;
  return { iso, ts: Number.isFinite(ts) ? ts : 0 };
}

/** Readable text from the HTML that HubSpot stores for emails, notes and meetings. */
export function stripHtml(html: string | null | undefined): string {
  if (!html) return '';
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeEmail(rec: EngagementRecord): TimelineItem {
  const { iso, ts } = pickTimestamp(rec);
  const p = rec.properties;
  const text = p.hs_email_text;
  const body = text && text.trim() ? text : stripHtml(p.hs_email_html);
  const direction = p.hs_email_direction === 'INCOMING_EMAIL' ? 'INCOMING'
    : p.hs_email_direction === 'EMAIL' ? 'OUTGOING'
    : (p.hs_email_direction as 'INCOMING' | 'OUTGOING' | null) ?? null;
  return {
    type: 'email',
    id: rec.id,
    ts,
    iso,
    subject: p.hs_email_subject || '(no subject)',
    body,
    direction,
    from: p.hs_email_from_email || '',
    to: p.hs_email_to_email || '',
    status: p.hs_email_status || null,
  };
}

function normalizeNote(rec: EngagementRecord): TimelineItem {
  const { iso, ts } = pickTimestamp(rec);
  return {
    type: 'note',
    id: rec.id,
    ts,
    iso,
    body: stripHtml(rec.properties.hs_note_body),
  };
}

function normalizeCall(rec: EngagementRecord): TimelineItem {
  const { iso, ts } = pickTimestamp(rec);
  const p = rec.properties;
  return {
    type: 'call',
    id: rec.id,
    ts,
    iso,
    title: p.hs_call_title || 'Call',
    body: stripHtml(p.hs_call_body),
    durationMs: p.hs_call_duration ? Number(p.hs_call_duration) : null,
    direction: p.hs_call_direction || null,
    disposition: p.hs_call_disposition || null,
    status: p.hs_call_status || null,
  };
}

function normalizeMeeting(rec: EngagementRecord): TimelineItem {
  const { iso, ts } = pickTimestamp(rec);
  const p = rec.properties;
  return {
    type: 'meeting',
    id: rec.id,
    ts,
    iso,
    title: p.hs_meeting_title || 'Meeting',
    body: stripHtml(p.hs_meeting_body),
    outcome: p.hs_meeting_outcome || null,
    startTime: p.hs_meeting_start_time || null,
    endTime: p.hs_meeting_end_time || null,
  };
}

function normalizeTask(rec: EngagementRecord): TimelineItem {
  const { iso, ts } = pickTimestamp(rec);
  const p = rec.properties;
  return {
    type: 'task',
    id: rec.id,
    ts,
    iso,
    subject: p.hs_task_subject || 'Task',
    body: stripHtml(p.hs_task_body),
    status: p.hs_task_status || null,
    priority: p.hs_task_priority || null,
  };
}

function transcriptItem(t: FirefliesTranscript): TimelineItem {
  const iso = t.dateString || '';
  const ts = iso ? new Date(iso).getTime() : 0;
  const overview = t.summary?.overview || t.summary?.short_summary || '';
  return {
    type: 'meeting_transcript',
    id: `fireflies-${t.id}`,
    ts: Number.isFinite(ts) ? ts : 0,
    iso,
    title: t.title,
    durationMin:
      typeof t.duration === 'number' && Number.isFinite(t.duration) ? Math.round(t.duration) : 0,
    participants: t.participants || [],
    overview,
    transcriptId: t.id,
  };
}

export function buildTimeline(
  engagements: LeadDetail['engagements'],
  transcripts: FirefliesTranscript[] = []
): TimelineItem[] {
  const items: TimelineItem[] = [];
  items.push(...engagements.emails.map(normalizeEmail));
  items.push(...engagements.notes.map(normalizeNote));
  items.push(...engagements.calls.map(normalizeCall));
  items.push(...engagements.meetings.map(normalizeMeeting));
  items.push(...engagements.tasks.map(normalizeTask));
  items.push(...transcripts.map(transcriptItem));
  return items.sort((a, b) => b.ts - a.ts);
}

export function timelineSummary(engagements: LeadDetail['engagements']): TimelineSummary {
  return {
    emails: engagements.emails.length,
    notes: engagements.notes.length,
    calls: engagements.calls.length,
    meetings: engagements.meetings.length,
    tasks: engagements.tasks.length,
  };
}
