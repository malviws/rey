import { FilterableLeadList } from '@/components/FilterableLeadList';
import { PageProblem } from '@/components/PageProblem';
import { Empty } from '@/components/ui';
import { loadScoredLeads } from '@/lib/dayPlan';
import { stageLabels } from '@/lib/format';
import { loadPage, requireReady } from '@/lib/page';
import type { Score } from '@/lib/score';

export const dynamic = 'force-dynamic';

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { ownerId } = (await requireReady()).hubspot;
  const { data, error } = await loadPage('leads', () => loadScoredLeads(ownerId));
  if (error) return <PageProblem error={error} />;

  const { scored, pipelines } = data;
  const used = new Set(scored.map(s => s.lead.properties.hs_pipeline_stage));
  const stages = pipelines.flatMap(p => [...p.stages].sort((a, b) => a.displayOrder - b.displayOrder)).filter(s => used.has(s.id));
  const count = (score: Score) => scored.filter(s => s.score === score).length;
  const query = typeof q === 'string' ? q : '';

  return (
    <main className="mx-auto max-w-7xl space-y-4 px-6 py-6">
      <p className="text-sm text-muted">
        <span className="text-2xl font-bold tabular-nums text-ink">{scored.length}</span> leads: {count('hot')} hot, {count('warm')} warm,{' '}
        {count('cold')} cold. Closed leads are included.
      </p>
      {scored.length === 0 ? (
        <Empty>You have no leads in HubSpot yet.</Empty>
      ) : (
        <FilterableLeadList
          // A search from the top bar starts the list afresh.
          key={query}
          scored={scored}
          stages={stages.map(s => s.id)}
          stageNames={stageLabels(pipelines)}
          initialQuery={query}
        />
      )}
    </main>
  );
}
