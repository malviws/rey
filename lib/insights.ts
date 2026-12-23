import type { HubSpotLead, HubSpotPipeline } from './hubspot';
import type { ScoredLead } from './score';
import { lastBusinessDayCutoff } from './businessDays';

const DAY_MS = 86_400_000;

function lastEngagementMs(p: HubSpotLead['properties']): number | null {
  const iso = p.hs_last_engagement_timestamp;
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : null;
}

function isDisqualified(p: HubSpotLead['properties']): boolean {
  return p.hs_lead_is_disqualified === '1' || p.hs_lead_is_disqualified === 'true';
}

/** The lead was closed in HubSpot: won, lost or disqualified. */
function isClosed(p: HubSpotLead['properties']): boolean {
  return p.hs_lead_is_open === '0' || p.hs_lead_is_open === 'false';
}

/**
 * Stage names that mean a lead is not someone to call out of the blue: already
 * qualified, said no, or closed. Only used where HubSpot doesn't tell the state
 * of a stage itself, see computeExcludedLeadStageIds.
 */
const EXCLUDED_STAGE_LABEL_RE =
  /\b(dis|un)?qualified\b|\bnot\s+(a\s+fit|interested)\b|\bno\s+interest\b|\bwon\b|\blost\b|\bcustomer\b/i;

/**
 * Lifecycle stages of people and companies who are past a first conversation:
 * customers, open opportunities and the like. Used where new conversations are
 * the goal. A list that should include customers must not filter by it.
 */
export const SKIP_LIFECYCLE: ReadonlySet<string> = new Set([
  'customer',
  'evangelist',
  'opportunity',
  'other',
]);

/**
 * The lead pipeline stages whose leads don't belong on a call list. HubSpot
 * marks each stage with a state (new, in progress, qualified, unqualified);
 * where that is missing, the name of the stage decides.
 */
export function computeExcludedLeadStageIds(pipelines: HubSpotPipeline[]): Set<string> {
  const ids = new Set<string>();
  for (const pipeline of pipelines) {
    for (const stage of pipeline.stages) {
      const state = String(stage.metadata?.leadState ?? '').toUpperCase();
      const excluded = state
        ? state === 'QUALIFIED' || state === 'UNQUALIFIED'
        : EXCLUDED_STAGE_LABEL_RE.test(stage.label);
      if (excluded) ids.add(stage.id);
    }
  }
  return ids;
}

/**
 * Could this lead be called or written to at all, regardless of when the last
 * contact was? The home page and the call list share this check, so both show
 * the same people. Left out: disqualified and closed leads, qualified and
 * unqualified ones, and every stage in `excludedStageIds`.
 */
export function isLeadWorkable(
  lead: HubSpotLead,
  excludedStageIds?: ReadonlySet<string>
): boolean {
  const p = lead.properties;
  if (isDisqualified(p)) return false;
  if (isClosed(p)) return false;

  const cat = p.hs_pipeline_stage_category_v2;
  if (cat === 'QUALIFIED' || cat === 'UNQUALIFIED') return false;

  const stageId = p.hs_pipeline_stage;
  if (stageId && excludedStageIds?.has(stageId)) return false;

  return true;
}

/** Engagement types that mean the lead acted last. They wait for a reply, not for a call. */
const LEAD_RESPONDED_TYPES = new Set(['INCOMING_EMAIL', 'EMAIL_REPLY', 'INCOMING_CALL', 'FORM_SUBMISSION']);

/** The lead wrote within the last 14 days and nobody has answered yet. */
export function awaitsYourReply(lead: HubSpotLead, nowMs: number = Date.now()): boolean {
  const p = lead.properties;
  if (p.hs_last_engagement_type !== 'INCOMING_EMAIL') return false;
  const t = lastEngagementMs(p);
  if (t === null) return false;
  const days = (nowMs - t) / DAY_MS;
  return days >= 0 && days <= 14;
}

/**
 * A lead belongs on the call list if
 * - it can be worked at all (see isLeadWorkable),
 * - the last move wasn't theirs,
 * - that move was more than one business day ago, so they had time to react,
 * - and it was within the last 90 days.
 *
 * Opens and clicks count as our move: we wrote, they noticed. Those are the
 * leads most worth a call.
 */
export function inCallList(
  lead: HubSpotLead,
  now: Date = new Date(),
  excludedStageIds?: ReadonlySet<string>
): boolean {
  const p = lead.properties;

  if (!isLeadWorkable(lead, excludedStageIds)) return false;

  const lastType = p.hs_last_engagement_type;
  if (lastType && LEAD_RESPONDED_TYPES.has(lastType)) return false;

  const t = lastEngagementMs(p);
  if (t === null) return false;

  if (t > lastBusinessDayCutoff(now).getTime()) return false;

  const days = (now.getTime() - t) / DAY_MS;
  if (days > 90) return false;

  return true;
}

