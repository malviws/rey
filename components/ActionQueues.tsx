'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, ChevronRight, Lock, Mail, Phone, Shuffle, Snowflake, type LucideIcon } from 'lucide-react';
import { postJson, toUiError, type UiError } from '@/lib/clientFetch';
import { daysAgo, daysSince, localDateKey } from '@/lib/dates';
import { leadDisplayName, leadStageName, relativeTime } from '@/lib/format';
import { stuckInStage, type CategorisedLeads } from '@/lib/insights';
import type { ScoredLead } from '@/lib/score';
import { ScoreDot } from './Badge';
import { Button, Empty } from './ui';

type QueueKey = 'awaitsReply' | 'callList' | 'goingCold' | 'stuckInStage';

const QUEUES: Array<{
  key: QueueKey;
  title: string;
  Icon: LucideIcon;
  open: boolean;
  description: string;
  /** Rows shown before "Show all". */
  first: number;
}> = [
  {
    key: 'awaitsReply',
    title: 'Replies owed',
    Icon: Mail,
    open: true,
    description: 'They wrote within the last 14 days and have no answer yet.',
    first: 10,
  },
  {
    key: 'callList',
    title: "Today's call list",
    Icon: Phone,
    open: true,
    description: 'Up to 20 leads, mixed from hot, warm and cold. New every day.',
    first: 20,
  },
  {
    key: 'goingCold',
    title: 'Going cold',
    Icon: Snowflake,
    open: false,
    description: 'Silent for 21 to 45 days. Revive them, or ask for a yes or no.',
    first: 10,
  },
  {
    key: 'stuckInStage',
    title: 'Stuck in stage',
    Icon: Lock,
    open: false,
    description: 'Hot or warm, but in the same stage for 21 days or more.',
    first: 10,
  },
];

interface Props {
  data: CategorisedLeads;
  stages: Record<string, string>;
  /** Leads and contacts with a call, email, note or task of yours today. */
  todayActionLeadIds: string[];
  todayActionContactIds: string[];
  /** Leads ticked off by hand. */
  manualDoneLeadIds: string[];
}

export function ActionQueues({ data, stages, todayActionLeadIds, todayActionContactIds, manualDoneLeadIds }: Props) {
  const [ticked, setTicked] = useState(() => new Set(manualDoneLeadIds));
  const doneLeads = new Set(todayActionLeadIds);
  const doneContacts = new Set(todayActionContactIds);

  const isDone = ({ lead, lastActivityIso }: ScoredLead): boolean => {
    if (ticked.has(lead.id) || doneLeads.has(lead.id)) return true;
    const contactId = lead.properties.hs_primary_contact_id;
    if (contactId && doneContacts.has(contactId)) return true;
    // HubSpot's own summary of the last activity can lag behind, so it only
    // counts where nothing else is known.
    const type = lead.properties.hs_last_engagement_type;
    return (
      !!lastActivityIso &&
      localDateKey(new Date(lastActivityIso)) === localDateKey() &&
      !!type &&
      OWN_ACTIONS.has(type)
    );
  };
  const tick = (leadId: string, done: boolean) =>
    setTicked(prev => {
      const next = new Set(prev);
      if (done) next.add(leadId);
      else next.delete(leadId);
      return next;
    });

  const filled = QUEUES.filter(q => data[q.key].length > 0);
  if (filled.length === 0) return <Empty>Nothing is waiting for you right now.</Empty>;
  return (
    <div className="space-y-3">
      {filled.map(queue => (
        <Queue key={queue.key} queue={queue} leads={data[queue.key]} stages={stages} isDone={isDone} onTick={tick} />
      ))}
    </div>
  );
}

const OWN_ACTIONS = new Set([
  'CALL',
  'OUTGOING_CALL',
  'OUTGOING_EMAIL',
  'EMAIL',
  'NOTE',
  'SALES_NOTE',
  'MEETING_BOOKED',
  'SALES_MEETING',
  'TASK_COMPLETED',
]);

