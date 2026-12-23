'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, HelpCircle, Mail, Mic, RefreshCcw, Send, Users } from 'lucide-react';
import { postJson, postJsonOrNull, toUiError, type UiError } from '@/lib/clientFetch';
import type { MeetingRecap as Recap, RecapNextStep } from '@/lib/meetingRecap';
import type { TakeawayEmail } from '@/lib/takeaway';
import { useApp } from './AppContext';
import { EmailEditor } from './EmailEditor';
import { Button, CopyButton, ErrorNote, Eyebrow, Spinner, Working } from './ui';
import { useTask } from './useTask';

/**
 * What was said in a recorded meeting: recap, decisions, open questions, next
 * steps. From there, a Slack update for colleagues and an email to the customer.
 */
export function MeetingRecap({ transcriptId, contactEmail }: { transcriptId: string; contactEmail: string }) {
  const { mode } = useApp();
  const { data, error, busy, run } = useTask<{ recap: Recap }>(true);
  const id = encodeURIComponent(transcriptId);

  const write = useCallback(
    (refresh = false) => run(signal => postJson(`/api/meeting-recap/${id}${refresh ? '?refresh=1' : ''}`, {}, signal)),
    [id, run]
  );
  // A recap written before shows right away. With sample data every recap is ready.
  useEffect(() => {
    if (mode === 'sample') void write();
    else void run(signal => postJsonOrNull(`/api/meeting-recap/${id}?peek=1`, {}, signal));
  }, [id, mode, run, write]);

  if (!data) {
    return (
      <section className="rounded-xl border border-line bg-white p-5" aria-busy={busy}>
        {error ? (
          <ErrorNote error={error} onRetry={() => write()} />
        ) : busy ? (
          <Working>Reading the recording</Working>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="flex items-center gap-2.5 text-sm">
              <Mic className="h-4 w-4 shrink-0 text-accent" aria-hidden />
              This meeting was recorded. Rey can read it and write down what was decided, what is open and what comes next.
            </p>
            <Button variant="primary" size="md" onClick={() => write()}>
              Write the recap
            </Button>
          </div>
        )}
      </section>
    );
  }

  const { recap } = data;
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-line bg-white p-6" aria-busy={busy}>
        <header className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold leading-snug">{recap.headline}</h2>
          <button
            type="button"
            onClick={() => write(true)}
            disabled={busy}
            className="shrink-0 rounded-md p-1.5 text-muted transition hover:bg-soft hover:text-ink"
            title="Write it again"
            aria-label="Write the recap again"
          >
            {busy ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCcw className="h-3.5 w-3.5" />}
          </button>
        </header>
        {error && (
          <div className="mt-3">
            <ErrorNote error={error} />
          </div>
        )}
        <p className="mt-2 text-sm leading-relaxed text-ink">{recap.summary}</p>
        <div className="mt-5 grid gap-6 text-sm sm:grid-cols-2">
          {recap.decisions.length > 0 && (
            <ListBlock title="Decided" items={recap.decisions} icon={<Check className="h-3.5 w-3.5 text-good" />} />
          )}
          {recap.open_questions.length > 0 && (
            <ListBlock title="Still open" items={recap.open_questions} icon={<HelpCircle className="h-3.5 w-3.5 text-attention" />} />
          )}
        </div>
        {recap.next_steps.length > 0 && (
          <div className="mt-5 border-t border-line pt-5 text-sm">
            <Eyebrow className="mb-2 text-accent">Next steps</Eyebrow>
            <ul className="space-y-2">
              {recap.next_steps.map((s, i) => (
                <NextStep key={i} step={s} />
              ))}
            </ul>
          </div>
        )}
      </section>
      <SlackUpdate transcriptId={id} />
      <Takeaway transcriptId={id} contactEmail={contactEmail} />
    </div>
  );
}

