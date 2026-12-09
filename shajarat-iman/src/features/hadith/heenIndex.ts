/**
 * The hadith library index (M13b, D129): only hadith that HadeethEnc.com marks «متفق عليه» (agreed upon by al-Bukhari and Muslim).
 * Built from HadeethEnc's own downloads by tools/build-hadeethenc-bundle.py. `items` carry the titles (Arabic + English), the topic
 * categories and the data file (`c`) that holds the hadith; the hadith itself is read from that file when it opens (see `heen.ts`).
 */
import data from '../../../content/hadith/heen/index.json';

import { normalizeArabic } from './text';

export type HeenCategory = { id: string; ar: string; en: string; parent: string | null };
export type HeenItem = { id: string; ar: string; en: string; cats: string[]; c: number };
export type HeenMeta = { ar: { version: string; updated: string }; en: { version: string; updated: string }; source: string; chunk: number };

export const META = data.meta as HeenMeta;
export const CATEGORIES = data.categories as HeenCategory[];
export const ITEMS = data.items as HeenItem[];

// Looked up on every list row and search hit: a map, built once.
const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));
export const getItem = (id: string) => BY_ID.get(id);
export const getCategory = (id: string) => CATEGORIES.find((c) => c.id === id);

/** The category and everything below it. */
function branch(id: string): string[] {
  const out = [id];
  for (const c of CATEGORIES) if (c.parent === id) out.push(...branch(c.id));
  return out;
}

/** Hadith of a category, including its sub-categories (each hadith once). */
export function itemsOf(id: string): HeenItem[] {
  const ids = new Set(branch(id));
  return ITEMS.filter((i) => i.cats.some((c) => ids.has(c)));
}

const counts = new Map<string, number>();
/** Number of hadith in a topic; the index never changes, so it is counted once. */
export function countOf(id: string): number {
  let n = counts.get(id);
  if (n === undefined) counts.set(id, (n = itemsOf(id).length));
  return n;
}
export const childrenOf = (id: string | null) => CATEGORIES.filter((c) => c.parent === id && countOf(c.id) > 0);

// The titles without vowel marks, made on the first search and kept: typing then costs only the comparison.
let plain: { ar: string; en: string }[] | null = null;

/** Title search over both languages; at most `limit` results. */
export function searchTitles(query: string, limit = 80): HeenItem[] {
  const words = normalizeArabic(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  plain ??= ITEMS.map((i) => ({ ar: normalizeArabic(i.ar), en: i.en.toLowerCase() }));
  const en = query.trim().toLowerCase();
  const out: HeenItem[] = [];
  for (let k = 0; k < ITEMS.length; k++) {
    if (words.every((w) => plain![k].ar.includes(w)) || plain[k].en.includes(en)) {
      out.push(ITEMS[k]);
      if (out.length >= limit) break;
    }
  }
  return out;
}
