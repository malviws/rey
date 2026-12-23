import type { HubSpotAccount, HubSpotOwnerRef, PublicSettings } from './config';
import type { AccessCheck } from './hubspotAccess';

/** Answers of the setup routes. Types only, shared with the setup page. */

export interface SetupAnswer {
  settings: PublicSettings;
}

export interface HubSpotCheckAnswer {
  account: HubSpotAccount;
  owners: HubSpotOwnerRef[];
  checks: AccessCheck[];
  /** The owner saved so far, if this is the same HubSpot account. */
  currentOwnerId: string | null;
}

export interface ClaudeKeyAnswer extends SetupAnswer {
  /** IDs of the models on offer that this key can use. */
  available: string[];
}

export interface OptionalAnswer extends SetupAnswer {
  /** Whose Fireflies account the new key belongs to. */
  firefliesUser?: { name: string; email: string };
}
