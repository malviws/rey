import { localDateKey } from './dates';

/** "5m ago", "yesterday", "3mo ago". What is still ahead, such as a planned meeting, gets its date. */
export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return '-';
  if (ms <= -60_000) return readableDay(localDateKey(new Date(iso)));
  if (ms < 60_000) return 'just now';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.max(1, Math.floor(days / 365))}y ago`;
}

/** "2026-03-04" becomes "4 Mar 2026". Anything else stays as it is. */
export function readableDay(value: string): string {
  const day = /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0];
  const date = day ? new Date(`${day}T12:00:00`) : null;
  if (!date || Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** An amount from HubSpot with its currency, without cents. */
export function formatMoney(amount: string | null | undefined, currency: string | null | undefined): string {
  const value = Number(amount);
  if (!amount || !Number.isFinite(value)) return '-';
  try {
    return value.toLocaleString('en-GB', { style: 'currency', currency: currency || undefined, maximumFractionDigits: 0 });
  } catch {
    // No currency, or one the browser doesn't know.
    return [currency, value.toLocaleString('en-GB', { maximumFractionDigits: 0 })].filter(Boolean).join(' ');
  }
}

/** "IN_PROGRESS" becomes "In Progress". */
export function formatStageCategory(category?: string | null): string {
  if (!category) return '-';
  return category
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

/** Stage names by stage ID, across all pipelines. */
export function stageLabels(
  pipelines: Array<{ stages: Array<{ id: string; label: string }> }>
): Record<string, string> {
  return Object.fromEntries(pipelines.flatMap(p => p.stages.map(s => [s.id, s.label])));
}

/** The stage as it is called in HubSpot, or its general category if the name is unknown. */
export function leadStageName(
  props: Record<string, string | null | undefined>,
  labels: Record<string, string>
): string {
  return labels[props.hs_pipeline_stage ?? ''] ?? formatStageCategory(props.hs_pipeline_stage_category_v2);
}

/** Best display name for a lead row. Prefers contact firstname+lastname; strips date suffix from hs_lead_name. */
export function leadDisplayName(props: Record<string, string | null | undefined>): string {
  const first = props.hs_associated_contact_firstname?.trim();
  const last = props.hs_associated_contact_lastname?.trim();
  if (first || last) return [first, last].filter(Boolean).join(' ');
  const fallback = props.hs_lead_name?.replace(/\s+\d{4}-\d{2}$/, '').trim();
  return fallback || '(unnamed lead)';
}

/**
 * Maps HubSpot's hs_last_engagement_type enum to a short human label.
 * Unknown values fall back to a lower-cased / underscore-stripped variant.
 */
const ENGAGEMENT_LABELS: Record<string, string> = {
  EMAIL_OPEN: 'Opened',
  EMAIL_CLICK: 'Clicked',
  INCOMING_EMAIL: 'Replied',
  OUTGOING_EMAIL: 'Sent',
  EMAIL: 'Sent',
  EMAIL_REPLY: 'Replied',
  EMAIL_FORWARD: 'Forwarded',
  CALL: 'Called',
  CALL_LOGGED: 'Called',
  INCOMING_CALL: 'Called in',
  OUTGOING_CALL: 'Called',
  MEETING: 'Met',
  MEETING_BOOKED: 'Booked',
  NOTE: 'Note',
  TASK: 'Task',
  SMS: 'SMS',
  LINKEDIN_MESSAGE: 'LinkedIn',
  WHATSAPP: 'WhatsApp',
  FORM_SUBMISSION: 'Form',
};

export function formatEngagementType(type: string | null | undefined): string {
  if (!type) return '-';
  if (ENGAGEMENT_LABELS[type]) return ENGAGEMENT_LABELS[type];
  return type
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}
