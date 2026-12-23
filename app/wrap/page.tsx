import { WrapPanel } from '@/components/WrapPanel';
import { requireReady } from '@/lib/page';

export const dynamic = 'force-dynamic';

export default async function WrapPage() {
  await requireReady();
  return (
    <main className="mx-auto max-w-4xl px-6 py-6">
      <WrapPanel />
    </main>
  );
}
