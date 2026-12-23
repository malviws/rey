'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown, FileText, ListChecks, Mail } from 'lucide-react';
import { getJson, postJson } from '@/lib/clientFetch';
import type { Draft } from '@/lib/draft';
import { useApp } from './AppContext';
import { EmailEditor } from './EmailEditor';
import { SequenceView } from './SequenceView';
import { Button, ErrorNote, Eyebrow, Working } from './ui';
import { useTask } from './useTask';

interface TemplateInfo {
  id: string;
  name: string;
}

type View =
  | { kind: 'menu' }
  | { kind: 'templates' }
  | { kind: 'draft'; template: TemplateInfo | null }
  | { kind: 'sequence' };

/** Writes a follow-up email, fills in a template, or plans a sequence of steps. */
export function DraftPanel({ leadId, contactEmail }: { leadId: string; contactEmail: string }) {
  const { mode } = useApp();
  const [view, setView] = useState<View>({ kind: 'menu' });
  const { data, error, busy, run } = useTask<{ draft: Draft }>();
  // Counts the drafts, so that edits to the last one don't carry over to a new one.
  const [round, setRound] = useState(0);

  const write = useCallback(
    async (template: TemplateInfo | null) => {
      setView({ kind: 'draft', template });
      const query = template ? `?template=${encodeURIComponent(template.id)}` : '';
      const result = await run(signal => postJson(`/api/draft/${leadId}${query}`, {}, signal));
      if (result) setRound(r => r + 1);
    },
    [leadId, run]
  );

  // With sample data the draft costs nothing, so the page shows it right away.
  useEffect(() => {
    if (mode === 'sample') void write(null);
  }, [mode, write]);

  const back = () => setView({ kind: 'menu' });

  return (
    <section className="rounded-xl border border-line bg-white p-5" aria-busy={busy}>
      <header className="mb-3 flex items-center justify-between gap-3">
        <Eyebrow className="text-accent">
          {view.kind === 'draft' ? (view.template ? view.template.name : 'Follow-up email') : 'Follow up'}
        </Eyebrow>
        {view.kind !== 'menu' && (
          <Button variant="quiet" Icon={ArrowLeft} onClick={back}>
            Other options
          </Button>
        )}
      </header>

      {view.kind === 'menu' && (
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="md" Icon={Mail} onClick={() => write(null)}>
            Write a follow-up email
          </Button>
          <Button size="md" Icon={FileText} onClick={() => setView({ kind: 'templates' })}>
            Use a template
          </Button>
          <Button size="md" Icon={ListChecks} onClick={() => setView({ kind: 'sequence' })}>
            Plan a sequence
          </Button>
        </div>
      )}

      {view.kind === 'templates' && <TemplatePicker onPick={write} />}
      {view.kind === 'sequence' && <SequenceView leadId={leadId} />}

      {view.kind === 'draft' &&
        (error ? (
          <ErrorNote error={error} onRetry={() => write(view.template)} />
        ) : busy || !data ? (
          <Working>{view.template ? 'Filling in the template' : 'Reading the history and writing the email'}</Working>
        ) : (
          <DraftEditor
            key={round}
            draft={data.draft}
            contactEmail={contactEmail}
            onAgain={() => write(view.template)}
          />
        ))}
    </section>
  );
}

function DraftEditor({
  draft,
  contactEmail,
  onAgain,
}: {
  draft: Draft;
  contactEmail: string;
  onAgain: () => void;
}) {
  const [showWhy, setShowWhy] = useState(false);
  return (
    <div className="space-y-3 text-sm">
      <EmailEditor
        email={draft.email}
        to={contactEmail}
        onAgain={onAgain}
        extra={
          <Button variant="quiet" Icon={ChevronDown} onClick={() => setShowWhy(w => !w)} aria-expanded={showWhy}>
            Why this email
          </Button>
        }
      />
      {showWhy && (
        <div className="space-y-1.5 rounded-lg bg-soft px-3.5 py-3 text-xs leading-relaxed">
          <p>
            <span className="font-semibold">Next step: </span>
            {draft.recommended_action}
          </p>
          {draft.reasoning && <p>{draft.reasoning}</p>}
        </div>
      )}
    </div>
  );
}

function TemplatePicker({ onPick }: { onPick: (t: TemplateInfo) => void }) {
  const { data, error, run } = useTask<{ templates: TemplateInfo[] }>(true);
  const load = useCallback(() => run(signal => getJson('/api/templates', signal)), [run]);
  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorNote error={error} onRetry={load} />;
  if (!data) return <Working>Loading the templates</Working>;
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">Rey fills the template in with facts from the history of this lead.</p>
      <div className="flex flex-wrap gap-2">
        {data.templates.map(t => (
          <Button key={t.id} size="md" Icon={FileText} onClick={() => onPick(t)}>
            {t.name}
          </Button>
        ))}
      </div>
    </div>
  );
}
