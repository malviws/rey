import { AsyncLocalStorage } from 'async_hooks';
import fs from 'fs';
import path from 'path';
import { CACHE_DIR, configEpoch, isSampleMode } from './config';

/**
 * Saved answers: a memory cache in front of small JSON files in .rey/cache/.
 *
 * With sample data nothing touches the disk. Everything in memory is dropped
 * when the settings or the mode change, so an answer written for one account,
 * person or profile never shows up for another.
 */

interface MemoryStore {
  epoch: number;
  maps: Map<string, Map<string, unknown>>;
}

const holder = globalThis as unknown as {
  __reyMemory?: MemoryStore;
  __reyPruned?: boolean;
  __reyStarted?: AsyncLocalStorage<number>;
};

/**
 * Runs a request and remembers which settings it started with. If they change or
 * are deleted before its answer is ready, setCached drops the answer: it was
 * written for the previous account, person or profile.
 */
export function withPresentSettings<T>(run: () => T): T {
  const started = (holder.__reyStarted ??= new AsyncLocalStorage<number>());
  return started.run(configEpoch(), run);
}

function settingsChanged(): boolean {
  const started = holder.__reyStarted?.getStore();
  return started !== undefined && started !== configEpoch();
}

/** A named in-memory map that empties itself when the settings or the mode change. */
export function memoryMap<V>(name: string): Map<string, V> {
  const epoch = configEpoch();
  if (!holder.__reyMemory || holder.__reyMemory.epoch !== epoch) {
    holder.__reyMemory = { epoch, maps: new Map() };
  }
  const { maps } = holder.__reyMemory;
  let map = maps.get(name);
  if (!map) maps.set(name, (map = new Map()));
  return map as Map<string, V>;
}

function safeKey(key: string): string {
  return key.replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 120) || 'empty';
}

function pathFor(scope: string, key: string): string {
  return path.join(CACHE_DIR, safeKey(scope), `${safeKey(key)}.json`);
}

export async function getCached<T>(scope: string, key: string): Promise<T | null> {
  const mem = memoryMap<T>(`disk:${safeKey(scope)}`);
  const k = safeKey(key);
  if (mem.has(k)) return mem.get(k) as T;
  if (isSampleMode()) return null;
  try {
    const parsed = JSON.parse(await fs.promises.readFile(pathFor(scope, key), 'utf8')) as T;
    mem.set(k, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function setCached<T>(scope: string, key: string, value: T): Promise<void> {
  if (settingsChanged()) return;
  memoryMap<T>(`disk:${safeKey(scope)}`).set(safeKey(key), value);
  if (isSampleMode()) return;

  const file = pathFor(scope, key);
  try {
    // In one go, so nobody can delete the settings halfway through and find this answer afterwards.
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, file);
    void pruneOldFiles();
  } catch {
    // A full or read-only disk shouldn't break the request; memory still serves it.
  }
}

export async function deleteCached(scope: string, key: string): Promise<void> {
  memoryMap(`disk:${safeKey(scope)}`).delete(safeKey(key));
  if (isSampleMode()) return;
  try {
    await fs.promises.unlink(pathFor(scope, key));
  } catch {
    /* nothing saved */
  }
}

const MAX_AGE_MS = 60 * 86_400_000;

/** Once per start: remove answers nobody has refreshed for 60 days. */
async function pruneOldFiles(): Promise<void> {
  if (holder.__reyPruned) return;
  holder.__reyPruned = true;
  try {
    for (const scope of await fs.promises.readdir(CACHE_DIR)) {
      const dir = path.join(CACHE_DIR, scope);
      for (const name of await fs.promises.readdir(dir)) {
        const file = path.join(dir, name);
        const st = await fs.promises.stat(file);
        if (Date.now() - st.mtimeMs > MAX_AGE_MS) await fs.promises.unlink(file);
      }
    }
  } catch {
    /* best effort */
  }
}
