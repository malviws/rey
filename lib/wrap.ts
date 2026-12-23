import { askClaudeJson, type Usage } from './claude';
import { getConfig } from './config';
import { todayForPrompt } from './dates';
import { leadDisplayName, leadStageName } from './format';
import type { DailyActivity } from './goals';
import { getHubSpotClient } from './hubspot';
import { isObject, isStringArray } from './json';
import { sellerIntro, type SellerProfile } from './profile';

export interface Wrap {
  summary: string;
  highlights: string[];
  tomorrows_focus: string;
}

export interface StageMovement {
  leadId: string;
  leadName: string;
  company: string;
  newStage: string;
}

function systemPrompt(p: SellerProfile): string {
  return `You write the end-of-day wrap for ${sellerIntro(p)}.

You receive today's numbers (calls, emails, meetings), the leads that changed pipeline stage today, and what is still waiting for tomorrow.

Output JSON exactly:
{
  "summary": string,
  "highlights": [string],
  "tomorrows_focus": string
}

Rules:
- summary: 2-4 sentences, peer to peer, like a chief of staff at five o'clock. Direct. Say what got done. Use lead names where they help.
- highlights: 2-4 short bullets, at most 12 words each, with the day's wins or notable events ("Moved <Name> to Qualified", "Cleared 4 replies"). Empty array on a quiet day.
- tomorrows_focus: 1-2 sentences with the single most important thing for tomorrow morning. Refer to a specific lead or queue.
- If today was light, say so. Make nothing up. No motivational filler.
- No em-dashes (—). Write in English.

Output ONLY valid JSON. No markdown fences.`;
}

export async function fetchStageMovementsToday(
  ownerId: number,
  stages: Record<string, string>
): Promise<StageMovement[]> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const res = await getHubSpotClient().request<{
    results: Array<{ id: string; properties: Record<string, string | null | undefined> }>;
  }>('/crm/v3/objects/leads/search', {
    method: 'POST',
    body: JSON.stringify({
      filterGroups: [
        {
          filters: [
            { propertyName: 'hubspot_owner_id', operator: 'EQ', value: String(ownerId) },
            {
              propertyName: 'hs_v2_date_entered_current_stage',
              operator: 'GTE',
              value: String(startOfDay.getTime()),
            },
          ],
        },
      ],
      properties: [
        'hs_lead_name',
        'hs_associated_contact_firstname',
        'hs_associated_contact_lastname',
        'hs_associated_company_name',
        'hs_pipeline_stage',
        'hs_pipeline_stage_category_v2',
      ],
      sorts: [{ propertyName: 'hs_v2_date_entered_current_stage', direction: 'DESCENDING' }],
      limit: 50,
    }),
  });

  return res.results.map(r => ({
    leadId: r.id,
    leadName: leadDisplayName(r.properties),
    company: r.properties.hs_associated_company_name || '',
    newStage: leadStageName(r.properties, stages),
  }));
}

function validateWrap(x: unknown): x is Wrap {
  return (
    isObject(x) &&
    typeof x.summary === 'string' &&
    isStringArray(x.highlights) &&
    typeof x.tomorrows_focus === 'string'
  );
}

export async function generateWrap(args: {
  activity: DailyActivity;
  movements: StageMovement[];
  pendingReplies: number;
  callListSize: number;
  goingColdSize: number;
}): Promise<{ wrap: Wrap; usage: Usage }> {
  const { activity, movements } = args;
  const { data, usage } = await askClaudeJson(
    {
      feature: 'wrap',
      system: systemPrompt(getConfig().profile),
      user: [
        `TODAY: ${todayForPrompt()}`,
        `NUMBERS: ${activity.calls} calls, ${activity.emails} emails sent, ${activity.meetings} meetings`,
        '',
        movements.length > 0
          ? `STAGE CHANGES (${movements.length}):\n${movements
              .map(m => `- ${m.leadName}, ${m.company || 'unknown company'}: now ${m.newStage}`)
              .join('\n')}`
          : 'STAGE CHANGES: none today.',
        '',
        `LEFT FOR TOMORROW: ${args.pendingReplies} replies owed, ${args.callListSize} on the call list, ${args.goingColdSize} going cold.`,
      ].join('\n'),
      effort: 'low',
    },
    validateWrap
  );
  return { wrap: data, usage };
}
