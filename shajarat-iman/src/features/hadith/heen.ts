/**
 * The hadith data (M13b, D129): HadeethEnc.com's agreed-upon hadith, stored in the app as `.heen` files (40 hadith each) and read when
 * needed. The text is exactly as HadeethEnc gives it (their terms: keep the meaning unchanged, credit HadeethEnc.com — the credit and the
 * data versions are on the sources screen). No network is used.
 */
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

import { HEEN_FILES } from './heenFiles';
import { getItem, ITEMS } from './heenIndex';
import { matchesQuery } from './text';

/** One hadith, Arabic always, English when HadeethEnc has the translation. */
export type HeenRecord = {
  i: string;
  t: string;
  x: string;
  e: string;
  b: string[];
  w: string[];
  g: string;
  k: string;
  u: string;
  en?: { t: string; x: string; e: string; b: string[]; g: string; k: string };
};

const cache = new Map<number, HeenRecord[]>();

export async function loadChunk(n: number): Promise<HeenRecord[]> {
  const hit = cache.get(n);
  if (hit) return hit;
  const mod = HEEN_FILES[n];
  if (mod === undefined) return [];
  const asset = Asset.fromModule(mod);
  await asset.downloadAsync();
  const rows = JSON.parse(await new File(asset.localUri ?? asset.uri).text()) as HeenRecord[];
  if (cache.size > 5) cache.delete(cache.keys().next().value as number);
  cache.set(n, rows);
  return rows;
}

export async function getHadith(id: string): Promise<HeenRecord | null> {
  const item = getItem(id);
  if (!item) return null;
  return (await loadChunk(item.c)).find((r) => r.i === id) ?? null;
}

/** Hadith whose text or explanation contains every word of the query (Arabic, any vowels); reads the files one after another. */
export async function searchText(query: string, opts: { limit?: number; stop?: () => boolean; onProgress?: (ids: string[]) => void } = {}): Promise<string[]> {
  const { limit = 60, stop, onProgress } = opts;
  const out: string[] = [];
  const chunks = [...new Set(ITEMS.map((i) => i.c))];
  for (const c of chunks) {
    if (stop?.()) return out;
    for (const r of await loadChunk(c)) {
      if (matchesQuery(`${r.x} ${r.e}`, query) || (r.en && `${r.en.x} ${r.en.e}`.toLowerCase().includes(query.trim().toLowerCase()))) out.push(r.i);
    }
    onProgress?.([...out]);
    if (out.length >= limit) break;
  }
  return out.slice(0, limit);
}
