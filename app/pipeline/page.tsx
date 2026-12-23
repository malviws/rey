import Link from 'next/link';
import { PageProblem } from '@/components/PageProblem';
import { ScoreDot } from '@/components/Badge';
import { Empty } from '@/components/ui';
import { loadScoredLeads } from '@/lib/dayPlan';
import { formatStageCategory, leadDisplayName, relativeTime } from '@/lib/format';
import type { HubSpotPipeline } from '@/lib/hubspot';
import { loadPage, requireReady } from '@/lib/page';
import type { ScoredLead } from '@/lib/score';

export const dynamic = 'force-dynamic';

/** Leads shown per stage before "Show all". */
const FIRST = 5;

/** One hue, from strong to light in the order of the stages. */
const SHADES = [
  'bg-accent text-white',
  'bg-accent/85 text-white',
  'bg-accent/60 text-ink',
  'bg-accent/40 text-ink',
  'bg-accent/25 text-ink',
  'bg-info/40 text-ink',
  'bg-info/25 text-ink',
  'bg-info/15 text-ink',
];
const shade = (i: number) => SHADES[Math.min(i, SHADES.length - 1)];

interface StageGroup {
  key: string;
  label: string;
  order: number;
  leads: ScoredLead[];
}

/** Leads by stage, in the order the stages have in HubSpot. */
function groupByStage(scored: ScoredLead[], pipelines: HubSpotPipeline[]): StageGroup[] {
  const known = new Map<string, { label: string; order: number }>();
  const inUse = pipelines.filter(p => scored.some(s => s.lead.properties.hs_pipeline === p.id));
  inUse.forEach((pipeline, i) => {
    for (const stage of pipeline.stages) {
      known.set(stage.id, {
        label: inUse.length > 1 ? `${pipeline.label}: ${stage.label}` : stage.label,
        order: i * 1000 + stage.displayOrder,
      });
    }
  });

  const groups = new Map<string, StageGroup>();
  for (const s of scored) {
    const p = s.lead.properties;
    const stage = known.get(p.hs_pipeline_stage ?? '');
    const category = formatStageCategory(p.hs_pipeline_stage_category_v2);
    const label = stage?.label ?? (category === '-' ? 'No stage' : category);
    const key = stage ? p.hs_pipeline_stage! : label;
    const group = groups.get(key) ?? { key, label, order: stage?.order ?? Number.MAX_SAFE_INTEGER, leads: [] };
    group.leads.push(s);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.order - b.order);
}

export default async function PipelinePage() {
  const { ownerId } = (await requireReady()).hubspot;
  const { data, error } = await loadPage('pipeline', () => loadScoredLeads(ownerId));
  if (error) return <PageProblem error={error} />;

  const groups = groupByStage(data.scored, data.pipelines);
  const total = data.scored.length;
  if (total === 0) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-6">
        <Empty>HubSpot has no leads of yours.</Empty>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-6 py-6">
      <p className="text-sm text-muted">
        Your {total} {total === 1 ? 'lead' : 'leads'} by stage. Within a stage, the warmest come first.
      </p>
      <div className="flex h-10 overflow-hidden rounded-xl border border-line bg-white" aria-hidden>
        {groups.map((g, i) => {
          const share = (g.leads.length / total) * 100;
          return (
            <div
              key={g.key}
              className={`flex items-center justify-center border-r border-white text-xs font-semibold tabular-nums last:border-r-0 ${shade(i)}`}
              style={{ width: `${share}%` }}
              title={`${g.label}: ${g.leads.length}`}
            >
              {share >= 4 && g.leads.length}
            </div>
          );
        })}
      </div>
      {groups.map((g, i) => (
        <section key={g.key} className="overflow-hidden rounded-xl border border-line bg-white">
          <header className="flex items-center gap-3 px-5 py-3">
            <span className={`h-3 w-3 rounded-sm ${shade(i)}`} aria-hidden />
            <h2 className="flex-1 text-sm font-semibold">{g.label}</h2>
            <span className="text-sm font-semibold tabular-nums">{g.leads.length}</span>
          </header>
          <LeadLines leads={g.leads.slice(0, FIRST)} />
          {g.leads.length > FIRST && (
            <details className="group border-t border-line">
              <summary className="cursor-pointer list-none px-5 py-2.5 text-center text-xs font-medium text-muted transition hover:bg-soft hover:text-ink [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Show {g.leads.length - FIRST} more</span>
                <span className="hidden group-open:inline">Show fewer</span>
              </summary>
              <LeadLines leads={g.leads.slice(FIRST)} />
            </details>
          )}
        </section>
      ))}
    </main>
  );
}

function LeadLines({ leads }: { leads: ScoredLead[] }) {
  return (
    <ul>
      {leads.map(({ lead, score, lastActivityIso }) => (
        <li key={lead.id}>
          <Link
            href={`/leads/${lead.id}`}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_80px_90px] items-center gap-4 border-t border-line px-5 py-2 text-sm transition hover:bg-soft"
          >
            <span className="truncate font-medium">{leadDisplayName(lead.properties)}</span>
            <span className="truncate text-muted">{lead.properties.hs_associated_company_name || '-'}</span>
            <ScoreDot score={score} />
            <span className="text-right text-xs text-muted" suppressHydrationWarning>
              {relativeTime(lastActivityIso)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
