import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <div className="rounded-xl border border-line bg-white p-6">
        <h2 className="text-lg font-semibold">This page does not exist</h2>
        <p className="mt-2 text-sm text-muted">The address may be mistyped, or it belongs to a record that was deleted.</p>
        <Link href="/" className="mt-4 inline-block text-sm font-medium text-accent underline underline-offset-2">
          Go to the home page
        </Link>
      </div>
    </main>
  );
}
