import { getHubSpotClient } from './hubspot';

/**
 * Checks prospect candidates against everything that looks like a company in
 * HubSpot: all company records in the account, whoever owns them, and the
 * company names and domains on the user's leads.
 *
 * It matches generously on purpose. Missing a real new prospect is better than
 * presenting a company the team is already talking to.
 */

/** Legal forms and similar endings that are dropped from a name. */
const LEGAL_SUFFIXES = new Set([
  'gmbh',
  'gmbh & co kg',
  'co kg',
  'ag',
  'kg',
  'ltd',
  'limited',
  'inc',
  'llc',
  'plc',
  'sa',
  'sl',
  'srl',
  'spa',
  'oy',
  'oyj',
  'ab',
  'as',
  'asa',
  'bv',
  'nv',
  'corp',
  'corporation',
  'company',
  'co',
  'holding',
  'holdings',
  'group',
  'the',
]);

/** Words too common to identify a company on their own. */
const STOP_TOKENS = new Set([
  'american', 'asia', 'asset', 'assets', 'associates', 'bank', 'british', 'brothers', 'business',
  'capital', 'care', 'center', 'central', 'centre', 'city', 'consulting', 'data', 'deutsche',
  'digital', 'east', 'eastern', 'energy', 'engineering', 'enterprise', 'enterprises',
  'euro', 'europe', 'european', 'express', 'finance', 'financial', 'first', 'food', 'foods',
  'france', 'general', 'german', 'global', 'green', 'health', 'healthcare', 'home', 'hotel',
  'hotels', 'industrial', 'industries', 'insurance', 'international', 'invest',
  'investment', 'investments', 'logistics', 'management', 'media', 'medical', 'metro', 'national',
  'network', 'networks', 'new', 'nordic', 'north', 'northern', 'pacific', 'partner', 'partners',
  'power', 'premier', 'products', 'professional', 'property', 'real', 'retail',
  'royal', 'service', 'services', 'smart', 'software', 'solution', 'solutions',
  'south', 'southern', 'standard', 'super', 'supply', 'systems', 'tech', 'technologies',
  'technology', 'trade', 'trading', 'transport', 'travel', 'union', 'united', 'universal',
  'university', 'us', 'usa', 'utilities', 'utility', 'west', 'western', 'world',
]);

/**
 * Normalise a company name. Returns the full name without its legal form and,
 * separately, the words that identify it. Both are needed, because a name can
 * consist of common words only ("United Services").
 */
function normalize(raw: string): { full: string; tokens: string[]; meaningful: string[] } {
  let s = raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, ''); // drop accents

  // Legal forms spelled with slashes or dots:
  // "a/s" -> "as", "n.v." -> "nv", "s.r.l." -> "srl", "co. kg" -> "co kg"
  s = s.replace(/([a-z])\s*[\/.]\s*([a-z])(?:\s*[\/.]\s*([a-z]))?(?!\w)/gi, (_, a, b, c) =>
    c ? `${a}${b}${c}` : `${a}${b}`
  );

  // Everything else that isn't a letter or digit becomes a space.
  s = s.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return { full: '', tokens: [], meaningful: [] };

  // Drop legal forms from the end, one after another.
  for (let i = 0; i < 4; i++) {
    let changed = false;
    for (const suf of LEGAL_SUFFIXES) {
      if (s === suf) {
        s = '';
        changed = true;
        break;
      }
      if (s.endsWith(' ' + suf)) {
        s = s.slice(0, -suf.length - 1).trim();
        changed = true;
        break;
      }
    }
    if (!changed) break;
  }

  const tokens = s.split(' ').filter(Boolean);
  const meaningful = tokens.filter(t => !STOP_TOKENS.has(t));
  return { full: s, tokens, meaningful };
}

/**
 * Keys under which a name is found: the full name, the identifying words, the
 * first two of them, and the first one alone. "Acme Logistics GmbH" and "Acme
 * Group" therefore meet at "acme", while "United Services" only matches itself.
 */
function nameKeys(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const { full, meaningful } = normalize(raw);
  const keys = new Set<string>();
  if (full && full.length >= 2) keys.add(full);
  if (meaningful.length > 0) {
    keys.add(meaningful.join(' '));
    if (meaningful[0].length >= 3) keys.add(meaningful[0]); // the brand
    if (meaningful.length >= 2) keys.add(`${meaningful[0]} ${meaningful[1]}`);
  }
  return Array.from(keys).filter(k => k.length >= 2);
}

