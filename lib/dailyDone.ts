import { getCached, setCached } from './cache';
import { localDateKey } from './dates';

/**
 * Leads marked as called by hand, per person and day.
 *
 * This is independent of HubSpot: the count on the call list changes at once,
 * whether or not the call has been logged there yet. The next day's list leaves
 * these leads out when it carries over what wasn't done.
 */

interface Entry {
  leadIds: string[];
  ts: number;
}

const SCOPE = 'daily-call-list-done';

function key(ownerId: number, dateKey: string = localDateKey()): string {
  return `${ownerId}-${dateKey}`;
}

export async function getMarkedDone(
  ownerId: number,
  dateKey: string = localDateKey()
): Promise<Set<string>> {
  const hit = await getCached<Entry>(SCOPE, key(ownerId, dateKey));
  if (!hit || !Array.isArray(hit.leadIds)) return new Set();
  return new Set(hit.leadIds);
}

export async function setMarkedDone(
  ownerId: number,
  leadId: string,
  done: boolean,
  dateKey: string = localDateKey()
): Promise<Set<string>> {
  const set = await getMarkedDone(ownerId, dateKey);
  if (done) set.add(leadId);
  else set.delete(leadId);
  await setCached<Entry>(SCOPE, key(ownerId, dateKey), {
    leadIds: Array.from(set),
    ts: Date.now(),
  });
  return set;
}
