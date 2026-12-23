import { deleteCached, getCached, setCached } from './cache';
import { getMarkedDone } from './dailyDone';
import { localDateKey } from './dates';
import { awaitsYourReply, isLeadWorkable } from './insights';
import type { ScoredLead } from './score';

const TARGET = 20;

/** How many of each kind go on the list. */
const TARGETS = {
  hot: 6, // contact within 7 days
  warm: 8, // 8 to 30 days
  cold: 6, // 31 to 180 days
} as const;

const COLD_MAX_DAYS = 180;

type Bucket = 'hot' | 'warm' | 'cold';

interface CacheEntry {
  leadIds: string[];
  ts: number;
}

interface PrevEntry {
  leadIds: string[];
  dateKey: string;
}

/** Leads that were on an earlier list of the same day. */
interface SeenEntry {
  leadIds: string[];
}

function dailyKey(ownerId: number): string {
  return `${ownerId}-${localDateKey()}`;
}

function prevKey(ownerId: number): string {
  return String(ownerId);
}

/**
 * Which part of the daily list a lead belongs to, or null if it doesn't belong
 * on it: not workable, no contact yet, silent for too long, a meeting already
 * booked, or waiting for a reply.
 */
function bucket(
  s: ScoredLead,
  exclude: { scheduled: Set<string>; excludedStageIds?: ReadonlySet<string> }
): Bucket | null {
  const p = s.lead.properties;

  // The same check as on the call list page.
  if (!isLeadWorkable(s.lead, exclude.excludedStageIds)) return null;

  // No contact so far, so there is nothing to follow up on.
  if (s.daysSinceActivity === null) return null;

  // A meeting is booked, no extra call needed.
  const contactId = p.hs_primary_contact_id;
  if (contactId && exclude.scheduled.has(contactId)) return null;

  // They wrote last. That belongs in "Replies owed".
  if (awaitsYourReply(s.lead)) return null;

  if (s.score === 'hot') return 'hot';
  if (s.score === 'warm') return 'warm';
  if (s.score === 'cold' && s.daysSinceActivity <= COLD_MAX_DAYS) return 'cold';
  return null;
}

/**
 * Pick today's 20 leads to call: 6 hot, 8 warm and 6 cold. If one kind runs
 * short, the others fill up, warm ones first.
 *
 * Within each kind, leads from the last list that weren't done come first. The
 * rest is filled from a starting point that moves every day, so leads further
 * down get their turn as well.
 *
 * The list stays the same for the whole day and changes with the date.
 */
export async function pickDailyCallList(
  allLeads: ScoredLead[],
  scheduledContactIds: Set<string>,
  ownerId: number,
  options: { refresh?: boolean; excludedStageIds?: ReadonlySet<string> } = {}
): Promise<ScoredLead[]> {
  const today = localDateKey();
  const cacheKey = dailyKey(ownerId);

  if (!options.refresh) {
    const hit = await getCached<CacheEntry>('daily-call-list', cacheKey);
    if (hit && Array.isArray(hit.leadIds) && hit.leadIds.length > 0) {
      const lookup = new Map(allLeads.map(s => [s.lead.id, s]));
      const restored = hit.leadIds
        .map(id => lookup.get(id))
        .filter((s): s is ScoredLead => !!s);
      if (restored.length > 0) return restored;
    }
  }

  // What was left over from the last list.
  const prev = await getCached<PrevEntry>('daily-call-list-prev', prevKey(ownerId));
  let carryOverIds: string[] = [];
  if (prev && prev.dateKey !== today) {
    const prevMarkedDone = await getMarkedDone(ownerId, prev.dateKey).catch(
      () => new Set<string>()
    );
    carryOverIds = prev.leadIds.filter(id => !prevMarkedDone.has(id));
  }

  const ctx = { scheduled: scheduledContactIds, excludedStageIds: options.excludedStageIds };
  const candidates = allLeads.flatMap(s => {
    const b = bucket(s, ctx);
    return b ? [{ s, b }] : [];
  });
  if (candidates.length === 0) return [];

  // After "Shuffle", whoever was on the list today makes room for others. Once
  // everyone has been on it, it starts over.
  const seen = new Set((await getCached<SeenEntry>('daily-call-list-seen', cacheKey))?.leadIds);
  const fresh = candidates.filter(c => !seen.has(c.s.lead.id));

  // The leads arrive sorted (see sortScored): hot and warm by most recent
  // contact, cold by longest silence.
  const pools: Record<Bucket, ScoredLead[]> = { hot: [], warm: [], cold: [] };
  for (const { s, b } of fresh.length > 0 ? fresh : candidates) pools[b].push(s);

  const picked = computeMixedPick(pools, today, carryOverIds);

  await setCached('daily-call-list', cacheKey, {
    leadIds: picked.map(s => s.lead.id),
    ts: Date.now(),
  });
  await setCached('daily-call-list-prev', prevKey(ownerId), {
    leadIds: picked.map(s => s.lead.id),
    dateKey: today,
  });
  return picked;
}

