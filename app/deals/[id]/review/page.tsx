import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DealReviewPanel } from '@/components/DealReviewPanel';
import { requireReady } from '@/lib/page';

export const dynamic = 'force-dynamic';

export default function DealReviewPage({ params }: { params: { id: string } }) {
  requireReady();
  return (
    <main className="mx-auto max-w-5xl space-y-4 px-6 py-6">
      <Link href="/deals" className="inline-flex items-center gap-1 text-xs text-muted transition hover:text-ink">
        <ArrowLeft className="h-3 w-3" aria-hidden /> All deals
      </Link>
      <DealReviewPanel dealId={params.id} />
    </main>
  );
}
