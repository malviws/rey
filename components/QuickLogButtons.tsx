'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, CheckSquare, Mic, StickyNote, X } from 'lucide-react';
import { postJson } from '@/lib/clientFetch';
import type { ExtractedActions } from '@/lib/fireflies';
import type { PolishedTask } from '@/lib/quicklog';
import { Button, CopyButton, ErrorNote, Eyebrow, Working } from './ui';
import { useTask } from './useTask';

export interface RecentRecording {
  id: string;
  title: string;
  dateString: string;
}

/**
 * Type a few words, let Rey turn them into a clean note or task, check it, and
 * only then save it to HubSpot. If the last call was recorded, its action
 * items are listed below as text to copy.
 */
export function QuickLogButtons({
  leadId,
  contactId,
  recording,
}: {
  leadId: string;
  contactId: string | null;
  recording: RecentRecording | null;
}) {
  return (
    <section className="space-y-4 rounded-xl border border-line bg-white p-4">
      <Eyebrow className="text-accent">Quick log</Eyebrow>
      {contactId ? (
        <QuickLog leadId={leadId} contactId={contactId} />
      ) : (
        <p className="text-sm text-muted">
          This lead has no contact in HubSpot, so there is nowhere to save notes or tasks.
        </p>
      )}
      {recording && <RecordingActions recording={recording} />}
    </section>
  );
}

type Entry = { kind: 'note'; body: string } | { kind: 'task'; task: PolishedTask };

