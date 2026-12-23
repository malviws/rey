import { promises as fs } from 'fs';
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

const holder = globalThis as unknown as { __reyMemory?: MemoryStore; __reyPruned?: boolean };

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
    const parsed = JSON.parse(await fs.readFile(pathFor(scope, key), 'utf8')) as T;
    mem.set(k, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function setCached<T>(scope: string, key: string, value: T): Promise<void> {
  memoryMap<T>(`disk:${safeKey(scope)}`).set(safeKey(key), value);
  if (isSampleMode()) return;

  const file = pathFor(scope, key);
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(value), { encoding: 'utf8', mode: 0o600 });
    await fs.rename(tmp, file);
    void pruneOldFiles();
  } catch {
    // A full or read-only disk shouldn't break the request; memory still serves it.
  }
}

export async function deleteCached(scope: string, key: string): Promise<void> {
  memoryMap(`disk:${safeKey(scope)}`).delete(safeKey(key));
  if (isSampleMode()) return;
  try {
    await fs.unlink(pathFor(scope, key));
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
    for (const scope of await fs.readdir(CACHE_DIR)) {
      const dir = path.join(CACHE_DIR, scope);
      for (const name of await fs.readdir(dir)) {
        const file = path.join(dir, name);
        const st = await fs.stat(file);
        if (Date.now() - st.mtimeMs > MAX_AGE_MS) await fs.unlink(file);
      }
    }
  } catch {
    /* best effort */
  }
}
