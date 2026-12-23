'use client';

import { useEffect, useRef, useState } from 'react';
import { RefreshCcw, Send } from 'lucide-react';
import { buildMailto } from '@/lib/mailto';
import { Button, CopyButton } from './ui';

function fitHeight(box: HTMLTextAreaElement | null): void {
  if (!box || box.clientWidth === 0) return;
  box.style.height = 'auto';
  box.style.height = `${box.scrollHeight}px`;
}

/**
 * A drafted email to edit, copy or open in the user's own email program.
 * Rey never sends it. Give it a new `key` for a new draft.
 */
export function EmailEditor({
  email,
  to,
  onAgain,
  extra,
}: {
  email: { subject: string; body: string };
  to: string;
  onAgain: () => void;
  extra?: React.ReactNode;
}) {
  const [subject, setSubject] = useState(email.subject);
  const [body, setBody] = useState(email.body);
  const [opened, setOpened] = useState(false);
  const text = useRef<HTMLTextAreaElement>(null);

  // The box is always as high as the email, also after its width has changed.
  useEffect(() => fitHeight(text.current), [body]);
  useEffect(() => {
    const box = text.current;
    if (!box) return;
    let width = 0;
    const observer = new ResizeObserver(() => {
      if (box.clientWidth === width) return;
      width = box.clientWidth;
      fitHeight(box);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="space-y-3 text-sm">
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="flex items-center gap-2 border-b border-line py-1.5 pl-3.5 pr-1.5">
          <input
            value={subject}
            onChange={e => setSubject(e.target.value)}
            aria-label="Subject"
            title="Subject"
            placeholder="Subject"
            className="min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:text-muted"
          />
          <CopyButton text={subject} variant="quiet" iconOnly label="Copy the subject" />
        </div>
        <textarea
          ref={text}
          value={body}
          onChange={e => setBody(e.target.value)}
          aria-label="Text of the email"
          rows={8}
          className="block w-full resize-none overflow-hidden bg-white px-3.5 py-3 leading-relaxed outline-none"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {to ? (
          <Button
            variant="primary"
            Icon={Send}
            title={`Opens your email program with this text, addressed to ${to}`}
            onClick={() => {
              window.location.href = buildMailto({ to, subject, body });
              setOpened(true);
            }}
          >
            Open in my email program
          </Button>
        ) : (
          <span className="text-xs text-muted">No email address is known for this contact.</span>
        )}
        <CopyButton text={body} label="Copy the text" />
        <Button Icon={RefreshCcw} onClick={onAgain}>
          Write it again
        </Button>
        {extra}
      </div>
      {opened && (
        <p role="status" className="text-xs text-muted">
          Your email program should have opened. Check the text there and press Send. If your inbox is connected to HubSpot,
          the email is logged on the contact.
        </p>
      )}
    </div>
  );
}
