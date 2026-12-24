import { eq } from 'drizzle-orm';

import { db } from './client';
import { settings } from './schema';

/**
 * The raw JSON of every setting already read or written (D146). Settings are read on every render of some screens and
 * each read was a synchronous SQLite query on the JS thread; `setSetting` is the only writer, so the cache never goes
 * stale. A key that has no row is remembered too (null).
 */
const cache = new Map<string, string | null>();

/** Read a JSON setting synchronously (expo-sqlite is opened with the sync API). */
export function getSetting<T>(key: string, fallback: T): T {
  let raw = cache.get(key);
  if (raw === undefined) {
    raw = db.select().from(settings).where(eq(settings.key, key)).get()?.value ?? null;
    cache.set(key, raw);
  }
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function setSetting<T>(key: string, value: T): void {
  const json = JSON.stringify(value);
  cache.set(key, json);
  db.insert(settings)
    .values({ key, value: json, updatedAt: Date.now() })
    .onConflictDoUpdate({ target: settings.key, set: { value: json, updatedAt: Date.now() } })
    .run();
}

/** Drops the read cache, after a transaction that wrote settings rolled back. */
export const forgetSettings = () => cache.clear();
