/** Links into the user's HubSpot account. No server-only imports. */

export interface PortalRef {
  /** App host of this account, for example app.hubspot.com or a regional host. */
  uiDomain: string;
  portalId: string;
}

export type RecordKind = 'contact' | 'company' | 'deal' | 'lead';

/** HubSpot's object type IDs, as used in record URLs. */
const TYPE_IDS: Record<RecordKind, string> = {
  contact: '0-1',
  company: '0-2',
  deal: '0-3',
  lead: '0-136',
};

/**
 * URL of a record. With sample data there is no HubSpot account behind the
 * record, so the link leads to the setup page instead.
 */
export function recordUrl(portal: PortalRef | null, kind: RecordKind, id: string): string {
  if (!portal) return '/setup';
  return `https://${portal.uiDomain}/contacts/${portal.portalId}/record/${TYPE_IDS[kind]}/${encodeURIComponent(id)}`;
}
