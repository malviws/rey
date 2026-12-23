import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ScoreBadge } from '@/components/Badge';
import { PageProblem } from '@/components/PageProblem';
import { Empty } from '@/components/ui';
import { loadScoredLeads } from '@/lib/dayPlan';
import { leadDisplayName, relativeTime } from '@/lib/format';
import { categoriseAll } from '@/lib/insights';
import { loadPage, requireReady } from '@/lib/page';

export const dynamic = 'force-dynamic';

export default async function InboxPage() {
  const { ownerId } = (await requireReady()).hubspot;
  const { data, error } = await loadPage('inbox', async () => categoriseAll((await loadScoredLeads(ownerId)).scored).awaitsReply);
  if (error) return <PageProblem error={error} />;

  return (
    <main className="mx-auto max-w-4xl space-y-4 px-6 py-6">
      <p className="text-sm text-muted">
        Leads who wrote to you within the last 14 days and have no answer yet. Whoever has waited longest comes first.
      </p>
      {data.length === 0 ? (
        <Empty>Nobody is waiting for an answer from you.</Empty>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-line bg-white">
          {data.map(({ lead, score, lastActivityIso }) => {
            const p = lead.properties;
            return (
              <li key={lead.id} className="border-b border-line last:border-b-0">
                <Link href={`/leads/${lead.id}`} className="group flex items-center gap-5 px-5 py-4 transition hover:bg-soft">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2.5">
                      <span className="truncate font-semibold">{leadDisplayName(p)}</span>
                      <ScoreBadge score={score} />
                    </div>
                    <p className="mt-0.5 truncate text-sm text-muted">
                      {[p.hs_contact_job_title, p.hs_associated_company_name].filter(Boolean).join(', ')}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm text-muted" suppressHydrationWarning>
                    Wrote {relativeTime(lastActivityIso)}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-accent group-hover:underline group-hover:underline-offset-2">
                    Write the reply <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
