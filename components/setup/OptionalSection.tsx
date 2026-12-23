'use client';

import { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { postJson } from '@/lib/clientFetch';
import type { PublicSettings } from '@/lib/config';
import type { DailyGoals } from '@/lib/profile';
import type { OptionalAnswer } from '@/lib/setupTypes';
import { Button, ErrorNote } from '../ui';
import { useTask } from '../useTask';
import { Field, FIELD_CLASS, HowTo, SetupSection } from './SetupSection';

/** Fireflies, Slack and the daily goals. Rey works without all three. */
export function OptionalSection({
  settings,
  onSaved,
}: {
  settings: PublicSettings;
  onSaved: (settings: PublicSettings) => void;
}) {
  return (
    <SetupSection id="optional" title="4. Extras" status={settings.fireflies && settings.slack ? 'done' : 'optional'}>
      <KeyField
        name="fireflies"
        title="Fireflies"
        about="Reads your recorded calls: recaps with decisions and next steps, follow-up emails, an update for your team, and what worked in similar calls."
        label="Fireflies API key"
        placeholder="Your API key"
        keyHint={settings.fireflies?.keyHint ?? null}
        onSaved={onSaved}
        howTo={
          <HowTo summary="where to find the Fireflies key">
            <p>
              In Fireflies, open the settings, then the developer settings, and copy the API key. Depending on your plan, Fireflies
              may limit the number of requests per day.
            </p>
          </HowTo>
        }
      />
      <div className="border-t border-line" />
      <KeyField
        name="slack"
        title="Slack"
        about="Posts the team update after a call into one channel. Nothing is posted until you read the text and confirm it."
        label="Webhook address"
        placeholder="https://hooks.slack.com/..."
        keyHint={settings.slack?.keyHint ?? null}
        onSaved={onSaved}
        howTo={
          <HowTo summary="how to get a Slack webhook address">
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                Open api.slack.com/apps, choose <b>Create New App</b> from scratch, call it Rey and pick your workspace.
              </li>
              <li>
                Open <b>Incoming Webhooks</b>, switch them on and choose <b>Add New Webhook to Workspace</b>.
              </li>
              <li>Pick the channel the updates should go to and copy the address.</li>
            </ol>
            <p>Your workspace may ask an admin to approve this.</p>
          </HowTo>
        }
      />
      <div className="border-t border-line" />
      <GoalsForm goals={settings.goals} onSaved={onSaved} />
    </SetupSection>
  );
}

function KeyField({
  name,
  title,
  about,
  label,
  placeholder,
  keyHint,
  howTo,
  onSaved,
}: {
  name: 'fireflies' | 'slack';
  title: string;
  about: string;
  label: string;
  placeholder: string;
  keyHint: string | null;
  howTo: React.ReactNode;
  onSaved: (settings: PublicSettings) => void;
}) {
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const task = useTask<OptionalAnswer>();

  async function send(next: string | null) {
    const answer = await task.run(signal => postJson('/api/setup/optional', { [name]: next }, signal));
    if (answer) {
      setValue('');
      setOpen(false);
      onSaved(answer.settings);
    }
  }

  const user = task.data?.firefliesUser;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{title}</h3>
          <p className="text-muted">{about}</p>
        </div>
        {keyHint !== null ? (
          <div className="flex gap-2">
            <Button onClick={() => setOpen(o => !o)} aria-expanded={open}>
              Change
            </Button>
            <Button Icon={Trash2} busy={task.busy} onClick={() => send(null)}>
              Remove
            </Button>
          </div>
        ) : (
          !open && <Button onClick={() => setOpen(true)}>Connect</Button>
        )}
      </div>
      {keyHint !== null && !open && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-good">
          <Check className="h-3.5 w-3.5" aria-hidden />
          Connected{user?.email ? ` as ${user.name || user.email}` : ''}, ending in {keyHint}
        </p>
      )}
      {open && (
        <form
          className="space-y-3"
          onSubmit={e => {
            e.preventDefault();
            void send(value);
          }}
        >
          {howTo}
          <Field label={label}>
            <input
              type="password"
              value={value}
              onChange={e => setValue(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              placeholder={placeholder}
              className={FIELD_CLASS}
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" busy={task.busy} disabled={!value.trim()}>
              {name === 'fireflies' ? 'Check and save' : 'Save'}
            </Button>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}
      {task.error && <ErrorNote error={task.error} />}
    </div>
  );
}

const GOALS: Array<{ key: keyof DailyGoals; label: string }> = [
  { key: 'calls', label: 'Calls' },
  { key: 'emails', label: 'Emails' },
  { key: 'meetings', label: 'Meetings' },
];

function GoalsForm({ goals, onSaved }: { goals: DailyGoals; onSaved: (settings: PublicSettings) => void }) {
  const [values, setValues] = useState(goals);
  const task = useTask<OptionalAnswer>();
  const changed = GOALS.some(g => values[g.key] !== goals[g.key]);

  async function submit() {
    const answer = await task.run(signal => postJson('/api/setup/optional', { goals: values }, signal));
    if (answer) {
      setValues(answer.settings.goals);
      onSaved(answer.settings);
    }
  }

  return (
    <form
      className="space-y-3"
      onSubmit={e => {
        e.preventDefault();
        void submit();
      }}
    >
      <div>
        <h3 className="font-semibold">Goals per day</h3>
        <p className="text-muted">Shown in the sidebar next to what you logged in HubSpot. The weekly goal is five times the daily one.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {GOALS.map(g => (
          <div key={g.key} className="w-28">
            <Field label={g.label}>
              <input
                type="number"
                min={0}
                max={500}
                value={values[g.key]}
                onChange={e => setValues(v => ({ ...v, [g.key]: Math.max(0, Math.min(500, Math.round(Number(e.target.value) || 0))) }))}
                className={FIELD_CLASS}
              />
            </Field>
          </div>
        ))}
        <Button type="submit" size="md" busy={task.busy} disabled={!changed}>
          Save the goals
        </Button>
      </div>
      {task.error && <ErrorNote error={task.error} />}
    </form>
  );
}