function Queue({
  queue,
  leads,
  stages,
  isDone,
  onTick,
}: {
  queue: (typeof QUEUES)[number];
  leads: ScoredLead[];
  stages: Record<string, string>;
  isDone: (s: ScoredLead) => boolean;
  onTick: (leadId: string, done: boolean) => void;
}) {
  const [open, setOpen] = useState(queue.open);
  const [all, setAll] = useState(false);
  const isCallList = queue.key === 'callList';
  const visible = all ? leads : leads.slice(0, queue.first);
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="flex items-center gap-3 px-5 py-3">
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <Chevron className="h-4 w-4 shrink-0 text-muted" aria-hidden />
          <queue.Icon className="h-4 w-4 shrink-0 text-accent" aria-hidden />
          <span className="min-w-0">
            <span className="flex items-baseline gap-2.5">
              <span className="text-sm font-semibold">{queue.title}</span>
              <span className="text-sm font-semibold tabular-nums text-accent">{leads.length}</span>
              {isCallList && (
                <span className="text-xs tabular-nums text-muted">{leads.filter(isDone).length} done today</span>
              )}
            </span>
            <span className="block truncate text-xs text-muted">{queue.description}</span>
          </span>
        </button>
        {isCallList && <ShuffleButton />}
      </div>
      {open && (
        <div>
          {visible.map(s => (
            <QueueRow key={s.lead.id} scored={s} queueKey={queue.key} stages={stages} done={isCallList && isDone(s)} onTick={onTick} />
          ))}
          {leads.length > queue.first && (
            <button
              type="button"
              onClick={() => setAll(a => !a)}
              className="block w-full border-t border-line px-5 py-2.5 text-center text-xs font-medium text-muted transition hover:bg-soft hover:text-ink"
            >
              {all ? 'Show fewer' : `Show all ${leads.length}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function ShuffleButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function shuffle() {
    setBusy(true);
    setMessage(null);
    try {
      const { changed } = await postJson<{ changed: boolean }>('/api/call-list/shuffle');
      if (changed) router.refresh();
      else setMessage('Everyone who fits is on the list already.');
    } catch (e) {
      setMessage(toUiError(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-3">
      {message && (
        <span role="status" className="text-xs text-muted">
          {message}
        </span>
      )}
      <Button Icon={Shuffle} busy={busy} onClick={shuffle} title="Count these as worked through and pick 20 others">
        Shuffle
      </Button>
    </div>
  );
}

function QueueRow({
  scored,
  queueKey,
  stages,
  done,
  onTick,
}: {
  scored: ScoredLead;
  queueKey: QueueKey;
  stages: Record<string, string>;
  done: boolean;
  onTick: (leadId: string, done: boolean) => void;
}) {
  const p = scored.lead.properties;
  const days = daysSince(scored.lastActivityIso);
  const age = days === null ? '' : daysAgo(days);
  const stage = leadStageName(p, stages);

  const middle = {
    awaitsReply: `Wrote ${relativeTime(scored.lastActivityIso)}`,
    callList: null,
    goingCold: stage,
    stuckInStage: stage,
  }[queueKey];
  const right = {
    awaitsReply: stage,
    callList: null,
    goingCold: `silent for ${days ?? '?'} days`,
    stuckInStage: `for ${stuckInStage(scored.lead).daysInStage ?? '?'} days`,
  }[queueKey];

  return (
    <div className="grid grid-cols-[1fr_1fr_150px_120px] items-center gap-3 border-t border-line px-5 py-2 text-xs transition hover:bg-soft">
      <Link
        href={`/leads/${scored.lead.id}`}
        className={`truncate text-sm font-medium hover:text-accent ${done ? 'text-muted line-through' : ''}`}
      >
        {leadDisplayName(p)}
      </Link>
      <span className="truncate text-muted">
        {p.hs_associated_company_name || p.hs_associated_company_domain || '-'}
      </span>
      <span className="truncate text-muted">
        {queueKey === 'callList' ? <ScoreDot score={scored.score} detail={age} /> : middle}
      </span>
      <span className="flex justify-end text-muted">
        {queueKey === 'callList' ? <DoneButton leadId={scored.lead.id} done={done} onTick={onTick} /> : right}
      </span>
    </div>
  );
}

function DoneButton({
  leadId,
  done,
  onTick,
}: {
  leadId: string;
  done: boolean;
  onTick: (leadId: string, done: boolean) => void;
}) {
  const [failed, setFailed] = useState<UiError | null>(null);

  async function toggle() {
    setFailed(null);
    onTick(leadId, !done);
    try {
      await postJson('/api/call-list/done', { leadId, done: !done });
    } catch (e) {
      onTick(leadId, done);
      setFailed(toUiError(e));
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={done}
      title={failed?.message ?? (done ? 'Mark as not done' : 'Tick off for today')}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
        failed
          ? 'border-urgent text-urgent'
          : done
            ? 'border-good/40 bg-good-tint text-good'
            : 'border-line text-muted hover:border-ink hover:text-ink'
      }`}
    >
      {done && <Check className="h-3 w-3" aria-hidden />}
      {failed ? 'Not saved' : done ? 'Done' : 'Mark called'}
    </button>
  );
}
