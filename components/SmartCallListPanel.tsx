'use client';

import { useCallback, useEffect } from 'react';
import { RefreshCcw } from 'lucide-react';
import { getJson, postJson } from '@/lib/clientFetch';
import { recordUrl } from '@/lib/hubspotLinks';
import type { CallPick, SmartCallListPayload } from '@/lib/smartCallList';
import { useApp } from './AppContext';
import { CallPickRow } from './CallPickRow';
import { Button, Empty, ErrorNote, Eyebrow, Working } from './ui';
import { useTask } from './useTask';

/** Fifteen people to call today: some to follow up with, some to meet. */
export function SmartCallListPanel() {
  const { portal } = useApp();
  const { data, error, busy, run } = useTask<SmartCallListPayload>(true);

  const write = useCallback(
    (refresh: boolean) => run(signal => postJson(`/api/call-list/smart${refresh ? '?refresh=1' : ''}`, {}, signal)),
    [run]
  );
  useEffect(() => {
    void run(async signal => {
      const today = await getJson<SmartCallListPayload>('/api/call-list/smart', signal);
      return today ?? postJson<SmartCallListPayload>('/api/call-list/smart', {}, signal);
    });
  }, [run]);

  if (error && !data) return <ErrorNote error={error} onRetry={() => write(false)} />;
  if (!data) {
    return (
      <div className="rounded-xl border border-line bg-white p-6">
        <Working>Reading the history of your leads and contacts. The first list of the day takes one to three minutes.</Working>
      </div>
    );
  }

  const groups: Array<{ pool: CallPick['pool']; title: string }> = [
    { pool: 'follow_up', title: 'Follow up' },
    { pool: 'new', title: 'New people' },
  ];
  let number = 0;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Chosen from {data.meta.considered.leads} leads and {data.meta.considered.contacts} contacts.
          {data.meta.unread > 0 && ` HubSpot did not return the history of ${data.meta.unread}, so they are missing here.`}
        </p>
        <Button Icon={RefreshCcw} busy={busy} onClick={() => write(true)}>
          Choose again
        </Button>
      </div>
      {error && <ErrorNote error={error} />}
      {data.picks.length === 0 && <Empty>Nobody needs a call today.</Empty>}
      {groups.map(({ pool, title }) => {
        const picks = data.picks.filter(p => p.pool === pool);
        if (picks.length === 0) return null;
        return (
          <section key={pool}>
            <Eyebrow className="mb-2 text-ink">
              {title} ({picks.length})
            </Eyebrow>
            <ol className="overflow-hidden rounded-xl border border-line bg-white">
              {picks.map(p => (
                <CallPickRow
                  key={`${p.kind}-${p.id}`}
                  number={++number}
                  title={p.name}
                  subtitle={[p.role, p.company].filter(Boolean).join(', ')}
                  priority={p.priority}
                  guess={p.reasonType === 'speculation'}
                  daysSince={p.daysSince}
                  reason={p.reason}
                  opener={p.suggestedOpener}
                  people={[{ id: p.id, name: p.name, role: '', phone: p.phone, email: p.email, showName: false }]}
                  link={
                    p.kind === 'lead'
                      ? { href: `/leads/${p.id}`, label: 'Open the lead', external: false }
                      : { href: recordUrl(portal, 'contact', p.id), label: 'Open in HubSpot', external: portal !== null }
                  }
                />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
