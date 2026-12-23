import type { Score } from '@/lib/score';

export type PillVariant = Score | 'awaits-reply' | 'stuck' | 'recently-engaged';

const STYLES: Record<PillVariant, string> = {
  hot: 'border-urgent/30 bg-urgent-tint text-urgent',
  warm: 'border-attention/30 bg-attention-tint text-attention',
  cold: 'border-info/20 bg-info-tint text-info',
  'awaits-reply': 'border-accent bg-white text-accent',
  stuck: 'border-line bg-white text-muted',
  'recently-engaged': 'border-good/30 bg-good-tint text-good',
};

export function Pill({ variant, label }: { variant: PillVariant; label: string }) {
  return (
    <span
      className={`inline-flex w-fit items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4 ${STYLES[variant]}`}
    >
      {label}
    </span>
  );
}

const SCORE_LABEL: Record<Score, string> = { hot: 'Hot', warm: 'Warm', cold: 'Cold' };

export function ScoreBadge({ score }: { score: Score }) {
  return <Pill variant={score} label={SCORE_LABEL[score]} />;
}

/** The same three levels as a dot with a word, for dense lists. */
export function ScoreDot({ score, detail }: { score: Score; detail?: string }) {
  const dot = { hot: 'bg-urgent', warm: 'bg-attention', cold: 'bg-info/40' }[score];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden />
      <span className="font-medium text-ink">{SCORE_LABEL[score]}</span>
      {detail && <span className="text-muted">{detail}</span>}
    </span>
  );
}
