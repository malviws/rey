import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { getCached, setCached } from '@/lib/cache';
import type { Usage } from '@/lib/claude';
import { localDateKey } from '@/lib/dates';
import { buildHubspotIndex, matchAgainstHubspot, type DedupeMatch } from '@/lib/dedupe';
import { generateProspectCandidates, type Candidate } from '@/lib/prospects';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export interface AnnotatedCandidate extends Candidate {
  dedupe: DedupeMatch;
}

export interface ProspectsPayload {
  candidates: AnnotatedCandidate[];
  newCount: number;
  duplicateCount: number;
  meta: { generatedAt: string; checkedCompanies: number; usage: Usage };
}

const cacheKey = (ownerId: number) => `${ownerId}-${localDateKey()}`;

/** Today's result, or 204 if nothing has been researched yet. */
export const GET = apiRoute('prospects', async (_req, { config }) => {
  const hit = await getCached<ProspectsPayload>('prospects', cacheKey(config.hubspot.ownerId));
  return hit ? NextResponse.json(hit) : new Response(null, { status: 204 });
});

/** Researches companies on the web and checks them against HubSpot. Takes a few minutes. */
export const POST = apiRoute('prospects', async (req, { config }) => {
  const { ownerId } = config.hubspot;
  if (req.nextUrl.searchParams.get('refresh') !== '1') {
    const hit = await getCached<ProspectsPayload>('prospects', cacheKey(ownerId));
    if (hit) return NextResponse.json(hit);
  }

  // The companies in HubSpot come first, so the research can leave them out and
  // doesn't spend its time on companies that are already known.
  const index = await buildHubspotIndex(ownerId);
  const { candidates: found, usage } = await generateProspectCandidates(index.displayNames);
  const candidates = found.map(c => ({
    ...c,
    dedupe: matchAgainstHubspot({ name: c.name, domain: c.domain }, index),
  }));
  const newCount = candidates.filter(c => !c.dedupe.matched).length;

  const payload: ProspectsPayload = {
    candidates,
    newCount,
    duplicateCount: candidates.length - newCount,
    meta: { generatedAt: new Date().toISOString(), checkedCompanies: index.totals.companies, usage },
  };
  await setCached('prospects', cacheKey(ownerId), payload);
  return NextResponse.json(payload);
});