function ListBlock({ title, items, icon }: { title: string; items: string[]; icon: React.ReactNode }) {
  return (
    <div>
      <Eyebrow className="mb-2 text-muted">{title}</Eyebrow>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-1 shrink-0" aria-hidden>
              {icon}
            </span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function NextStep({ step }: { step: RecapNextStep }) {
  const who = step.who === 'me' ? 'You' : step.name || { team: 'Your team', lead: 'The customer', shared: 'Together' }[step.who];
  return (
    <li className="flex items-start gap-3">
      <span
        className={`mt-0.5 min-w-[92px] shrink-0 rounded-full border px-2 py-0.5 text-center text-xs font-medium ${
          step.who === 'me' ? 'border-accent bg-accent-tint text-accent' : 'border-line bg-white text-ink'
        }`}
      >
        {who}
      </span>
      <span>
        {step.what}
        {step.due && <span className="text-muted"> ({step.due})</span>}
      </span>
    </li>
  );
}

/** A short update for colleagues. Posting takes a second click, because Slack has no undo. */
function SlackUpdate({ transcriptId }: { transcriptId: string }) {
  const { mode } = useApp();
  const { data, error, busy, run } = useTask<{ text: string; canPost: boolean }>();
  const [round, setRound] = useState(0);

  async function write(refresh: boolean) {
    const result = await run(signal => postJson(`/api/meeting-slack/${transcriptId}${refresh ? '?refresh=1' : ''}`, {}, signal));
    if (result) setRound(r => r + 1);
  }

  return (
    <section className="rounded-xl border border-line bg-white p-5" aria-busy={busy}>
      <Eyebrow className="mb-1.5 flex items-center gap-2 text-accent">
        <Users className="h-3.5 w-3.5" aria-hidden /> Update for your team
      </Eyebrow>
      <p className="text-sm text-muted">
        A short Slack message for colleagues: who you met, what they use today, how they reacted and what comes next.
      </p>
      <div className="mt-3 space-y-3">
        {error && <ErrorNote error={error} onRetry={() => write(false)} />}
        {busy && !data && <Working>Writing the update</Working>}
        {!data && !busy && !error && (
          <Button size="md" onClick={() => write(false)}>
            Write the update
          </Button>
        )}
        {data && (
          <SlackEditor
            key={round}
            initialText={data.text}
            canPost={data.canPost}
            sample={mode === 'sample'}
            busy={busy}
            onAgain={() => write(true)}
          />
        )}
      </div>
    </section>
  );
}

function SlackEditor({
  initialText,
  canPost,
  sample,
  busy,
  onAgain,
}: {
  initialText: string;
  canPost: boolean;
  sample: boolean;
  busy: boolean;
  onAgain: () => void;
}) {
  const [text, setText] = useState(initialText);
  const [asking, setAsking] = useState(false);
  const [posting, setPosting] = useState(false);
  const [posted, setPosted] = useState(false);
  const [error, setError] = useState<UiError | null>(null);

  async function post() {
    setPosting(true);
    setError(null);
    try {
      await postJson('/api/meeting-slack/post', { text, confirmed: true });
      setPosted(true);
      setAsking(false);
    } catch (e) {
      setError(toUiError(e));
    } finally {
      setPosting(false);
    }
  }

  return (
    <div className="space-y-3">
      <textarea
        value={text}
        onChange={e => {
          setText(e.target.value);
          setPosted(false);
        }}
        rows={9}
        aria-label="Text of the Slack update"
        className="block w-full resize-y rounded-lg border border-line px-3.5 py-3 text-sm leading-relaxed"
      />
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={text} label="Copy for Slack" variant={canPost ? 'secondary' : 'primary'} />
        {posted ? (
          <span role="status" className="flex items-center gap-1.5 text-xs font-medium">
            <Check className="h-3.5 w-3.5 text-good" aria-hidden />
            {sample ? 'Sample data: nothing was posted' : 'Posted in Slack'}
          </span>
        ) : asking ? (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            Post this text in your Slack channel now?
            <Button variant="primary" Icon={Send} busy={posting} onClick={post}>
              Yes, post it
            </Button>
            <Button onClick={() => setAsking(false)} disabled={posting}>
              No
            </Button>
          </span>
        ) : (
          canPost && (
            <Button Icon={Send} disabled={!text.trim()} onClick={() => setAsking(true)}>
              Post in Slack
            </Button>
          )
        )}
        <Button variant="quiet" Icon={RefreshCcw} busy={busy} onClick={onAgain} className="ml-auto">
          Write it again
        </Button>
      </div>
      {!canPost && (
        <p className="text-xs text-muted">
          To post from here, connect Slack in{' '}
          <a href="/setup#optional" className="text-accent underline underline-offset-2">
            Settings
          </a>
          .
        </p>
      )}
      {error && <ErrorNote error={error} />}
    </div>
  );
}

/** A short email to the customer with what was agreed. */
function Takeaway({ transcriptId, contactEmail }: { transcriptId: string; contactEmail: string }) {
  const { data, error, busy, run } = useTask<{ takeaway: TakeawayEmail }>();
  const [round, setRound] = useState(0);

  async function write(refresh: boolean) {
    const result = await run(signal => postJson(`/api/meeting-takeaway/${transcriptId}${refresh ? '?refresh=1' : ''}`, {}, signal));
    if (result) setRound(r => r + 1);
  }

  return (
    <section className="rounded-xl border border-line bg-white p-5" aria-busy={busy}>
      <Eyebrow className="mb-1.5 flex items-center gap-2 text-accent">
        <Mail className="h-3.5 w-3.5" aria-hidden /> Email to the customer
      </Eyebrow>
      <p className="text-sm text-muted">A short email that sums up what was agreed and proposes the next step.</p>
      <div className="mt-3 space-y-3">
        {error && <ErrorNote error={error} onRetry={() => write(false)} />}
        {busy && <Working>Writing the email</Working>}
        {!data && !busy && !error && (
          <Button size="md" onClick={() => write(false)}>
            Write the email
          </Button>
        )}
        {data && !busy && (
          <EmailEditor key={round} email={data.takeaway} to={contactEmail} onAgain={() => write(true)} />
        )}
      </div>
    </section>
  );
}
