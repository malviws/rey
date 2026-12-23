'use client';

import { useCallback, useEffect } from 'react';
import { RefreshCcw } from 'lucide-react';
import { getJson, postJson } from '@/lib/clientFetch';
import type { CompanyCallListPayload } from '@/lib/companyCallList';
import { recordUrl } from '@/lib/hubspotLinks';
import { useApp } from './AppContext';
import { CallPickRow } from './CallPickRow';
import { Button, Empty, ErrorNote, Working } from './ui';
import { useTask } from './useTask';

/** Ten companies to start or restart a conversation with today. */
export function CompanyCallListPanel() {
  const { portal } = useApp();
  const { data, error, busy, run } = useTask<CompanyCallListPayload>(true);

  const write = useCallback(
    (refresh: boolean) => run(signal => postJson(`/api/call-list/companies${refresh ? '?refresh=1' : ''}`, {}, signal)),
    [run]
  );
  useEffect(() => {
    void run(async signal => {
      const today = await getJson<CompanyCallListPayload>('/api/call-list/companies', signal);
      return today ?? postJson<CompanyCallListPayload>('/api/call-list/companies', {}, signal);
    });
  }, [run]);

  if (error && !data) return <ErrorNote error={error} onRetry={() => write(false)} />;
  if (!data) {
    return (
      <div className="rounded-xl border border-line bg-white p-6">
        <Working>Reading the history of your companies. The first list of the day takes one to three minutes.</Working>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Chosen from {data.meta.eligible} companies of yours. Customers and companies with a closed or advanced deal are left out.
          {data.meta.unread > 0 && ` HubSpot did not return the history of ${data.meta.unread}, so they are missing here.`}
        </p>
        <Button Icon={RefreshCcw} busy={busy} onClick={() => write(true)}>
          Choose again
        </Button>
      </div>
      {error && <ErrorNote error={error} />}
      {data.picks.length === 0 ? (
        <Empty>No company needs a call today.</Empty>
      ) : (
        <ol className="overflow-hidden rounded-xl border border-line bg-white">
          {data.picks.map((p, i) => (
            <CallPickRow
              key={p.companyId}
              number={i + 1}
              title={p.name}
              subtitle={p.country}
              priority={p.priority}
              guess={p.reasonType === 'speculation'}
              daysSince={p.daysSince}
              reason={p.reason}
              opener={p.suggestedOpener}
              people={p.contacts}
              link={{ href: recordUrl(portal, 'company', p.companyId), label: 'Open in HubSpot', external: portal !== null }}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