/** Reduce an address to the domain a company registered, as far as that is possible. */
function normalizeDomain(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.trim().toLowerCase();
  if (!d) return null;
  // Strip protocol + path
  d = d.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  // Strip leading www.
  d = d.replace(/^www\./, '');
  // Drop any port / query
  d = d.replace(/[:?].*$/, '');
  if (!d || !d.includes('.')) return null;
  const parts = d.split('.');
  if (parts.length <= 2) return d;
  const tail2 = parts.slice(-2).join('.');
  const tail3 = parts.slice(-3).join('.');
  // A short second-last part is usually a country suffix such as co.uk or
  // com.au, which needs three parts.
  const secondLast = parts[parts.length - 2];
  if (secondLast.length <= 3 && parts.length >= 3) return tail3;
  return tail2;
}

export interface HubspotIndex {
  /** All normalized name keys present in HubSpot. */
  names: Set<string>;
  /** All registrable domains present in HubSpot. */
  domains: Set<string>;
  /** Maps a normalized key back to a human-readable HubSpot entry for the UI. */
  labels: Map<string, string>;
  /** The names as they are written in HubSpot, for the research to leave out. */
  displayNames: string[];
  totals: { companies: number; leadCompanies: number };
}

/** Read all companies and leads once and prepare them for matching. */
export async function buildHubspotIndex(ownerId: number): Promise<HubspotIndex> {
  const hs = getHubSpotClient();
  const [companies, leads] = await Promise.all([
    hs.searchAllCompanies(),
    hs.searchAllLeadsByOwner(ownerId),
  ]);

  const names = new Set<string>();
  const domains = new Set<string>();
  const labels = new Map<string, string>();
  const displayNameSet = new Set<string>();

  const addName = (raw: string | null | undefined, label: string) => {
    for (const k of nameKeys(raw)) {
      names.add(k);
      if (!labels.has(k)) labels.set(k, label);
    }
  };
  const addDomain = (raw: string | null | undefined, label: string) => {
    const d = normalizeDomain(raw);
    if (!d) return;
    domains.add(d);
    if (!labels.has(d)) labels.set(d, label);
  };
  const addDisplay = (raw: string | null | undefined) => {
    if (!raw) return;
    const cleaned = raw.trim();
    if (cleaned.length > 0 && cleaned.length < 100) displayNameSet.add(cleaned);
  };

  for (const c of companies) {
    const name = c.properties?.name ?? null;
    const domain = c.properties?.domain ?? c.properties?.website ?? null;
    const label = name || domain || `Company ${c.id}`;
    addName(name, label);
    addDomain(domain, label);
    addDisplay(name);
  }

  for (const l of leads) {
    const p = l.properties;
    const name = p.hs_associated_company_name ?? null;
    const domain = p.hs_associated_company_domain ?? null;
    const label = name || domain || `Lead ${l.id}`;
    addName(name, label);
    addDomain(domain, label);
    addDisplay(name);
  }

  return {
    names,
    domains,
    labels,
    displayNames: Array.from(displayNameSet).sort(),
    totals: { companies: companies.length, leadCompanies: leads.length },
  };
}

export interface DedupeMatch {
  /** True if any signal matched in HubSpot. */
  matched: boolean;
  /** The HubSpot entry it matched, as written there. */
  matchedAs?: string;
  /** Whether the name or the domain matched. */
  via?: 'name' | 'domain';
}

/** Is this company in HubSpot already? Checks the domain first, then the name. */
export function matchAgainstHubspot(
  candidate: { name: string; domain?: string | null; website?: string | null },
  index: HubspotIndex
): DedupeMatch {
  const dom = normalizeDomain(candidate.domain) || normalizeDomain(candidate.website);
  if (dom && index.domains.has(dom)) {
    return { matched: true, matchedAs: index.labels.get(dom) ?? dom, via: 'domain' };
  }
  for (const k of nameKeys(candidate.name)) {
    if (index.names.has(k)) {
      return { matched: true, matchedAs: index.labels.get(k) ?? k, via: 'name' };
    }
  }
  return { matched: false };
}
