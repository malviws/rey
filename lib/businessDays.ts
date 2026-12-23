/**
 * Returns a Date representing 1 business day before `now`. Treats Saturday and
 * Sunday as non-business days. Used to detect "I emailed them more than 1
 * business day ago and they haven't replied" — the call-list signal.
 *
 * Examples (assuming local time):
 *   now = Tue, Wed, Thu, Fri  → previous calendar day
 *   now = Mon                 → previous Friday (3 days back)
 *   now = Sat                 → Friday  (1 day back)
 *   now = Sun                 → Friday  (2 days back)
 */
export function lastBusinessDayCutoff(now: Date = new Date()): Date {
  const day = now.getDay(); // 0=Sun, 1=Mon ... 6=Sat
  let daysBack: number;
  if (day === 1) daysBack = 3; // Mon → Fri
  else if (day === 0) daysBack = 2; // Sun → Fri
  else if (day === 6) daysBack = 1; // Sat → Fri
  else daysBack = 1; // Tue–Fri → previous calendar day

  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - daysBack);
  return cutoff;
}
