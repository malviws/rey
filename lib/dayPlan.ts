import { logError } from './config';
import { pickDailyCallList } from './dailyCallList';
import { friendlyError } from './errors';
import { stageLabels } from './format';
import { getHubSpotClient, type HubSpotPipeline } from './hubspot';
import { categoriseAll, computeExcludedLeadStageIds, type CategorisedLeads } from './insights';
import { scoreLead, sortScored, type ScoredLead } from './score';

/**
 * Everything the day is planned from: scored leads, the meetings ahead and the
 * action queues. The home page, the playbook, the day wrap and Ask Rey share it,
 * so they all talk about the same people.
 */

const DAY_MS = 86_400_000;

/** Someone with a meeting in the next 60 days needs no extra call. */
const SCHEDULED_WINDOW_MS = 60 * DAY_MS;

export interface UpcomingMeeting {
  id: string;
  title: string;
  startTime: string;
  endTime: string | null;
}

export interface DayPlan {
  scored: ScoredLead[];
  categorised: CategorisedLeads;
  /** The next seven days. */
  meetings: UpcomingMeeting[];
  /** Why the meetings are missing, if HubSpot didn't return them. */
  meetingsProblem: string | null;
  stages: Record<string, string>;
}

export async function loadScoredLeads(
  ownerId: number
): Promise<{ scored: ScoredLead[]; pipelines: HubSpotPipeline[] }> {
  const hs = getHubSpotClient();
  const [leads, pipelines] = await Promise.all([
    hs.searchAllLeadsByOwner(ownerId),
    hs.getLeadPipelines().catch((e: unknown) => {
      logError('lead pipelines', e);
      return [];
    }),
  ]);
  return { scored: sortScored(leads.map(scoreLead)), pipelines };
}

export async function loadDayPlan(ownerId: number): Promise<DayPlan> {
  const hs = getHubSpotClient();
  const now = Date.now();
  let meetingsProblem: string | null = null;

  const [{ scored, pipelines }, [meetings, scheduledContactIds]] = await Promise.all([
    loadScoredLeads(ownerId),
    Promise.all([
      hs.searchMeetingsInWindow(ownerId, now, now + 7 * DAY_MS),
      hs.getUpcomingMeetingContactIds(ownerId, now, now + SCHEDULED_WINDOW_MS),
    ]).catch((e: unknown) => {
      logError('meetings', e);
      meetingsProblem = friendlyError(e).message;
      return [[], new Set<string>()] as const;
    }),
  ]);

  const excludedStageIds = computeExcludedLeadStageIds(pipelines);
  const callList = await pickDailyCallList(scored, new Set(scheduledContactIds), ownerId, { excludedStageIds });
  return {
    scored,
    categorised: { ...categoriseAll(scored, { scheduledContactIds, excludedStageIds }), callList },
    meetings: meetings.map(m => ({
      id: m.id,
      title: m.properties.hs_meeting_title || '(untitled meeting)',
      startTime: m.properties.hs_meeting_start_time || m.createdAt,
      endTime: m.properties.hs_meeting_end_time || null,
    })),
    meetingsProblem,
    stages: stageLabels(pipelines),
  };
}
