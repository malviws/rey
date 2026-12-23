import { ActionQueues } from '@/components/ActionQueues';
import { ActivityFeed } from '@/components/ActivityFeed';
import { AskRey } from '@/components/AskRey';
import { MeetingBriefCard } from '@/components/MeetingBriefCard';
import { PageProblem } from '@/components/PageProblem';
import { PlaybookPanel } from '@/components/PlaybookPanel';
import { ErrorNote } from '@/components/ui';
import { getMarkedDone } from '@/lib/dailyDone';
import { loadDayPlan } from '@/lib/dayPlan';
import { loadPage, requireReady } from '@/lib/page';
import { fetchTodayRepActions } from '@/lib/todayActions';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { ownerId } = (await requireReady()).hubspot;
  const { data, error } = await loadPage('home', async () => {
    const [plan, today, ticked] = await Promise.all([
      loadDayPlan(ownerId),
      // Only decides which leads are crossed out, so the page works without it.
      fetchTodayRepActions(ownerId).catch(() => null),
      getMarkedDone(ownerId),
    ]);
    return { plan, today, ticked };
  });
  if (error) return <PageProblem error={error} />;
  const { plan, today, ticked } = data;

  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-6">
        <PlaybookPanel />
        {plan.meetings.length > 0 && <MeetingBriefCard meetings={plan.meetings} />}
        {plan.meetingsProblem && (
          <ErrorNote error={{ message: `Your meetings are missing here. ${plan.meetingsProblem}` }} />
        )}
        <ActionQueues
          data={plan.categorised}
          stages={plan.stages}
          todayActionLeadIds={[...(today?.leadIds ?? [])]}
          todayActionContactIds={[...(today?.contactIds ?? [])]}
          manualDoneLeadIds={[...ticked]}
        />
      </div>
      <aside className="space-y-6 lg:sticky lg:top-20 lg:h-fit">
        <ActivityFeed />
        <AskRey />
      </aside>
    </main>
  );
}
