import { NextResponse } from 'next/server';
import { badRequest, readJson, setupRoute } from '@/lib/api';
import { publicSettings, storedHubSpotToken } from '@/lib/config';
import { HubSpotClient, HubSpotError } from '@/lib/hubspot';
import { checkAccess } from '@/lib/hubspotAccess';
import { setPendingHubSpot } from '@/lib/pendingHubSpot';
import type { HubSpotCheckAnswer } from '@/lib/setupTypes';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Checks a HubSpot key and returns the account, the users to choose from and
 * what the key may read. Nothing is saved until a user is chosen. Without a
 * key in the request, the saved one is checked again.
 */
export const POST = setupRoute('setup hubspot', async req => {
  const { token: input } = await readJson(req);
  const typed = typeof input === 'string' ? input.trim() : '';
  if (typed && /\s/.test(typed)) return badRequest('This key contains a space. Copy it again in one piece.');
  const token = typed || storedHubSpotToken();
  if (!token) return badRequest('Paste your HubSpot key first.');

  const hs = new HubSpotClient(token);
  try {
    const account = await hs.getAccount();
    const [owners, checks] = await Promise.all([
      hs.listOwners().catch((e: unknown) => {
        if (e instanceof HubSpotError && e.status === 403) return null;
        throw e;
      }),
      checkAccess(hs),
    ]);
    if (!owners) {
      return badRequest(
        'The key works, but Rey needs to know which HubSpot user you are. Add the permission crm.objects.owners.read to the key in HubSpot, then try again.'
      );
    }
    if (owners.length === 0) {
      return badRequest('HubSpot returned no users for this account, so you cannot be chosen. Check the list of users in the settings of HubSpot.');
    }
    setPendingHubSpot({ token, account, owners });
    const saved = publicSettings().hubspot;
    const answer: HubSpotCheckAnswer = {
      account,
      owners,
      checks,
      currentOwnerId: saved?.account.portalId === account.portalId ? saved.owner.id : null,
    };
    return NextResponse.json(answer);
  } catch (e) {
    if (e instanceof HubSpotError && e.status === 401) {
      return badRequest('HubSpot does not accept this key. Check that you copied all of it, and that it has not been deleted.');
    }
    throw e;
  }
});
