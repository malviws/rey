'use client';

import { useCallback, useEffect } from 'react';
import Link from 'next/link';
import { ExternalLink, RefreshCcw, Search } from 'lucide-react';
import type { AnnotatedCandidate, ProspectsPayload } from '@/app/api/prospects/route';
import { getJson, postJson } from '@/lib/clientFetch';
import { useApp } from './AppContext';
import { Button, Empty, ErrorNote, Eyebrow, Working } from './ui';
import { useTask } from './useTask';

/** Looks for new companies that fit the ideal customer and aren't in HubSpot yet. */
export function ProspectsPanel({ idealCustomer }: { idealCustomer: string }) {
  const { mode } = useApp();
  const sample = mode === 'sample';
  // Today's result, if there is one. Research only starts on a click, because
  // it takes minutes and costs more than any other request.
  const saved = useTask<ProspectsPayload>(true);
  const research = useTask<ProspectsPayload>();
  const { run: runSaved } = saved;
  const { run: runResearch } = research;

  const start = useCallback(
    (refresh: boolean) => runResearch(signal => postJson(`/api/prospects${refresh ? '?refresh=1' : ''}`, {}, signal)),
    [runResearch]
  );
  useEffect(() => {
    if (sample) void start(false);
    else void runSaved(signal => getJson('/api/prospects', signal));
  }, [sample, start, runSaved]);

  const data = research.data ?? saved.data;
  const error = research.error ?? saved.error;
  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-line bg-white p-5">
        <div className="mb-1.5 flex items-center justify-between gap-4">
          <Eyebrow className="text-accent">Your ideal customer</Eyebrow>
          <Link href="/setup#profile" className="text-xs font-medium text-accent hover:underline hover:underline-offset-2">
            Change it in Settings
          </Link>
        </div>
        <p className="line-clamp-4 whitespace-pre-line text-sm leading-relaxed">{idealCustomer}</p>
      </section>

      {error && <ErrorNote error={error} onRetry={() => start(false)} />}
      {research.busy && (
        <div className="rounded-xl border border-line bg-white p-6">
          <Working>
            {sample
              ? 'Looking for companies'
              : 'Searching the web for companies that fit, and leaving out the ones in your HubSpot. This takes one to five minutes.'}
          </Working>
        </div>
      )}
      {!data && !research.busy && !saved.busy && (
        <section className="rounded-xl border border-dashed border-line bg-white p-8 text-center">
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-muted">
            Rey searches the web for companies that match this description, checks each one, and leaves out companies that are in
            your HubSpot already. It takes one to five minutes and is the most expensive thing Rey does, so it only runs when you
            start it.
          </p>
          <Button variant="primary" size="md" Icon={Search} onClick={() => start(false)} className="mt-4">
            Look for prospects
          </Button>
        </section>
      )}
      {data && !research.busy && <Results data={data} onAgain={() => start(true)} />}
    </div>
  );
}

function Results({ data, onAgain }: { data: ProspectsPayload; onAgain: () => void }) {
  // Companies in HubSpot are left out before the search. Some still slip
  // through, and those are only counted.
  const found = data.candidates.filter(c => !c.dedupe.matched);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {found.length} new {found.length === 1 ? 'company' : 'companies'}, checked against {data.meta.checkedCompanies} in your
          HubSpot
          {data.duplicateCount > 0 && `. ${data.duplicateCount} more ${data.duplicateCount === 1 ? 'was' : 'were'} known already`}.
        </p>
        <Button Icon={RefreshCcw} onClick={onAgain}>
          Search again
        </Button>
      </div>
      {found.length === 0 ? (
        <Empty>Nothing new this time. Search again, or describe your ideal customer more broadly in Settings.</Empty>
      ) : (
        <ol className="space-y-3">
          {found.map((c, i) => (
            <CandidateCard key={`${c.name}-${i}`} candidate={c} number={i + 1} />
          ))}
        </ol>
      )}
    </section>
  );
}

function CandidateCard({ candidate: c, number }: { candidate: AnnotatedCandidate; number: number }) {
  const { mode } = useApp();
  // Made-up companies have no websites, so there is nothing to link to.
  const linked = mode === 'live';
  return (
    <li className="rounded-xl border border-line bg-white p-5">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-sm font-semibold tabular-nums text-muted">{number}</span>
        <h2 className="font-semibold">{c.name}</h2>
        <span className="text-sm text-muted">{[c.industry, c.size, c.hq_country].filter(Boolean).join(', ')}</span>
        {c.domain && (
          <span className="ml-auto text-sm">
            <Address url={`https://${c.domain.replace(/^https?:\/\//, '')}`} label={c.domain} linked={linked} />
          </span>
        )}
      </header>
      <p className="mt-2 text-sm leading-relaxed">{c.fit_rationale}</p>
      <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
        <SignalList title="Why they fit" items={c.fit_signals} />
        <SignalList title="Why now" items={c.timing_signals} />
      </div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-muted">
        {c.contact_role && (
          <span>
            First contact: <span className="font-medium text-ink">{c.contact_role}</span>
          </span>
        )}
        {c.sources.length > 0 && (
          <span className="flex flex-wrap gap-x-3">
            Sources:
            {c.sources.map((s, i) => (
              <Address key={i} url={s} label={shortUrl(s)} linked={linked} />
            ))}
          </span>
        )}
      </p>
    </li>
  );
}

function SignalList({ title, items }: { title: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <p className="text-xs text-muted">{title}</p>
      <ul className="mt-0.5 list-disc space-y-0.5 pl-4 leading-relaxed marker:text-muted">
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );
}

function Address({ url, label, linked }: { url: string; label: string; linked: boolean }) {
  // The addresses come from web research, so only ordinary web links are opened.
  if (!linked || !/^https?:\/\//i.test(url)) return <span>{label}</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-medium text-accent hover:underline hover:underline-offset-2"
    >
      {label} <ExternalLink className="h-3 w-3" aria-hidden />
    </a>
  );
}

/** "https://www.marlpit.example/news/new-hostels" becomes "marlpit.example/news/new-hostels". */
function shortUrl(url: string): string {
  const text = url.replace(/^https?:\/\/(www\.)?/i, '').replace(/[?#].*$/, '').replace(/\/$/, '');
  return text.length > 48 ? `${text.slice(0, 47)}...` : text;
}
