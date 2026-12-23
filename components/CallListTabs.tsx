'use client';

import { useState } from 'react';
import { Building2, Users, type LucideIcon } from 'lucide-react';
import { CompanyCallListPanel } from './CompanyCallListPanel';
import { SmartCallListPanel } from './SmartCallListPanel';

const TABS = {
  companies: { label: 'Companies', Icon: Building2, Panel: CompanyCallListPanel },
  people: { label: 'People', Icon: Users, Panel: SmartCallListPanel },
} as const;

type TabKey = keyof typeof TABS;

/** Two views of today's calls. An opened list stays mounted, so switching doesn't interrupt it. */
export function CallListTabs() {
  const [tab, setTab] = useState<TabKey>('companies');
  const [opened, setOpened] = useState<ReadonlySet<TabKey>>(new Set<TabKey>(['companies']));

  function open(key: TabKey) {
    setTab(key);
    setOpened(prev => new Set(prev).add(key));
  }

  return (
    <div className="space-y-4">
      <div role="tablist" className="flex w-fit gap-1 rounded-lg bg-soft p-1">
        {(Object.keys(TABS) as TabKey[]).map(key => {
          const { label, Icon } = TABS[key] as { label: string; Icon: LucideIcon };
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => open(key)}
              className={`flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition ${
                tab === key ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </button>
          );
        })}
      </div>
      {(Object.keys(TABS) as TabKey[]).map(key => {
        const { Panel } = TABS[key];
        return (
          opened.has(key) && (
            <div key={key} role="tabpanel" hidden={tab !== key}>
              <Panel />
            </div>
          )
        );
      })}
    </div>
  );
}