/**
 * Count today's list as worked through. The next pick takes other leads.
 * Returns the IDs that were on it.
 */
export async function restartDailyCallList(ownerId: number): Promise<Set<string>> {
  const key = dailyKey(ownerId);
  const current = (await getCached<CacheEntry>('daily-call-list', key))?.leadIds ?? [];
  const seen = (await getCached<SeenEntry>('daily-call-list-seen', key))?.leadIds ?? [];
  await setCached<SeenEntry>('daily-call-list-seen', key, { leadIds: [...new Set([...seen, ...current])] });
  await deleteCached('daily-call-list', key);
  return new Set(current);
}

function pickFromBucket(
  pool: ScoredLead[],
  target: number,
  carryOverIds: Set<string>,
  dateKey: string,
  seedOffset: number,
  alreadySeen: Set<string>
): ScoredLead[] {
  if (target <= 0 || pool.length === 0) return [];
  const result: ScoredLead[] = [];
  const seen = new Set<string>(alreadySeen);

  // 1. Left over from the last list
  const poolMap = new Map(pool.map(s => [s.lead.id, s]));
  for (const id of carryOverIds) {
    if (result.length >= target) break;
    if (seen.has(id)) continue;
    const lead = poolMap.get(id);
    if (lead) {
      result.push(lead);
      seen.add(id);
    }
  }

  // 2. The others, from a starting point that moves with the date
  if (result.length < target) {
    const remainder = pool.filter(s => !seen.has(s.lead.id));
    if (remainder.length > 0) {
      const epochDay = Math.floor(new Date(dateKey + 'T00:00:00Z').getTime() / 86_400_000);
      const start =
        (((epochDay + seedOffset) % remainder.length) + remainder.length) % remainder.length;
      let i = 0;
      while (result.length < target && i < remainder.length) {
        const candidate = remainder[(start + i) % remainder.length];
        if (!seen.has(candidate.lead.id)) {
          result.push(candidate);
          seen.add(candidate.lead.id);
        }
        i++;
      }
    }
  }

  return result;
}

function computeMixedPick(
  pools: Record<Bucket, ScoredLead[]>,
  dateKey: string,
  carryOverIdsArr: string[]
): ScoredLead[] {
  const carryOver = new Set(carryOverIdsArr);
  const seen = new Set<string>();
  const result: ScoredLead[] = [];

  const hotPicks = pickFromBucket(pools.hot, TARGETS.hot, carryOver, dateKey, 0, seen);
  hotPicks.forEach(s => seen.add(s.lead.id));
  const warmPicks = pickFromBucket(pools.warm, TARGETS.warm, carryOver, dateKey, 7, seen);
  warmPicks.forEach(s => seen.add(s.lead.id));
  const coldPicks = pickFromBucket(pools.cold, TARGETS.cold, carryOver, dateKey, 13, seen);
  coldPicks.forEach(s => seen.add(s.lead.id));

  result.push(...hotPicks, ...warmPicks, ...coldPicks);

  // Fill up from what remains.
  const remainingByBucket: Record<Bucket, ScoredLead[]> = {
    hot: pools.hot.filter(s => !seen.has(s.lead.id)),
    warm: pools.warm.filter(s => !seen.has(s.lead.id)),
    cold: pools.cold.filter(s => !seen.has(s.lead.id)),
  };
  const backfillOrder: Bucket[] = ['warm', 'hot', 'cold'];

  while (result.length < TARGET) {
    let picked = false;
    for (const b of backfillOrder) {
      if (remainingByBucket[b].length === 0) continue;
      const next = remainingByBucket[b].shift();
      if (next && !seen.has(next.lead.id)) {
        result.push(next);
        seen.add(next.lead.id);
        picked = true;
        if (result.length >= TARGET) break;
      }
    }
    if (!picked) break; // nobody left
  }

  return result;
}
