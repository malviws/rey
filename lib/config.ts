import fs from 'fs';
import path from 'path';
import {
  cleanProfile,
  DEFAULT_GOALS,
  missingProfileFields,
  type DailyGoals,
  type SellerProfile,
} from './profile';
import type { PortalRef } from './hubspotLinks';
import { SAMPLE_CONFIG } from './sample/config';

/**
 * The only module that reads or writes Rey's settings.
 *
 * Everything is stored in .rey/config.json in the project folder, which git
 * ignores. Keys stay on the server: the browser gets publicSettings(), where a
 * key is reduced to its last four characters, and redact() removes keys from
 * anything that ends up in a log or an error message.
 *
 * There are three modes:
 *   setup   something required is missing; pages lead to /setup
 *   live    the user's own keys
 *   sample  built-in sample data; nothing is read from or written to disk
 */

export type Mode = 'setup' | 'live' | 'sample';

export type ClaudeModelId = string;
export const DEFAULT_CLAUDE_MODEL: ClaudeModelId = 'claude-opus-5-6';

export interface HubSpotOwnerRef {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface HubSpotAccount {
  portalId: string;
  uiDomain: string;
  name: string | null;
  timeZone: string | null;
  currency: string | null;
}

interface StoredConfig {
  version: 1;
  hubspot?: { token: string; account: HubSpotAccount; owner: HubSpotOwnerRef };
  claude?: { apiKey: string; model: ClaudeModelId };
  profile?: SellerProfile;
  fireflies?: { apiKey: string };
  slack?: { webhookUrl: string };
  goals?: DailyGoals;
}

/** Complete settings, as the rest of the app sees them. */
export interface AppConfig {
  mode: 'live' | 'sample';
  hubspot: { token: string; ownerId: number; account: HubSpotAccount; owner: HubSpotOwnerRef };
  claude: { apiKey: string; model: ClaudeModelId };
  profile: SellerProfile;
  fireflies: { apiKey: string } | null;
  slack: { webhookUrl: string } | null;
  goals: DailyGoals;
}

/** What the setup page may know. No key ever leaves the server in full. */
export interface PublicSettings {
  mode: Mode;
  complete: boolean;
  missing: string[];
  hubspot: { keyHint: string; account: HubSpotAccount; owner: HubSpotOwnerRef } | null;
  claude: { keyHint: string; model: ClaudeModelId } | null;
  profile: SellerProfile;
  fireflies: { keyHint: string } | null;
  slack: { keyHint: string } | null;
  goals: DailyGoals;
}

export class NotConfiguredError extends Error {
  constructor() {
    super('Rey is not set up yet. Open the setup page to connect HubSpot and Claude, or try the sample data.');
    this.name = 'NotConfiguredError';
  }
}

export type OptionalService = 'fireflies' | 'slack';

/** An optional key is missing. The message is shown to the user with a link to setup. */
export class ServiceNotConnectedError extends Error {
  constructor(public service: OptionalService) {
    super(
      service === 'fireflies'
        ? 'Meeting transcripts need a Fireflies API key. You can add one in Settings.'
        : 'Posting to Slack needs an incoming-webhook address. You can add one in Settings.'
    );
    this.name = 'ServiceNotConnectedError';
  }
}

const DIR = path.join(process.cwd(), '.rey');
const FILE = path.join(DIR, 'config.json');

/** Generated answers (summaries, briefs, call lists) are kept next to the settings. */
export const CACHE_DIR = path.join(DIR, 'cache');

interface RuntimeState {
  sample: boolean;
  /** Bumped whenever settings or mode change, so in-memory caches start afresh. */
  epoch: number;
  file: { stamp: string; config: StoredConfig } | null;
}

/**
 * Kept on globalThis because Next.js bundles pages and API routes separately,
 * and a plain module variable would exist once per bundle.
 */
const holder = globalThis as unknown as { __reyState?: RuntimeState };
function state(): RuntimeState {
  return (holder.__reyState ??= { sample: false, epoch: 1, file: null });
}

/** Changes whenever cached results stop being valid. */
export function configEpoch(): number {
  return state().epoch;
}

const EMPTY: StoredConfig = { version: 1 };

function readFile(): StoredConfig {
  let stamp: string;
  try {
    const st = fs.statSync(FILE);
    stamp = `${st.mtimeMs}-${st.size}`;
  } catch {
    state().file = null;
    return EMPTY;
  }
  const cached = state().file;
  if (cached && cached.stamp === stamp) return cached.config;

  let config = EMPTY;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (parsed && typeof parsed === 'object') config = parsed as StoredConfig;
  } catch {
    console.error('[config] .rey/config.json could not be read. Enter the settings again on the setup page.');
  }
  state().file = { stamp, config };
  return config;
}

/** Write via a temporary file, so a crash can't leave half a settings file behind. */
function writeFile(next: StoredConfig): void {
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, FILE);
  const s = state();
  s.file = null;
  s.epoch++;
  // Saved answers were written for the previous account, person or profile.
  fs.rmSync(CACHE_DIR, { recursive: true, force: true });
}

function update(patch: Partial<StoredConfig>): void {
  const next: StoredConfig = { ...readFile(), ...patch, version: 1 };
  for (const key of Object.keys(next) as Array<keyof StoredConfig>) {
    if (next[key] === undefined) delete next[key];
  }
  writeFile(next);
}

function missingParts(c: StoredConfig): string[] {
  const missing: string[] = [];
  if (!c.hubspot?.token || !c.hubspot.account?.portalId || !c.hubspot.owner?.id) missing.push('HubSpot');
  if (!c.claude?.apiKey) missing.push('Claude');
  const fields = missingProfileFields(c.profile ? cleanProfile(c.profile) : null);
  if (fields.length > 0) missing.push('About you');
  return missing;
}

