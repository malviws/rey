import { memoryMap } from './cache';
import { getHubSpotClient, type EngagementRecord, type EngagementType, type HubSpotContact } from './hubspot';
import { findTranscriptsForContactEmail, type FirefliesTranscript } from './fireflies';

export interface PrepContext {
  meeting: EngagementRecord;
  contact: HubSpotContact;
  engagements: Record<EngagementType, EngagementRecord[]>;
  contactTranscripts: FirefliesTranscript[];
}

interface Entry {
  ctx: PrepContext;
  ts: number;
}

const TTL_MS = 5 * 60 * 1000;

/**
 * The HubSpot and Fireflies material behind all sections of the meeting
 * preparation. Kept for five minutes, so opening several sections in a row
 * reads it only once.
 */
export async function getPrepContext(meetingId: string): Promise<PrepContext> {
  const cache = memoryMap<Entry>('prep-context');
  const hit = cache.get(meetingId);
  if (hit && Date.now() - hit.ts < TTL_MS) return hit.ctx;

  const hs = getHubSpotClient();
  const meeting = await hs.getMeeting(meetingId);

  const contactAssoc = meeting.associations?.contacts?.results ?? [];
  const primaryContactId = contactAssoc[0]?.id;
  if (!primaryContactId) {
    throw new Error('This meeting has no contact in HubSpot. Add one to the meeting there, then try again.');
  }

  const { contact, engagements } = await hs.getContactEngagementsFull(primaryContactId);
  const contactTranscripts = await findTranscriptsForContactEmail(contact.properties.email || '');

  const ctx: PrepContext = { meeting, contact, engagements, contactTranscripts };
  cache.set(meetingId, { ctx, ts: Date.now() });
  return ctx;
}
