'use client';

import { useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { RefreshCcw, Search } from 'lucide-react';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Home',
  '/inbox': 'Inbox',
  '/call-list': 'Call list',
  '/timezone-calls': 'APAC and Americas calls',
  '/wrap': 'Day wrap',
  '/leads': 'All leads',
  '/pipeline': 'Pipeline',
  '/deals': 'Deal review',
  '/meetings': 'Meetings',
  '/prospects': 'Prospects',
  '/setup': 'Settings',
};

function pageTitle(pathname: string): string {
  if (pathname.startsWith('/leads/')) return 'Lead';
  if (pathname.startsWith('/deals/')) return 'Deal review';
  if (pathname.startsWith('/meetings/')) return 'Meeting';
  return PAGE_TITLES[pathname] ?? '';
}

export function TopBar() {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState('');
  const [refreshing, startRefresh] = useTransition();

  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between border-b border-line bg-white px-6">
      <h1 className="text-base font-semibold text-ink">{pageTitle(pathname)}</h1>
      <div className="flex items-center gap-2">
        <form
          role="search"
          className="relative"
          onSubmit={e => {
            e.preventDefault();
            if (query.trim()) router.push(`/leads?q=${encodeURIComponent(query.trim())}`);
          }}
        >
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search leads"
            aria-label="Search leads"
            className="w-72 rounded-lg border border-line bg-white py-1.5 pl-8 pr-3 text-sm text-ink placeholder:text-muted"
          />
        </form>
        <button
          type="button"
          onClick={() => startRefresh(() => router.refresh())}
          className="rounded-lg p-2 text-muted transition hover:bg-soft hover:text-ink"
          title="Load again from HubSpot"
          aria-label="Load again from HubSpot"
        >
          <RefreshCcw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </header>
  );
}
