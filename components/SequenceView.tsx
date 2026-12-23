'use client';

import { useCallback, useEffect } from 'react';
import { Linkedin, Mail, Phone, RefreshCcw, XCircle, type LucideIcon } from 'lucide-react';
import { postJson } from '@/lib/clientFetch';
import type { Sequence, SequenceTouch } from '@/lib/sequence';
import { Button, CopyButton, ErrorNote, Working } from './ui';
import { useTask } from './useTask';

const CHANNELS: Record<SequenceTouch['channel'], { label: string; Icon: LucideIcon }> = {
  email: { label: 'Email', Icon: Mail },
  call: { label: 'Call', Icon: Phone },
  linkedin: { label: 'LinkedIn', Icon: Linkedin },
  breakup: { label: 'Last email', Icon: XCircle },
};

/** Two to four steps that revive a quiet lead or get a clear answer. Rey plans them; you carry them out. */
export function SequenceView({ leadId }: { leadId: string }) {
  const { data, error, busy, run } = useTask<{ sequence: Sequence }>(true);
  const load = useCallback(() => run(signal => postJson(`/api/sequence/${leadId}`, {}, signal)), [leadId, run]);
  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorNote error={error} onRetry={load} />;
  if (busy || !data) return <Working>Reading the history and planning the steps</Working>;
  const { rationale, touches } = data.sequence;
  return (
    <div className="space-y-3 text-sm">
      <p className="leading-relaxed">{rationale}</p>
      <ol className="space-y-3">
        {touches.map((t, i) => (
          <Touch key={i} touch={t} number={i + 1} />
        ))}
      </ol>
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted">Nothing is scheduled. You send each step yourself.</p>
        <Button Icon={RefreshCcw} onClick={load}>
          Plan it again
        </Button>
      </div>
    </div>
  );
}

function Touch({ touch, number }: { touch: SequenceTouch; number: number }) {
  const { label, Icon } = CHANNELS[touch.channel];
  const when = touch.day === 0 ? 'Today' : `Day ${touch.day}`;
  const text = touch.subject ? `Subject: ${touch.subject}\n\n${touch.body}` : touch.body;
  return (
    <li className="rounded-lg border border-line">
      <div className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-2">
        <span className="flex items-center gap-2.5 text-sm">
          <span className="tabular-nums text-muted">{number}</span>
          <Icon className="h-4 w-4 text-accent" aria-hidden />
          <span className="font-medium">
            {when}, {label.toLowerCase()}
          </span>
        </span>
        <CopyButton text={text} variant="quiet" />
      </div>
      <div className="space-y-2 px-3.5 py-3">
        {touch.subject && <p className="font-medium">{touch.subject}</p>}
        <p className="whitespace-pre-wrap leading-relaxed">{touch.body}</p>
        <p className="text-xs text-muted">{touch.intent}</p>
      </div>
    </li>
  );
}
