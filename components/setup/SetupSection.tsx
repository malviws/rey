import { Check } from 'lucide-react';

export type SectionStatus = 'done' | 'needed' | 'optional';

const STATUS: Record<SectionStatus, { label: string; style: string }> = {
  done: { label: 'Done', style: 'border-good/30 bg-good-tint text-good' },
  needed: { label: 'Needed', style: 'border-attention/30 bg-attention-tint text-attention' },
  optional: { label: 'Optional', style: 'border-info/20 bg-info-tint text-info' },
};

/** One step of the setup, also used as a section of Settings. */
export function SetupSection({
  id,
  title,
  status,
  children,
}: {
  id: string;
  title: string;
  status: SectionStatus;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 rounded-xl border border-line bg-white p-6">
      <header className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS[status].style}`}>
          {status === 'done' && <Check className="h-3 w-3" aria-hidden />}
          {STATUS[status].label}
        </span>
      </header>
      <div className="space-y-4 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

export const FIELD_CLASS = 'block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm placeholder:text-muted';

/** Label, input and an explanation below it. */
export function Field({
  label,
  hint,
  required = false,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">
        {label}
        {required && <span className="text-muted"> (required)</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** Steps to get a key, folded away until they are needed. */
export function HowTo({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-lg bg-soft px-4 py-3">
      <summary className="cursor-pointer list-none text-sm font-medium text-accent marker:hidden">
        <span className="group-open:hidden">Show: </span>
        {summary}
      </summary>
      <div className="mt-3 space-y-3 text-sm">{children}</div>
    </details>
  );
}
