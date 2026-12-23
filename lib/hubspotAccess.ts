import { HubSpotError, type HubSpotClient } from './hubspot';

/**
 * Tries the kinds of records Rey reads with a new key, one small request each,
 * so that a missing permission shows up during setup and not on some page later.
 * Writing can't be tried without changing something, so it isn't.
 */

export interface AccessCheck {
  label: string;
  ok: boolean;
  /** Any one of these would help. Empty if HubSpot gave another reason. */
  missingScopes: string[];
  problem?: string;
}

const search = (properties: string[] = []) => ({
  method: 'POST',
  body: JSON.stringify({ limit: 1, properties }),
});

const TESTS: Array<{ label: string; scope: string; requests: Array<[path: string, init?: RequestInit]> }> = [
  {
    label: 'Leads',
    scope: 'crm.objects.leads.read',
    requests: [['/crm/v3/objects/leads/search', search()], ['/crm/v3/pipelines/leads']],
  },
  { label: 'Contacts', scope: 'crm.objects.contacts.read', requests: [['/crm/v3/objects/contacts/search', search()]] },
  { label: 'Companies', scope: 'crm.objects.companies.read', requests: [['/crm/v3/objects/companies/search', search()]] },
  {
    label: 'Deals',
    scope: 'crm.objects.deals.read',
    requests: [['/crm/v3/objects/deals/search', search()], ['/crm/v3/pipelines/deals']],
  },
  {
    label: 'Emails',
    scope: 'sales-email-read',
    requests: [['/crm/v3/objects/emails/search', search(['hs_email_text', 'hs_email_html'])]],
  },
  { label: 'Calls', scope: 'crm.objects.contacts.read', requests: [['/crm/v3/objects/calls/search', search()]] },
  { label: 'Meetings', scope: 'crm.objects.contacts.read', requests: [['/crm/v3/objects/meetings/search', search()]] },
  { label: 'Notes', scope: 'crm.objects.contacts.read', requests: [['/crm/v3/objects/notes/search', search()]] },
  { label: 'Tasks', scope: 'crm.objects.contacts.read', requests: [['/crm/v3/objects/tasks/search', search()]] },
];

export async function checkAccess(hs: HubSpotClient): Promise<AccessCheck[]> {
  return Promise.all(
    TESTS.map(async ({ label, scope, requests }): Promise<AccessCheck> => {
      try {
        for (const [path, init] of requests) await hs.request(path, init);
        return { label, ok: true, missingScopes: [] };
      } catch (e) {
        if (e instanceof HubSpotError && e.status === 403) {
          return { label, ok: false, missingScopes: e.missingScopes.length > 0 ? e.missingScopes : [scope] };
        }
        if (e instanceof HubSpotError) {
          return { label, ok: false, missingScopes: [], problem: `HubSpot answered with an error (${e.status}).` };
        }
        throw e;
      }
    })
  );
}
