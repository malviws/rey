import type { Brief } from '@/lib/brief';
import { Eyebrow } from './ui';

/** A meeting brief: what to say, what worries them, how to run the meeting. */
export function BriefContent({ brief }: { brief: Brief }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      <div>
        <Eyebrow className="mb-1.5 text-muted">Talking points</Eyebrow>
        <ul className="list-disc space-y-1.5 pl-4 marker:text-accent">
          {brief.talking_points.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      </div>
      {brief.latest_concerns.length > 0 && (
        <div className="rounded-lg border border-attention/30 bg-attention-tint p-3.5">
          <Eyebrow className="mb-1.5 text-attention">Their concerns</Eyebrow>
          <ul className="list-disc space-y-1.5 pl-4 marker:text-accent">
            {brief.latest_concerns.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <Eyebrow className="mb-1.5 text-muted">Suggested agenda</Eyebrow>
        <p>{brief.agenda_suggestion}</p>
      </div>
    </div>
  );
}
