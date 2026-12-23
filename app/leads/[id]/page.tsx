import { DraftPanel } from '@/components/DraftPanel';
import { LeadHeader } from '@/components/LeadHeader';
import { LeadStageActions } from '@/components/LeadStageActions';
import { PageProblem } from '@/components/PageProblem';
import { QuickLogButtons } from '@/components/QuickLogButtons';
import { SummaryPanel } from '@/components/SummaryPanel';
import { Timeline } from '@/components/Timeline';
import { Eyebrow } from '@/components/ui';
import { stageLabels } from '@/lib/format';
import { getHubSpotClient } from '@/lib/hubspot';
import { loadPage, requireReady } from '@/lib/page';
import { getMatchingTranscripts } from '@/lib/promptContext';
import { scoreLead } from '@/lib/score';
import { buildTimeline, timelineSummary } from '@/lib/timeline';

export const dynamic = 'force-dynamic';

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireReady();
  const { data, error } = await loadPage('lead', async () => {
    const hs = getHubSpotClient();
    const [detail, pipelines] = await Promise.all([hs.getLeadDetail(id), hs.getLeadPipelines()]);
    // Recordings are optional: without Fireflies this is an empty list.
    const recordings = (await getMatchingTranscripts(detail).catch(() => [])).sort(
      (a, b) => Date.parse(b.dateString) - Date.parse(a.dateString)
    );
    return { detail, pipelines, recordings };
  });
  if (error) return <PageProblem error={error} />;

  const { detail, pipelines, recordings } = data;
  const p = detail.lead.properties;
  const timeline = buildTimeline(detail.engagements, recordings);
  const pipeline = pipelines.find(x => x.id === p.hs_pipeline);

  return (
    <>
      <LeadHeader
        scored={scoreLead(detail.lead)}
        contact={detail.contact}
        summary={timelineSummary(detail.engagements)}
        stages={stageLabels(pipelines)}
      />
      {/* On a wide screen the summary and the email stand side by side. */}
      <main className="mx-auto grid max-w-7xl items-start gap-6 px-6 py-6 lg:grid-cols-[minmax(0,1fr)_300px] wide:grid-cols-[minmax(0,11fr)_minmax(0,10fr)_264px]">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <SummaryPanel leadId={id} />
        </div>
        <div className="min-w-0 lg:col-start-1 lg:row-start-2 wide:col-start-2 wide:row-start-1">
          <DraftPanel
            leadId={id}
            contactEmail={detail.contact?.properties.email || p.hs_associated_contact_email || ''}
          />
        </div>
        <section className="min-w-0 lg:col-start-1 lg:row-start-3 wide:col-span-2 wide:row-start-2">
          <Eyebrow className="mb-3 text-muted">History ({timeline.length})</Eyebrow>
          <Timeline items={timeline} />
        </section>
        <aside className="space-y-6 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-3 lg:row-start-1 wide:col-start-3 wide:row-span-2">
          <QuickLogButtons
            leadId={id}
            contactId={detail.contact?.id ?? null}
            recording={recordings[0] ? { id: recordings[0].id, title: recordings[0].title, dateString: recordings[0].dateString } : null}
          />
          {pipeline && p.hs_pipeline_stage && (
            <LeadStageActions
              leadId={id}
              currentStageId={p.hs_pipeline_stage}
              stages={[...pipeline.stages].sort((a, b) => a.displayOrder - b.displayOrder).map(s => ({ id: s.id, label: s.label }))}
            />
          )}
        </aside>
      </main>
    </>
  );
}
