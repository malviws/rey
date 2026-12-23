import type { DailyGoals } from './profile';
import { getHubSpotClient } from './hubspot';

const DAY_MS = 86_400_000;

export interface DailyActivity {
  calls: number;
  emails: number;
  meetings: number;
}

export interface ActivityResponse {
  today: DailyActivity;
  week: DailyActivity;
}

/** Weekly goal: five working days at the daily goal. */
export function weeklyGoals(daily: DailyGoals): DailyGoals {
  return { calls: daily.calls * 5, emails: daily.emails * 5, meetings: daily.meetings * 5 };
}

/** Monday 00:00 of the current ISO week (local time). */
function startOfThisWeek(): number {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const offsetToMonday = day === 0 ? -6 : 1 - day; // Sun -6, Mon 0, Tue -1, ...
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetToMonday, 0, 0, 0);
  return monday.getTime();
}

async function searchTotals(
  ownerId: number,
  rangeStart: number,
  rangeEnd: number
): Promise<DailyActivity> {
  const hs = getHubSpotClient();
  const ownerFilter = {
    propertyName: 'hubspot_owner_id',
    operator: 'EQ',
    value: String(ownerId),
  };
  const tsFilter = {
    propertyName: 'hs_timestamp',
    operator: 'BETWEEN',
    value: String(rangeStart),
    highValue: String(rangeEnd),
  };
  const meetingStartFilter = {
    propertyName: 'hs_meeting_start_time',
    operator: 'BETWEEN',
    value: String(rangeStart),
    highValue: String(rangeEnd),
  };

  const search = (objectType: string, filters: object[]) =>
    hs.request<{ total: number }>(`/crm/v3/objects/${objectType}/search`, {
      method: 'POST',
      body: JSON.stringify({
        filterGroups: [{ filters }],
        limit: 1,
        properties: ['hs_object_id'],
      }),
    });

  const [calls, emails, meetings] = await Promise.all([
    search('calls', [ownerFilter, tsFilter]),
    search('emails', [
      ownerFilter,
      tsFilter,
      // Outgoing only: HubSpot uses 'EMAIL' for sent and 'INCOMING_EMAIL' for received.
      { propertyName: 'hs_email_direction', operator: 'EQ', value: 'EMAIL' },
    ]),
    search('meetings', [ownerFilter, meetingStartFilter]),
  ]);

  return {
    calls: calls.total ?? 0,
    emails: emails.total ?? 0,
    meetings: meetings.total ?? 0,
  };
}

export async function fetchTodayActivity(ownerId: number): Promise<DailyActivity> {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).getTime();
  return searchTotals(ownerId, startOfDay, startOfDay + DAY_MS);
}

export async function fetchWeekActivity(ownerId: number): Promise<DailyActivity> {
  const start = startOfThisWeek();
  return searchTotals(ownerId, start, start + 7 * DAY_MS);
}

export async function fetchActivity(ownerId: number): Promise<ActivityResponse> {
  const [today, week] = await Promise.all([
    fetchTodayActivity(ownerId),
    fetchWeekActivity(ownerId),
  ]);
  return { today, week };
}
