'use client';

import { Button } from '@/components/ui';

/** The last safety net. Problems with HubSpot or Claude are explained on the page itself. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <div role="alert" className="rounded-xl border border-urgent/30 bg-white p-6">
        <h2 className="text-lg font-semibold">Something went wrong on this page</h2>
        <p className="mt-2 text-sm">The terminal window that Rey runs in shows the details.</p>
        <Button size="md" onClick={reset} className="mt-4">
          Try again
        </Button>
      </div>
    </main>
  );
}
