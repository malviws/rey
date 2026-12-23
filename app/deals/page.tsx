import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageProblem } from '@/components/PageProblem';
import { Empty, Eyebrow } from '@/components/ui';
import { dealOutcome, type DealOutcome } from '@/lib/dealReview';
import { daysAgo, daysSince } from '@/lib/dates';
import { formatMoney } from '@/lib/format';
import { getHubSpotClient, type HubSpotDeal, type HubSpotPipeline } from '@/lib/hubspot';
import { loadPage, requireReady } from '@/lib/page';

export const dynamic = 'force-dynamic';

interface DealRow {
  id: string;
  name: string;
  details: string;
  amount: string;
  probability: string | null;
  outcome: DealOutcome;
}

function toRow(deal: HubSpotDeal, pipelines: HubSpotPipeline[], currency: string | null): DealRow {
  const p = deal.properties;
  const pipeline = pipelines.find(x => x.id === p.pipeline);
  const stage = pipeline?.stages.find(s => s.id === p.dealstage);
  const outcome = dealOutcome(stage);
  const days = daysSince(p.createdate);
  const probability = Number(p.hs_deal_stage_probability);
  return {
    id: deal.id,
    name: p.dealname || '(deal without a name)',
    details: [
      pipelines.length > 1 && pipeline?.label,
      stage?.label ?? 'Stage unknown',
      days !== null && `created ${daysAgo(days)}`,
    ]
      .filter(Boolean)
      .join(', '),
    amount: formatMoney(p.amount, p.deal_currency_code || currency),
    probability:
      outcome === 'open' && p.hs_deal_stage_probability && Number.isFinite(probability)
        ? `${Math.round(probability * 100)}% likely`
        : null,
    outcome,
  };
}

const SECTIONS: Array<{ outcome: DealOutcome; title: string; note?: string }> = [
  { outcome: 'open', title: 'Open' },
  { outcome: 'lost', title: 'Lost', note: 'A review shows what would have been worth doing differently.' },
  { outcome: 'won', title: 'Won' },
];

export default async function DealsPage() {
  const { ownerId, account } = (await requireReady()).hubspot;
  const { data, error } = await loadPage('deals', async () => {
    const hs = getHubSpotClient();
    const [deals, pipelines] = await Promise.all([hs.searchAllDealsByOwner(ownerId), hs.getDealPipelines()]);
    return deals.map(d => toRow(d, pipelines, account.currency));
  });
  if (error) return <PageProblem error={error} />;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-6">
      <p className="text-sm text-muted">
        Choose a deal, and Rey reads everything logged on it: where it stands, who is involved, and what to do next.
      </p>
      {data.length === 0 && <Empty>HubSpot has no deals of yours.</Empty>}
      {SECTIONS.map(({ outcome, title, note }) => {
        const rows = data.filter(r => r.outcome === outcome);
        if (rows.length === 0) return null;
        return (
          <section key={outcome}>
            <div className="mb-2 flex items-baseline gap-3">
              <Eyebrow className="text-ink">
                {title} ({rows.length})
              </Eyebrow>
              {note && <span className="text-xs text-muted">{note}</span>}
            </div>
            <ul className="overflow-hidden rounded-xl border border-line bg-white">
              {rows.map(r => (
                <li key={r.id} className="border-b border-line last:border-b-0">
                  <Link href={`/deals/${r.id}/review`} className="group flex items-center gap-5 px-5 py-3 transition hover:bg-soft">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{r.name}</span>
                      <span className="block truncate text-xs text-muted">{r.details}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-medium tabular-nums">{r.amount}</span>
                      {r.probability && <span className="block text-xs text-muted">{r.probability}</span>}
                    </span>
                    <span className="inline-flex w-20 shrink-0 items-center justify-end gap-1.5 text-sm font-medium text-accent group-hover:underline group-hover:underline-offset-2">
                      Review <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
