'use client';

import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { postJson } from '@/lib/clientFetch';
import { CLAUDE_MODELS } from '@/lib/claudeModels';
import type { PublicSettings } from '@/lib/config';
import type { ClaudeKeyAnswer, SetupAnswer } from '@/lib/setupTypes';
import { Button, ErrorNote } from '../ui';
import { useTask } from '../useTask';
import { Field, FIELD_CLASS, HowTo, SetupSection } from './SetupSection';

/** The Claude API key, checked for free, and which model writes. */
export function ClaudeSection({
  settings,
  onSaved,
}: {
  settings: PublicSettings;
  onSaved: (settings: PublicSettings) => void;
}) {
  const saved = settings.claude;
  const [key, setKey] = useState('');
  const [open, setOpen] = useState(!saved);
  const [available, setAvailable] = useState<string[] | null>(null);
  const check = useTask<ClaudeKeyAnswer>();
  const change = useTask<SetupAnswer>();

  async function checkKey() {
    const answer = await check.run(signal => postJson('/api/setup/claude', { apiKey: key }, signal));
    if (answer) {
      setKey('');
      setOpen(false);
      setAvailable(answer.available);
      onSaved(answer.settings);
    }
  }

  async function changeModel(model: string) {
    const answer = await change.run(signal => postJson('/api/setup/claude', { model }, signal));
    if (answer) onSaved(answer.settings);
  }

  return (
    <SetupSection id="claude" title="2. Claude" status={saved ? 'done' : 'needed'}>
      <p>
        Claude reads the history of a lead and writes the summaries, emails and briefs. The key is yours, so Anthropic bills you
        directly for what Rey uses. Checking the key costs nothing.
      </p>
      {saved && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            Key ending in <span className="font-medium">{saved.keyHint}</span>
          </p>
          <Button onClick={() => setOpen(o => !o)} aria-expanded={open}>
            Use another key
          </Button>
        </div>
      )}
      {open && (
        <>
          <HowTo summary="how to create a Claude API key">
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                Sign in to the{' '}
                <a href="https://platform.claude.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
                  Claude Console <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
                . This is a separate account from the Claude chat app.
              </li>
              <li>Add credit under billing. A few dollars are enough to start.</li>
              <li>
                Open <b>API keys</b>, choose <b>Create key</b> and copy it.
              </li>
            </ol>
          </HowTo>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={e => {
              e.preventDefault();
              void checkKey();
            }}
          >
            <div className="min-w-64 flex-1">
              <Field label="Claude API key">
                <input
                  type="password"
                  value={key}
                  onChange={e => setKey(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="sk-..."
                  className={FIELD_CLASS}
                />
              </Field>
            </div>
            <Button type="submit" variant="primary" size="md" busy={check.busy} disabled={!key.trim()}>
              Check and save
            </Button>
          </form>
          {check.error && <ErrorNote error={check.error} />}
        </>
      )}
      {available && available.length === 0 && (
        <p className="rounded-lg border border-attention/30 bg-attention-tint px-3.5 py-3">
          The key works, but it can&apos;t use any of the models below. Ask the person who manages your Claude account.
        </p>
      )}
      {saved && (
        <fieldset>
          <legend className="mb-2 font-medium">Model</legend>
          <div className="space-y-2">
            {CLAUDE_MODELS.map(m => {
              const unusable = available !== null && !available.includes(m.id);
              return (
                <label key={m.id} className={`flex items-start gap-3 rounded-lg border px-3.5 py-2.5 ${saved.model === m.id ? 'border-accent bg-accent-tint' : 'border-line'} ${unusable ? 'opacity-60' : 'cursor-pointer'}`}>
                  <input
                    type="radio"
                    name="claude-model"
                    value={m.id}
                    checked={saved.model === m.id}
                    disabled={change.busy || unusable}
                    onChange={() => changeModel(m.id)}
                    className="mt-1 accent-accent"
                  />
                  <span>
                    <span className="font-medium">{m.label}</span>
                    <span className="block text-xs text-muted">{unusable ? 'Your key has no access to this model.' : m.note}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {change.error && (
            <div className="mt-2">
              <ErrorNote error={change.error} />
            </div>
          )}
        </fieldset>
      )}
    </SetupSection>
  );
}
