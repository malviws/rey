import type { FirefliesTranscript } from './fireflies';
import type { MeetingListItem } from '@/components/MeetingList';

/** Shared by the meetings pages: which recording belongs to a meeting, and how recordings are listed. */

const DAY_MS = 86_400_000;

/**
 * The recording closest to the meeting, if one was made within three days of it.
 * Otherwise the newest one with this contact, which the user can change.
 */
export function pickRecording(recordings: FirefliesTranscript[], meetingStart: number): string | null {
  const dated = recordings
    .map(r => ({ id: r.id, at: Date.parse(r.dateString) }))
    .filter(r => Number.isFinite(r.at));
  const near = dated
    .filter(r => Math.abs(r.at - meetingStart) < 3 * DAY_MS)
    .sort((a, b) => Math.abs(a.at - meetingStart) - Math.abs(b.at - meetingStart));
  if (near[0]) return near[0].id;
  return dated.sort((a, b) => b.at - a.at)[0]?.id ?? recordings[0]?.id ?? null;
}

export function recordingItem(r: FirefliesTranscript, href: string, current = false): MeetingListItem {
  const minutes = typeof r.duration === 'number' && r.duration > 0 ? `${Math.round(r.duration)} min` : 'Being processed';
  return {
    key: r.id,
    href,
    title: r.title || '(untitled recording)',
    dateIso: r.dateString,
    detail: (r.participants ?? []).join(', '),
    note: current ? 'Shown above' : minutes,
    current,
  };
}

/** The person to write to after a recorded call: someone from outside the user's company, if there is one. */
export function customerEmail(participants: string[], myEmail: string): string {
  const me = myEmail.toLowerCase();
  const myDomain = me.split('@')[1] ?? '';
  const others = participants.filter(p => p.includes('@') && p.toLowerCase() !== me);
  return others.find(p => p.toLowerCase().split('@')[1] !== myDomain) ?? others[0] ?? '';
}
