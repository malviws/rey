import Link from 'next/link';
import type { AppInfo } from './AppContext';
import { AppProvider } from './AppContext';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppShell({ info, children }: { info: AppInfo; children: React.ReactNode }) {
  return (
    <AppProvider info={info}>
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          {info.mode === 'sample' && (
            <div className="flex items-center justify-between gap-4 border-b border-line bg-soft px-6 py-1.5 text-xs text-muted">
              <span>Sample data: these companies and people are made up, and nothing you do here is saved or sent.</span>
              <Link href="/setup" className="shrink-0 font-medium text-accent underline underline-offset-2">
                Set up Rey with your own keys
              </Link>
            </div>
          )}
          <TopBar />
          <div className="flex-1">{children}</div>
        </div>
      </div>
    </AppProvider>
  );
}