/** Last contact 21 to 45 days ago: slipping, but not lost yet. */
export function goingCold(lead: HubSpotLead, nowMs: number = Date.now()): boolean {
  const p = lead.properties;
  if (isDisqualified(p)) return false;
  const t = lastEngagementMs(p);
  if (t === null) return false;
  const days = (nowMs - t) / DAY_MS;
  return days >= 21 && days <= 45;
}

/** Contact within the last 3 days. */
export function recentlyEngaged(lead: HubSpotLead, nowMs: number = Date.now()): boolean {
  const t = lastEngagementMs(lead.properties);
  if (t === null) return false;
  const days = (nowMs - t) / DAY_MS;
  return days >= 0 && days <= 3;
}

/** In the same pipeline stage for 21 days or more. */
export function stuckInStage(
  lead: HubSpotLead,
  nowMs: number = Date.now()
): { stuck: boolean; daysInStage: number | null } {
  const p = lead.properties;
  if (isDisqualified(p)) return { stuck: false, daysInStage: null };
  const iso = p.hs_v2_date_entered_current_stage;
  if (!iso) return { stuck: false, daysInStage: null };
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return { stuck: false, daysInStage: null };
  const days = Math.floor((nowMs - t) / DAY_MS);
  return { stuck: days >= 21, daysInStage: days };
}

export interface CategorisedLeads {
  awaitsReply: ScoredLead[];
  callList: ScoredLead[];
  goingCold: ScoredLead[];
  recentlyEngaged: ScoredLead[];
  stuckInStage: ScoredLead[];
}

/**
 * Order of the call list, smallest first: clicks, then opens, then emails
 * without a reaction, and within each the most recent.
 */
function callListRank(lead: HubSpotLead, nowMs: number): number {
  const p = lead.properties;
  const t = lastEngagementMs(p);
  if (t === null) return 9999;
  const days = (nowMs - t) / DAY_MS;
  const type = p.hs_last_engagement_type;
  const typeBoost = type === 'EMAIL_CLICK' ? -10 : type === 'EMAIL_OPEN' ? -5 : 0;
  return days + typeBoost;
}

/** Call candidates with the strongest signal first. */
export function warmestFirst(leads: ScoredLead[], nowMs: number = Date.now()): ScoredLead[] {
  return [...leads].sort((a, b) => callListRank(a.lead, nowMs) - callListRank(b.lead, nowMs));
}

/**
 * Sort scored leads into the action queues.
 *
 * Leads in `scheduledContactIds` have a meeting coming up. Their next step is
 * set, so they are left out of the call list, "going cold" and "stuck", and so
 * are closed and qualified leads. All of them stay in "replies owed", because a
 * question still needs an answer.
 */
export function categoriseAll(
  scored: ScoredLead[],
  options: {
    now?: Date;
    scheduledContactIds?: ReadonlySet<string>;
    excludedStageIds?: ReadonlySet<string>;
  } = {}
): CategorisedLeads {
  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const scheduled = options.scheduledContactIds ?? new Set<string>();
  const excludedStageIds = options.excludedStageIds;

  const isScheduled = (lead: ScoredLead['lead']): boolean => {
    const cid = lead.properties.hs_primary_contact_id;
    return cid != null && scheduled.has(cid);
  };
  /** Still in play, with no meeting booked. */
  const needsAction = (lead: ScoredLead['lead']): boolean =>
    isLeadWorkable(lead, excludedStageIds) && !isScheduled(lead);

  const awaitsReply = scored
    .filter(s => awaitsYourReply(s.lead, nowMs))
    .sort((a, b) => {
      // whoever has waited longest comes first
      const ta = new Date(a.lead.properties.hs_last_engagement_timestamp || 0).getTime();
      const tb = new Date(b.lead.properties.hs_last_engagement_timestamp || 0).getTime();
      return ta - tb;
    });

  const callList = warmestFirst(
    scored.filter(s => inCallList(s.lead, now, excludedStageIds) && needsAction(s.lead)),
    nowMs
  ).slice(0, 20);

  const goingColdSorted = scored
    .filter(s => goingCold(s.lead, nowMs) && needsAction(s.lead))
    .sort((a, b) => (b.daysSinceActivity ?? 0) - (a.daysSinceActivity ?? 0));

  const stuckSorted = scored
    .filter(s => {
      if (s.score === 'cold') return false;
      if (!needsAction(s.lead)) return false;
      return stuckInStage(s.lead, nowMs).stuck;
    })
    .sort((a, b) => {
      const da = stuckInStage(a.lead, nowMs).daysInStage ?? 0;
      const db = stuckInStage(b.lead, nowMs).daysInStage ?? 0;
      return db - da;
    });

  return {
    awaitsReply,
    callList,
    goingCold: goingColdSorted,
    recentlyEngaged: scored.filter(s => recentlyEngaged(s.lead, nowMs)),
    stuckInStage: stuckSorted,
  };
}
