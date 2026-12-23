import type { HubSpotLead } from './hubspot';

export type Score = 'hot' | 'warm' | 'cold';

export interface ScoredLead {
  lead: HubSpotLead;
  score: Score;
  daysSinceActivity: number | null;
  reason: string;
  lastActivityIso: string | null;
}

const DAY_MS = 86_400_000;

export function scoreLead(lead: HubSpotLead): ScoredLead {
  const p = lead.properties;

  if (p.hs_lead_is_disqualified === '1' || p.hs_lead_is_disqualified === 'true') {
    return { lead, score: 'cold', daysSinceActivity: null, reason: 'Disqualified', lastActivityIso: null };
  }

  // This field only moves with real contact: emails, calls, meetings, opens and
  // clicks. Creating a task doesn't count.
  const lastActivityIso = p.hs_last_engagement_timestamp || null;
  if (!lastActivityIso) {
    return { lead, score: 'cold', daysSinceActivity: null, reason: 'Never engaged', lastActivityIso: null };
  }

  const ts = new Date(lastActivityIso).getTime();
  if (!Number.isFinite(ts)) {
    return { lead, score: 'cold', daysSinceActivity: null, reason: 'Bad timestamp', lastActivityIso };
  }

  const days = Math.max(0, Math.floor((Date.now() - ts) / DAY_MS));

  if (days <= 7) {
    return { lead, score: 'hot', daysSinceActivity: days, reason: days === 0 ? 'Engaged today' : `Engaged ${days}d ago`, lastActivityIso };
  }
  if (days <= 30) {
    return { lead, score: 'warm', daysSinceActivity: days, reason: `Engaged ${days}d ago`, lastActivityIso };
  }
  return { lead, score: 'cold', daysSinceActivity: days, reason: `Silent ${days}d`, lastActivityIso };
}

export function sortScored(scored: ScoredLead[]): ScoredLead[] {
  const tier: Record<Score, number> = { hot: 0, warm: 1, cold: 2 };
  return [...scored].sort((a, b) => {
    if (tier[a.score] !== tier[b.score]) return tier[a.score] - tier[b.score];
    // hot/warm: freshest first; cold: most-silent first (those need re-engagement)
    if (a.score === 'cold') {
      return (b.daysSinceActivity ?? -1) - (a.daysSinceActivity ?? -1);
    }
    return (a.daysSinceActivity ?? 9999) - (b.daysSinceActivity ?? 9999);
  });
}
