import type { FriendlyError } from '@/lib/errors';

/** Shown in place of a page whose data could not be loaded. */
export function PageProblem({ error }: { error: FriendlyError }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <div role="alert" className="rounded-xl border border-urgent/30 bg-white p-6">
        <h2 className="text-lg font-semibold">This page could not be loaded</h2>
        <p className="mt-2 break-words text-sm text-ink">{error.message}</p>
        <div className="mt-4 flex gap-5 text-sm font-medium">
          {error.setupUrl && (
            <a href={error.setupUrl} className="text-accent underline underline-offset-2">
              Open Settings
            </a>
          )}
          {/* An empty link loads the same address again. */}
          <a href="" className="underline underline-offset-2">
            Try again
          </a>
        </div>
      </div>
    </main>
  );
}
