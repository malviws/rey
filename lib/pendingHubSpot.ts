import type { HubSpotAccount, HubSpotOwnerRef } from './config';

/**
 * A key that was checked but not saved yet, because the user still has to say
 * who they are. It stays in memory for half an hour and is never sent back to
 * the browser.
 */

interface Pending {
  token: string;
  account: HubSpotAccount;
  owners: HubSpotOwnerRef[];
  at: number;
}

const holder = globalThis as unknown as { __reyPendingHubSpot?: Pending };
const KEEP_MS = 30 * 60_000;

export function setPendingHubSpot(p: Omit<Pending, 'at'>): void {
  holder.__reyPendingHubSpot = { ...p, at: Date.now() };
}

export function forgetPendingHubSpot(): void {
  holder.__reyPendingHubSpot = undefined;
}

export function takePendingHubSpot(ownerId: string): { token: string; account: HubSpotAccount; owner: HubSpotOwnerRef } | null {
  const p = holder.__reyPendingHubSpot;
  if (!p || Date.now() - p.at > KEEP_MS) return null;
  const owner = p.owners.find(o => o.id === ownerId);
  if (!owner) return null;
  forgetPendingHubSpot();
  return { token: p.token, account: p.account, owner };
}
