import { CallListTabs } from '@/components/CallListTabs';
import { requireReady } from '@/lib/page';

export const dynamic = 'force-dynamic';

export default async function CallListPage() {
  await requireReady();
  return (
    <main className="mx-auto max-w-6xl px-6 py-6">
      <CallListTabs />
    </main>
  );
}
