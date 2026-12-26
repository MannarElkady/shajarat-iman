/**
 * Downloads HadeethEnc.com's own classification (the .xlsx downloads have none):
 *
 *   node tools/fetch-hadeethenc-categories.mjs
 *
 * Writes tools/hadeethenc-cache/categories.json ({ar:[…], en:[…]} from categories/list) and cat-ids.json
 * ({categoryId: [hadith ids]}). Only GET requests, one at a time with a pause; run again to continue where it stopped.
 * Then run tools/build-hadeethenc-bundle.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'hadeethenc-cache');
const PART = path.join(CACHE, 'cat-ids.part.json');
const BASE = 'https://hadeethenc.com/api/v1/';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let k = 0; k < 6; k++) {
    try {
      const r = await fetch(BASE + url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(40_000) });
      if (r.ok) return await r.json();
      console.log(`  ${r.status} on ${url}, waiting`);
    } catch (e) {
      console.log(`  ${e.message} on ${url}, waiting`);
    }
    await wait(5000 * (k + 1));
  }
  throw new Error(`failed: ${url}`);
}

const ar = await get('categories/list/?language=ar');
const en = await get('categories/list/?language=en');
const ids = fs.existsSync(PART) ? JSON.parse(fs.readFileSync(PART, 'utf8')) : {};
for (const [n, c] of ar.entries()) {
  if (ids[c.id]) continue;
  const out = [];
  for (let page = 1, last = 1; page <= last; page++) {
    const r = await get(`hadeeths/list/?language=ar&category_id=${c.id}&page=${page}&per_page=500`);
    last = Number(r.meta?.last_page ?? 1);
    out.push(...(r.data ?? []).map((h) => String(h.id)));
    await wait(350);
  }
  ids[c.id] = out;
  fs.writeFileSync(PART, JSON.stringify(ids));
  if (n % 50 === 0) console.log(`${n + 1}/${ar.length}`);
}
fs.writeFileSync(path.join(CACHE, 'categories.json'), JSON.stringify({ ar, en }));
fs.writeFileSync(path.join(CACHE, 'cat-ids.json'), JSON.stringify(ids));
fs.rmSync(PART);
console.log(`done: ${ar.length} categories`);
