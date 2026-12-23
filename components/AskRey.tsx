'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Square, Trash2 } from 'lucide-react';
import type { ChatMessage, StreamEvent } from '@/lib/askRey';
import { postStream, toUiError, type UiError } from '@/lib/clientFetch';
import { useApp } from './AppContext';
import { Markdown } from './Markdown';
import { ErrorNote, Eyebrow, Spinner } from './ui';

const MAX_STORED = 60;

const SUGGESTED = [
  'Which deals should I push this week?',
  'Draft a reply to whoever has been silent longest',
  'Any objection patterns I should be ready for?',
  'Summarise my hot leads',
];

const TOOL_LABELS: Record<string, string> = {
  get_meeting_detail: 'Reading the meeting',
  get_lead_detail: 'Reading the history of the lead',
  get_deal_detail: 'Reading the history of the deal',
};

function isMessage(m: unknown): m is ChatMessage {
  const x = m as ChatMessage | null;
  return (x?.role === 'user' || x?.role === 'assistant') && typeof x.content === 'string';
}

/** A chat about the pipeline. It is kept in this browser, per HubSpot account. */
export function AskRey() {
  const { portal } = useApp();
  // Nothing is kept while trying the sample data.
  const storageKey = portal ? `rey-chat-${portal.portalId}` : null;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<UiError | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    if (storageKey) {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
        if (Array.isArray(saved)) setMessages(saved.filter(isMessage).slice(-MAX_STORED));
      } catch {
        /* unreadable or blocked: start with an empty chat */
      }
    }
    return () => request.current?.abort();
  }, [storageKey]);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, hint, error]);

  function store(list: ChatMessage[]) {
    if (!storageKey) return;
    try {
      if (list.length > 0) localStorage.setItem(storageKey, JSON.stringify(list.slice(-MAX_STORED)));
      else localStorage.removeItem(storageKey);
    } catch {
      /* storage full or blocked: the chat still works */
    }
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const asked: ChatMessage[] = [...messages, { role: 'user', content: question }];
    setMessages(asked);
    setDraft('');
    setError(null);
    setHint(null);
    setBusy(true);
    const controller = new AbortController();
    request.current = controller;

    let answer = '';
    const show = () => setMessages([...asked, { role: 'assistant', content: answer }]);
    try {
      const res = await postStream('/api/ask-rey', { messages: asked }, controller.signal);
      for await (const event of readEvents(res)) {
        if (event.kind === 'text_delta') {
          answer += event.text ?? '';
          setHint(null);
          show();
        } else if (event.kind === 'tool_use') {
          setHint(TOOL_LABELS[event.tool ?? ''] ?? 'Looking that up');
        } else if (event.kind === 'error') {
          throw new Error(event.error || 'The answer broke off. Try again.');
        }
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(toUiError(e));
    } finally {
      // Stopped or broken off: what arrived so far stays. A cleared chat stays empty.
      if (request.current === controller) {
        request.current = null;
        store(answer ? [...asked, { role: 'assistant', content: answer }] : asked);
        setBusy(false);
        setHint(null);
      }
    }
  }

  function clear() {
    const running = request.current;
    request.current = null;
    running?.abort();
    setMessages([]);
    store([]);
    setError(null);
    setBusy(false);
    setHint(null);
  }

  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-line bg-white">
      <header className="flex items-center justify-between px-4 py-3">
        <Eyebrow className="text-ink">Ask Rey</Eyebrow>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={clear}
            className="rounded p-1 text-muted transition hover:bg-soft hover:text-ink"
            title="Delete this chat"
            aria-label="Delete this chat"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </header>

      <div ref={log} aria-live="polite" className="max-h-[420px] min-h-[180px] space-y-3 overflow-y-auto px-4 text-[13px] leading-relaxed">
        {messages.length === 0 && (
          <div className="space-y-1.5">
            {SUGGESTED.map(s => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="block w-full rounded-lg border border-line px-3 py-2 text-left text-xs text-ink transition hover:border-accent hover:text-accent"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[88%] whitespace-pre-wrap rounded-lg bg-accent-tint px-3 py-2">{m.content}</div>
            </div>
          ) : (
            <Markdown key={i} text={m.content} />
          )
        )}
        {busy && (hint || messages.at(-1)?.role === 'user') && (
          <div className="flex items-center gap-2 text-xs text-muted">
            <Spinner className="h-3.5 w-3.5 text-accent" />
            {hint ?? 'Thinking'}
          </div>
        )}
        {error && <ErrorNote error={error} />}
      </div>

      <form
        className="flex gap-2 p-4"
        onSubmit={e => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <textarea
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(draft);
            }
          }}
          placeholder="Ask about your pipeline"
          aria-label="Your question"
          rows={2}
          className="min-w-0 flex-1 resize-none rounded-lg border border-line px-3 py-2 text-[13px] placeholder:text-muted"
        />
        {busy ? (
          <button
            type="button"
            onClick={() => request.current?.abort()}
            className="flex w-10 shrink-0 items-center justify-center rounded-lg border border-line text-ink transition hover:border-ink"
            title="Stop"
            aria-label="Stop"
          >
            <Square className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!draft.trim()}
            className="flex w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            title="Send"
            aria-label="Send"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        )}
      </form>
    </section>
  );
}

/** The events of a streamed answer. */
async function* readEvents(res: Response): AsyncGenerator<StreamEvent> {
  if (!res.body) throw new Error('The answer was empty.');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';
    for (const event of events) {
      if (event.startsWith('data:')) yield JSON.parse(event.slice(5)) as StreamEvent;
    }
  }
}
