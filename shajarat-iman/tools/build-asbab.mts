/**
 * Asbab al-nuzul for the story path: only the narrations that al-Wahidi's own book says
 * al-Bukhari or Muslim reported, word for word (owner's choice, 2026-11-30). Run:
 *   node --use-system-ca tools/build-asbab.mts
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

const ROOT = join(import.meta.dirname, '..');
const URL_BOOK = 'https://quranpedia.net/dumps/asbab-book-2919.json.gz';
const SHA = 'd1831b1e5af18dce182fb5a29ea374029a6427d35f16ff327385addd7486f7c9';
const SAHIH = /(رواه|أخرجه)\s+(البخاري|مسلم)/;
/** The ranges checked by hand on 2026-11-30. A different result means someone must look again. */
const EXPECTED = '93:1-3,111:1-5';

type Unit = { surah: number; parts: [number, number][] };
type Book = { ayahs: { surah: number; ayah: number; content: { text: string }[] }[] };
type Entry = { surah: number; from: number; to: number; narration: string; chain: string };

const check = (ok: boolean, message: string) => {
  if (!ok) throw new Error(`check failed: ${message}`);
};
const lines = (html: string) =>
  html
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .split(/[\r\n]+/)
    .map((l) => l.trim())
    .filter(Boolean);

async function main() {
  const res = await fetch(URL_BOOK, { headers: { 'User-Agent': 'prayer-app-content-build/1.0' } });
  check(res.ok, `HTTP ${res.status}`);
  const raw = Buffer.from(await res.arrayBuffer());
  check(createHash('sha256').update(raw).digest('hex') === SHA, 'the dump changed (sha256)');
  const book = JSON.parse(gunzipSync(raw).toString('utf8')) as Book;
  const units = JSON.parse(readFileSync(join(ROOT, 'content', 'story-units.json'), 'utf8')) as Unit[];

  const found = new Map<string, Entry>();
  for (const unit of units) {
    for (const [from, to] of unit.parts) {
      for (let ayah = from; ayah <= to; ayah++) {
        const row = book.ayahs.find((x) => x.surah === unit.surah && x.ayah === ayah);
        for (const content of row?.content ?? []) {
          const all = lines(content.text);
          all.forEach((line, i) => {
            if (!SAHIH.test(line)) return;
            const key = `${unit.surah}|${line}`;
            const entry = found.get(key);
            if (entry) {
              entry.from = Math.min(entry.from, ayah);
              entry.to = Math.max(entry.to, ayah);
            } else {
              found.set(key, { surah: unit.surah, from: ayah, to: ayah, narration: line, chain: all[i - 1] ?? '' });
            }
          });
        }
      }
    }
  }

  const list = [...found.values()].sort((a, b) => a.surah - b.surah || a.from - b.from);
  const got = list.map((e) => `${e.surah}:${e.from}-${e.to}`).join(',');
  check(got === EXPECTED, `narrations found: ${got}`);
  check(list.every((e) => e.chain.endsWith('قال:')), 'every narration has its chain line');
  writeFileSync(join(ROOT, 'content', 'asbab.ar.json'), JSON.stringify(list, null, 2) + '\n');

  const sourcesPath = join(ROOT, 'content', 'sources.json');
  const sources = JSON.parse(readFileSync(sourcesPath, 'utf8'));
  sources.asbab = {
    fetched: new Date().toISOString().slice(0, 10),
    name: 'Asbab al-nuzul (Arabic)',
    source: 'al-Wahidi, via Quranpedia.net (dump of 2026-08-10)',
    url: 'https://quranpedia.net/dumps',
    dumpSha256: SHA,
    note: 'Only narrations the book itself attributes to al-Bukhari or Muslim. Licence and scholar review to confirm before release.',
  };
  writeFileSync(sourcesPath, JSON.stringify(sources, null, 2) + '\n');
  console.log(`ok: ${got}`);
}

void main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
