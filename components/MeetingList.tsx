import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

export interface MeetingListItem {
  key: string;
  href: string;
  title: string;
  dateIso: string;
  /** For example who took part. */
  detail?: string;
  /** Short state on the right, for example "34 min" or "Being processed". */
  note?: string;
  current?: boolean;
}

/** Past meetings and recordings, each leading to its recap. */
export function MeetingList({ items }: { items: MeetingListItem[] }) {
  return (
    <ul className="overflow-hidden rounded-xl border border-line bg-white">
      {items.map(item => {
        const date = new Date(item.dateIso);
        const valid = item.dateIso && Number.isFinite(date.getTime());
        return (
          <li key={item.key} className="border-b border-line last:border-b-0">
            <Link
              href={item.href}
              aria-current={item.current ? 'true' : undefined}
              className={`group flex items-center gap-4 px-5 py-2.5 transition hover:bg-soft ${item.current ? 'bg-soft' : ''}`}
            >
              <span className="w-24 shrink-0 text-xs">
                <span className="block font-medium">
                  {valid ? date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : 'No date'}
                </span>
                {valid && (
                  <span className="block tabular-nums text-muted">
                    {date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium group-hover:text-accent">{item.title}</span>
                {item.detail && <span className="block truncate text-xs text-muted">{item.detail}</span>}
              </span>
              {item.note && <span className="shrink-0 text-xs text-muted">{item.note}</span>}
              <ChevronRight className="h-4 w-4 shrink-0 text-muted group-hover:text-ink" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
