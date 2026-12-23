'use client';

import { useState } from 'react';
import { Calendar, CheckSquare, ExternalLink, Mail, Mic, Phone, StickyNote, type LucideIcon } from 'lucide-react';
import { callResultLabel } from '@/lib/callResults';
import { formatStageCategory, relativeTime } from '@/lib/format';
import type { TimelineItem } from '@/lib/timeline';
import { useApp } from './AppContext';
import { Empty } from './ui';

const TYPES: Record<TimelineItem['type'], { label: string; Icon: LucideIcon }> = {
  email: { label: 'Email', Icon: Mail },
  note: { label: 'Note', Icon: StickyNote },
  call: { label: 'Call', Icon: Phone },
  meeting: { label: 'Meeting', Icon: Calendar },
  task: { label: 'Task', Icon: CheckSquare },
  meeting_transcript: { label: 'Recording', Icon: Mic },
};

/** Everything that happened with this lead, newest first. */
export function Timeline({ items }: { items: TimelineItem[] }) {
  if (items.length === 0) return <Empty>No emails, calls, meetings, notes or tasks with this contact yet.</Empty>;
  return (
    <ol className="overflow-hidden rounded-xl border border-line bg-white">
      {items.map(item => (
        <Entry key={`${item.type}-${item.id}`} item={item} />
      ))}
    </ol>
  );
}

const LONG = 400;

function Entry({ item }: { item: TimelineItem }) {
  const { mode } = useApp();
  const { label, Icon } = TYPES[item.type];
  const { title, meta, body } = describe(item);
  const incoming = item.type === 'email' && item.direction === 'INCOMING';
  const isLong = body.length > LONG || body.split('\n').length > 8;
  const [open, setOpen] = useState(false);

  return (
    <li className="border-b border-line px-5 py-3.5 last:border-b-0">
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
            incoming ? 'bg-accent text-white' : 'bg-soft text-ink'
          }`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate">
              <span className="font-medium">{title || label}</span>
              {meta && <span className="text-muted"> {meta}</span>}
            </p>
            <time dateTime={item.iso} title={new Date(item.iso).toLocaleString('en-GB')} className="shrink-0 text-xs text-muted">
              {relativeTime(item.iso)}
            </time>
          </div>
          {body && (
            <p className={`mt-1 whitespace-pre-wrap leading-relaxed text-ink ${open ? '' : 'line-clamp-[8]'}`}>{body}</p>
          )}
          <div className="mt-1 flex gap-4 text-xs font-medium">
            {isLong && (
              <button type="button" onClick={() => setOpen(o => !o)} className="text-muted underline underline-offset-2 hover:text-ink">
                {open ? 'Show less' : 'Show all'}
              </button>
            )}
            {item.type === 'meeting_transcript' && mode === 'live' && (
              <a
                href={`https://app.fireflies.ai/view/${encodeURIComponent(item.transcriptId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-accent underline underline-offset-2"
              >
                Open in Fireflies <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

/** The headline, a short remark behind it, and the text of an entry. */
function describe(item: TimelineItem): { title: string; meta: string; body: string } {
  switch (item.type) {
    case 'email':
      return {
        title: item.subject,
        meta: item.direction === 'INCOMING' ? 'they wrote' : item.direction === 'OUTGOING' ? 'you wrote' : '',
        body: item.body,
      };
    case 'note':
      return { title: '', meta: '', body: item.body || '(empty)' };
    case 'call': {
      const minutes = item.durationMs ? Math.max(1, Math.round(item.durationMs / 60_000)) : 0;
      return {
        title: item.title,
        meta: [callResultLabel(item.disposition).toLowerCase(), minutes ? `${minutes} min` : ''].filter(Boolean).join(', '),
        body: item.body,
      };
    }
    case 'meeting':
      return {
        title: item.title,
        meta: item.outcome ? formatStageCategory(item.outcome).toLowerCase() : '',
        body: item.body,
      };
    case 'task':
      return {
        title: item.subject,
        meta: item.status === 'COMPLETED' ? 'done' : item.status ? 'open' : '',
        body: item.body,
      };
    case 'meeting_transcript':
      return {
        title: item.title,
        meta: [
          item.durationMin > 0 ? `${item.durationMin} min` : '',
          item.participants.length > 0 ? `with ${item.participants.join(', ')}` : '',
        ]
          .filter(Boolean)
          .join(', '),
        body: item.overview,
      };
  }
}