export function isSampleMode(): boolean {
  return state().sample;
}

export function setSampleMode(on: boolean): void {
  const s = state();
  if (s.sample === on) return;
  s.sample = on;
  s.epoch++;
}

export function getMode(): Mode {
  if (isSampleMode()) return 'sample';
  return missingParts(readFile()).length === 0 ? 'live' : 'setup';
}

/** Complete settings, or NotConfiguredError. */
export function getConfig(): AppConfig {
  if (isSampleMode()) return SAMPLE_CONFIG;
  const c = readFile();
  if (missingParts(c).length > 0 || !c.hubspot || !c.claude) throw new NotConfiguredError();
  return {
    mode: 'live',
    hubspot: { ...c.hubspot, ownerId: Number(c.hubspot.owner.id) },
    claude: { apiKey: c.claude.apiKey, model: c.claude.model || DEFAULT_CLAUDE_MODEL },
    profile: cleanProfile(c.profile),
    fireflies: c.fireflies?.apiKey ? { apiKey: c.fireflies.apiKey } : null,
    slack: c.slack?.webhookUrl ? { webhookUrl: c.slack.webhookUrl } : null,
    goals: cleanGoals(c.goals),
  };
}

/** The user's HubSpot account for building links. Null with sample data. */
export function portalRef(): PortalRef | null {
  const c = getConfig();
  if (c.mode === 'sample') return null;
  return { portalId: c.hubspot.account.portalId, uiDomain: c.hubspot.account.uiDomain };
}

/** The last four characters, enough to tell two keys apart. */
function hint(secret: string): string {
  return secret.length >= 12 ? secret.slice(-4) : '****';
}

export function publicSettings(): PublicSettings {
  const c = readFile();
  const missing = missingParts(c);
  return {
    mode: getMode(),
    complete: missing.length === 0,
    missing,
    hubspot: c.hubspot
      ? { keyHint: hint(c.hubspot.token), account: c.hubspot.account, owner: c.hubspot.owner }
      : null,
    claude: c.claude
      ? { keyHint: hint(c.claude.apiKey), model: c.claude.model || DEFAULT_CLAUDE_MODEL }
      : null,
    profile: cleanProfile(c.profile),
    fireflies: c.fireflies ? { keyHint: hint(c.fireflies.apiKey) } : null,
    slack: c.slack ? { keyHint: hint(c.slack.webhookUrl) } : null,
    goals: cleanGoals(c.goals),
  };
}

// ----- Changes, all of them made from the setup page -----

/** The stored key, for re-checking the connection or picking another person. */
export function storedHubSpotToken(): string | null {
  return readFile().hubspot?.token ?? null;
}

export function saveHubSpot(token: string, account: HubSpotAccount, owner: HubSpotOwnerRef): void {
  update({ hubspot: { token, account, owner } });
}

export function saveClaude(patch: { apiKey?: string; model?: ClaudeModelId }): void {
  const current = readFile().claude;
  const apiKey = patch.apiKey ?? current?.apiKey;
  if (!apiKey) throw new Error('Enter your Claude API key first.');
  update({ claude: { apiKey, model: patch.model ?? current?.model ?? DEFAULT_CLAUDE_MODEL } });
}

export function saveProfile(input: unknown): SellerProfile {
  const profile = cleanProfile(input);
  const missing = missingProfileFields(profile);
  if (missing.length > 0) {
    throw new Error(`Please fill in: ${missing.map(f => f.label).join(', ')}.`);
  }
  update({ profile });
  return profile;
}

export function saveFireflies(apiKey: string | null): void {
  update({ fireflies: apiKey ? { apiKey } : undefined });
}

export function saveSlack(webhookUrl: string | null): void {
  update({ slack: webhookUrl ? { webhookUrl } : undefined });
}

export function saveGoals(input: unknown): DailyGoals {
  const goals = cleanGoals(input);
  update({ goals });
  return goals;
}

function cleanGoals(input: unknown): DailyGoals {
  const src = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const pick = (key: keyof DailyGoals) => {
    const n = Math.round(Number(src[key]));
    return Number.isFinite(n) && n >= 1 && n <= 500 ? n : DEFAULT_GOALS[key];
  };
  return { calls: pick('calls'), emails: pick('emails'), meetings: pick('meetings') };
}

/** Deletes the settings, the keys and every saved answer. */
export function deleteAllSettings(): void {
  fs.rmSync(DIR, { recursive: true, force: true });
  const s = state();
  s.file = null;
  s.epoch++;
}

// ----- Keeping keys out of logs and messages -----

function knownSecrets(): string[] {
  const c = state().file?.config ?? {};
  const s = c as Partial<StoredConfig>;
  return [s.hubspot?.token, s.claude?.apiKey, s.fireflies?.apiKey, s.slack?.webhookUrl].filter(
    (v): v is string => typeof v === 'string' && v.length >= 8
  );
}

/** Replace stored keys, and anything that looks like one, before text is shown or logged. */
export function redact(text: string): string {
  let out = text;
  for (const secret of knownSecrets()) out = out.split(secret).join('[key hidden]');
  return out
    .replace(/\bpat-[a-z0-9]{2,6}-[\w-]{8,}/gi, '[key hidden]')
    .replace(/\bsk-[a-z]{2,6}-[\w-]{8,}/gi, '[key hidden]')
    .replace(/\/services\/[\w/-]{8,}/g, '/[key hidden]')
    .replace(/(bearer\s+)[\w.~+/=-]{8,}/gi, '$1[key hidden]');
}

export function logError(scope: string, e: unknown): void {
  const text = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  console.error(`[${scope}] ${redact(text)}`);
}
