/**
 * The permissions Rey needs from HubSpot, and what each one is for. The setup
 * page and the README list exactly these. No server-only imports.
 */

export interface HubSpotScope {
  scope: string;
  why: string;
}

export const HUBSPOT_SCOPES: HubSpotScope[] = [
  { scope: 'crm.objects.owners.read', why: 'to know which HubSpot user you are' },
  { scope: 'crm.objects.leads.read', why: 'your leads and their stages' },
  { scope: 'crm.objects.leads.write', why: 'moving a lead to another stage' },
  { scope: 'crm.objects.contacts.read', why: 'contacts, calls, meetings, notes and tasks' },
  { scope: 'crm.objects.contacts.write', why: 'saving notes and tasks' },
  { scope: 'crm.objects.companies.read', why: 'companies' },
  { scope: 'crm.objects.deals.read', why: 'deals and their stages' },
  { scope: 'sales-email-read', why: 'the text of your emails with a contact' },
];
