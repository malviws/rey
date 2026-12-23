'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Calendar,
  FileSearch,
  Globe2,
  Home,
  Inbox,
  Phone,
  Settings,
  Sunset,
  Target,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './AppContext';
import { GoalTracker } from './GoalTracker';

interface NavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
}

const NAV_SECTIONS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Today',
    items: [
      { href: '/', label: 'Home', Icon: Home },
      { href: '/inbox', label: 'Inbox', Icon: Inbox },
      { href: '/call-list', label: 'Call list', Icon: Phone },
      { href: '/timezone-calls', label: 'APAC/Americas calls', Icon: Globe2 },
      { href: '/wrap', label: 'Day wrap', Icon: Sunset },
    ],
  },
  {
    label: 'Pipeline',
    items: [
      { href: '/leads', label: 'Leads', Icon: Users },
      { href: '/pipeline', label: 'Pipeline', Icon: BarChart3 },
      { href: '/deals', label: 'Deal review', Icon: FileSearch },
    ],
  },
  {
    label: 'Prep',
    items: [
      { href: '/meetings', label: 'Meetings', Icon: Calendar },
      { href: '/prospects', label: 'Prospects', Icon: Target },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/');
}

export function Sidebar() {
  const pathname = usePathname();
  const { userName, userEmail } = useApp();

  return (
    // The coloured column is as long as the page; its content stays in view.
    <aside className="w-60 shrink-0 border-r border-line bg-soft text-ink">
      <div className="sticky top-0 flex h-screen flex-col">
        <Link href="/" className="block px-5 pb-4 pt-5">
          <div className="text-2xl font-bold leading-none tracking-tight">Rey</div>
          <div className="mt-1.5 text-xs text-muted">Follow-up assistant</div>
        </Link>

        <nav className="flex-1 overflow-y-auto px-3 pb-3">
          {NAV_SECTIONS.map(section => (
            <div key={section.label} className="mb-3">
              <div className="mb-1 px-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                {section.label}
              </div>
              <ul className="space-y-0.5">
                {section.items.map(item => (
                  <li key={item.href}>
                    <NavLink item={item} active={isActive(pathname, item.href)} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <GoalTracker />

        <div className="border-t border-line px-3 pb-3 pt-2">
          <NavLink item={{ href: '/setup', label: 'Settings', Icon: Settings }} active={pathname === '/setup'} />
          <div className="mt-1.5 px-2.5">
            <div className="truncate text-sm font-medium">{userName}</div>
            <div className="truncate text-xs text-muted">{userEmail}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
        active ? 'bg-accent text-white' : 'text-ink hover:bg-white'
      }`}
    >
      <item.Icon className="h-4 w-4 shrink-0" aria-hidden />
      {item.label}
    </Link>
  );
}
