/**
 * Dates in the user's own time zone. Rey runs on the user's computer, so the
 * server's local time is theirs.
 */

/** yyyy-mm-dd */
export function localDateKey(d: Date = new Date()): string {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/** "2026-03-04 (Wednesday)", for prompts. */
export function todayForPrompt(d: Date = new Date()): string {
  return `${localDateKey(d)} (${d.toLocaleDateString('en-GB', { weekday: 'long' })})`;
}

/** Calendar days since then: 0 is today, 1 is yesterday. Null without a usable date. */
export function daysSince(iso: string | null | undefined): number | null {
  const then = new Date(iso || NaN);
  if (Number.isNaN(then.getTime())) return null;
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  // Rounded, because a day has 23 or 25 hours when the clocks change.
  return Math.max(0, Math.round((midnight(new Date()) - midnight(then)) / 86_400_000));
}

/** "today", "yesterday" or "12 days ago". */
export function daysAgo(days: number | null): string {
  if (days === null) return 'at an unknown time';
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

/** "2026-03-04 14:30", for prompts. */
export function localDateTime(d: Date): string {
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${localDateKey(d)} ${hours}:${minutes}`;
}
