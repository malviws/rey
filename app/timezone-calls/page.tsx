import { PageProblem } from '@/components/PageProblem';
import { TimezoneCallList } from '@/components/TimezoneCallList';
import { loadPage, requireReady } from '@/lib/page';
import { generateTimezoneCallList } from '@/lib/timezoneCallList';

export const dynamic = 'force-dynamic';

export default async function TimezoneCallsPage() {
  const { ownerId } = (await requireReady()).hubspot;
  const { data, error } = await loadPage('timezone calls', () => generateTimezoneCallList(ownerId));
  if (error) return <PageProblem error={error} />;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-6">
      <p className="text-sm text-muted">
        Your contacts in Asia-Pacific and the Americas with their local time. Whoever is at work right now comes first.
      </p>
      <TimezoneCallList data={data} serverNow={Date.now()} />
    </main>
  );
}
