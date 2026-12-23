'use client';

import { useState } from 'react';
import { ArrowRight, Eye, Trash2 } from 'lucide-react';
import { postJson, toUiError, type UiError } from '@/lib/clientFetch';
import type { PublicSettings } from '@/lib/config';
import type { SetupAnswer } from '@/lib/setupTypes';
import { Button, ErrorNote } from '../ui';
import { ClaudeSection } from './ClaudeSection';
import { HubSpotSection } from './HubSpotSection';
import { OptionalSection } from './OptionalSection';
import { ProfileSection } from './ProfileSection';

/** First-run setup and, later, the settings. The same steps either way. */
export function SetupPage({ initial }: { initial: PublicSettings }) {
  const [settings, setSettings] = useState(initial);
  const { mode, complete, missing } = settings;
  const inShell = initial.mode !== 'setup';

  return (
    <main className={`mx-auto max-w-3xl px-6 ${inShell ? 'py-6' : 'py-12'}`}>
      {!inShell && (
        <header className="mb-8">
          <p className="text-3xl font-bold tracking-tight">Rey</p>
          <p className="mt-2 text-lg text-muted">
            Rey reads your leads in HubSpot, tells you who to contact today and why, and drafts the emails, meeting briefs and
            recaps for it.
          </p>
        </header>
      )}

      <div className="space-y-6">
        {mode === 'sample' ? <SampleOn complete={complete} /> : !complete && <SampleOffer />}

        <section className="space-y-2">
          {!complete && (
            <h1 className="text-xl font-semibold">{mode === 'sample' ? 'Set up Rey with your own keys' : 'Or set it up with your own keys'}</h1>
          )}
          <p className="text-sm text-muted">
            Rey runs on this computer. Your keys are kept in a file in its own folder and are only sent to the service they belong
            to.
          </p>
        </section>

        <HubSpotSection settings={settings} onSaved={setSettings} />
        <ClaudeSection settings={settings} onSaved={setSettings} />
        <ProfileSection settings={settings} onSaved={setSettings} />
        <OptionalSection settings={settings} onSaved={setSettings} />

        <Finish mode={mode} complete={complete} missing={missing} />
        {(settings.hubspot || settings.claude) && <Reset onDone={setSettings} />}
      </div>
    </main>
  );
}

async function switchSample(on: boolean): Promise<void> {
  await postJson('/api/setup/sample', { on });
  // A full page load, because the layout depends on the mode.
  window.location.assign('/');
}

function SampleButton({ on, children, variant }: { on: boolean; children: React.ReactNode; variant?: 'primary' | 'secondary' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  return (
    <div className="space-y-2">
      <Button
        variant={variant}
        size="md"
        Icon={on ? Eye : ArrowRight}
        busy={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await switchSample(on);
          } catch (e) {
            setError(toUiError(e));
            setBusy(false);
          }
        }}
      >
        {children}
      </Button>
      {error && <ErrorNote error={error} />}
    </div>
  );
}

function SampleOffer() {
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-accent/30 bg-accent-tint p-6">
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">Look around first</h2>
        <p className="mt-1 text-sm">
          Try every page with made-up companies and prepared answers. No keys needed, nothing is sent anywhere, and nothing is
          saved.
        </p>
      </div>
      <SampleButton on variant="primary">
        Try it with sample data
      </SampleButton>
    </section>
  );
}

function SampleOn({ complete }: { complete: boolean }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-accent/30 bg-accent-tint p-6">
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold">You are looking at sample data</h2>
        <p className="mt-1 text-sm">
          {complete
            ? 'Rey is set up with your own keys. Leave the sample data to work with your leads.'
            : 'Fill in the steps below with your own keys, then leave the sample data.'}
        </p>
      </div>
      <SampleButton on={false} variant={complete ? 'primary' : 'secondary'}>
        {complete ? 'Go to my leads' : 'Leave the sample data'}
      </SampleButton>
    </section>
  );
}

function Finish({ mode, complete, missing }: { mode: PublicSettings['mode']; complete: boolean; missing: string[] }) {
  if (complete && mode === 'live') {
    return (
      <div className="flex justify-end">
        <Button variant="primary" size="md" Icon={ArrowRight} onClick={() => window.location.assign('/')}>
          Open Rey
        </Button>
      </div>
    );
  }
  if (complete) return null;
  return (
    <p className="text-sm text-muted">
      Still needed: {missing.join(', ')}. After that, Rey opens with your leads.
    </p>
  );
}

/** The chats with Rey are the only thing that is kept in the browser, see AskRey.tsx. */
function deleteChats() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('rey-chat-')) localStorage.removeItem(key);
    }
  } catch {
    /* storage blocked: no chat was kept either */
  }
}

function Reset({ onDone }: { onDone: (settings: PublicSettings) => void }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UiError | null>(null);

  async function reset() {
    setBusy(true);
    setError(null);
    try {
      const answer = await postJson<SetupAnswer>('/api/setup/reset', { confirm: true });
      deleteChats();
      onDone(answer.settings);
      window.location.assign('/setup');
    } catch (e) {
      setError(toUiError(e));
      setBusy(false);
    }
  }

  return (
    <section className="border-t border-line pt-6 text-sm">
      <h2 className="font-semibold">Remove everything from this computer</h2>
      <p className="mt-1 text-muted">
        Deletes your keys, your profile, all saved answers and the chat with Rey. HubSpot, Slack and your email program are not
        touched. The keys themselves stay valid until you delete them at HubSpot, Claude, Fireflies and Slack.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {asking ? (
          <>
            <span className="font-medium">Delete it all now?</span>
            <Button variant="primary" Icon={Trash2} busy={busy} onClick={reset}>
              Yes, delete
            </Button>
            <Button onClick={() => setAsking(false)} disabled={busy}>
              No
            </Button>
          </>
        ) : (
          <Button Icon={Trash2} onClick={() => setAsking(true)}>
            Delete my settings
          </Button>
        )}
      </div>
      {error && (
        <div className="mt-3">
          <ErrorNote error={error} />
        </div>
      )}
    </section>
  );
}
