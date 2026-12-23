import { ProspectsPanel } from '@/components/ProspectsPanel';
import { requireReady } from '@/lib/page';

export const dynamic = 'force-dynamic';

export default async function ProspectsPage() {
  const { profile } = await requireReady();
  return (
    <main className="mx-auto max-w-5xl px-6 py-6">
      <ProspectsPanel idealCustomer={profile.idealCustomer} />
    </main>
  );
}