function QuickLog({ leadId, contactId }: { leadId: string; contactId: string }) {
  const [words, setWords] = useState('');
  const polish = useTask<Entry>();
  const save = useTask<{ id: string; sample: boolean }>();
  // The entry as edited on screen; the polished version is the starting point.
  const [entry, setEntry] = useState<Entry | null>(null);

  async function start(kind: Entry['kind']) {
    const text = words.trim();
    if (!text) return;
    const result = await polish.run(async signal => {
      const url = `/api/quicklog/${kind}?action=polish`;
      if (kind === 'note') {
        const { body } = await postJson<{ body: string }>(url, { leadId, keyphrase: text }, signal);
        return { kind: 'note', body } as Entry;
      }
      return { kind: 'task', task: await postJson<PolishedTask>(url, { leadId, keyphrase: text }, signal) } as Entry;
    });
    if (result) {
      save.setData(null);
      setEntry(result);
    }
  }

  function store() {
    if (!entry) return;
    void save.run(signal => {
      const body =
        entry.kind === 'note' ? { contactId, body: entry.body } : { contactId, ...entry.task };
      return postJson(`/api/quicklog/${entry.kind}?action=save`, body, signal);
    });
  }

  function reset() {
    setEntry(null);
    setWords('');
    polish.setData(null);
    save.setData(null);
  }

  if (save.data) {
    return (
      <div className="space-y-2 rounded-lg bg-soft p-3 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <Check className="h-4 w-4 text-good" aria-hidden />
          {save.data.sample ? 'Added to the sample data' : 'Added to HubSpot'}
        </p>
        {save.data.sample && <p className="text-xs text-muted">With your own keys this goes to HubSpot.</p>}
        <Button onClick={reset}>Next entry</Button>
      </div>
    );
  }

  if (entry) {
    return (
      <div className="space-y-2.5">
        {entry.kind === 'note' ? (
          <NoteFields body={entry.body} onChange={body => setEntry({ kind: 'note', body })} />
        ) : (
          <TaskFields task={entry.task} onChange={task => setEntry({ kind: 'task', task })} />
        )}
        {save.error && <ErrorNote error={save.error} />}
        <div className="flex gap-2">
          <Button
            variant="primary"
            Icon={Check}
            busy={save.busy}
            disabled={entry.kind === 'note' ? !entry.body.trim() : !entry.task.subject.trim()}
            onClick={store}
            className="flex-1"
          >
            Save to HubSpot
          </Button>
          <Button Icon={X} onClick={reset} aria-label="Discard" title="Discard" disabled={save.busy} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <textarea
        value={words}
        onChange={e => setWords(e.target.value)}
        placeholder="For example: spoke to her about pricing, send the offer next week"
        aria-label="What happened"
        rows={3}
        className="block w-full resize-none rounded-lg border border-line px-3 py-2 text-sm placeholder:text-muted"
      />
      <div className="grid grid-cols-2 gap-2">
        <Button Icon={StickyNote} busy={polish.busy} disabled={!words.trim()} onClick={() => start('note')}>
          Make a note
        </Button>
        <Button Icon={CheckSquare} busy={polish.busy} disabled={!words.trim()} onClick={() => start('task')}>
          Make a task
        </Button>
      </div>
      {polish.busy && <Working>Writing it out</Working>}
      {polish.error && <ErrorNote error={polish.error} />}
      <p className="text-xs text-muted">Rey writes it out. Nothing is saved until you check it and press Save.</p>
    </div>
  );
}

const FIELD = 'block w-full rounded-lg border border-line px-3 py-2 text-sm';

function NoteFields({ body, onChange }: { body: string; onChange: (body: string) => void }) {
  return (
    <textarea
      value={body}
      onChange={e => onChange(e.target.value)}
      aria-label="Note"
      rows={Math.min(10, Math.max(4, body.split('\n').length + 1))}
      className={`${FIELD} resize-y leading-relaxed`}
    />
  );
}

function TaskFields({ task, onChange }: { task: PolishedTask; onChange: (task: PolishedTask) => void }) {
  return (
    <div className="space-y-2">
      <input
        value={task.subject}
        onChange={e => onChange({ ...task, subject: e.target.value })}
        aria-label="Task"
        className={`${FIELD} font-medium`}
      />
      <textarea
        value={task.body}
        onChange={e => onChange({ ...task, body: e.target.value })}
        aria-label="Details"
        rows={Math.min(8, Math.max(3, task.body.split('\n').length + 1))}
        className={`${FIELD} resize-y leading-relaxed`}
      />
      <div className="flex gap-2">
        <select
          value={task.priority}
          onChange={e => onChange({ ...task, priority: e.target.value as PolishedTask['priority'] })}
          aria-label="Priority"
          className={`${FIELD} w-auto flex-1`}
        >
          <option value="HIGH">High priority</option>
          <option value="MEDIUM">Medium priority</option>
          <option value="LOW">Low priority</option>
        </select>
        <input
          type="date"
          value={task.due_iso ?? ''}
          onChange={e => onChange({ ...task, due_iso: e.target.value || undefined })}
          aria-label="Due on"
          title="Due on. Empty means today."
          className={`${FIELD} w-auto`}
        />
      </div>
    </div>
  );
}

/** What was agreed in the last recorded call, as text for a note. */
function RecordingActions({ recording }: { recording: RecentRecording }) {
  const { data, error, run } = useTask<{ actions: ExtractedActions }>(true);
  const load = useCallback(
    () => run(signal => postJson(`/api/transcripts/${encodeURIComponent(recording.id)}/actions`, {}, signal)),
    [recording.id, run]
  );
  useEffect(() => {
    void load();
  }, [load]);

  const date = recording.dateString
    ? new Date(recording.dateString).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    : '';
  const groups = data
    ? [
        { title: 'You', items: data.actions.mine },
        { title: 'They', items: data.actions.lead },
        { title: 'Open questions', items: data.actions.questions },
      ].filter(g => g.items.length > 0)
    : [];
  const noteText = [
    `From the call on ${date} (${recording.title})`,
    ...groups.flatMap(g => ['', `${g.title}:`, ...g.items.map(i => `- ${i}`)]),
  ].join('\n');

  return (
    <div className="space-y-2.5 border-t border-line pt-4 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <Mic className="h-4 w-4 shrink-0 text-accent" aria-hidden />
        <span className="min-w-0 truncate" title={recording.title}>
          Call on {date}
        </span>
      </p>
      {error ? (
        <ErrorNote error={error} onRetry={load} />
      ) : !data ? (
        <Working>Collecting what was agreed</Working>
      ) : groups.length === 0 ? (
        <p className="text-muted">Nothing was agreed in this call.</p>
      ) : (
        <>
          {groups.map(g => (
            <div key={g.title}>
              <p className="text-xs text-muted">{g.title}</p>
              <ul className="list-disc space-y-0.5 pl-4 leading-snug marker:text-muted">
                {g.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
          <CopyButton text={noteText} label="Copy as a note" />
        </>
      )}
    </div>
  );
}
