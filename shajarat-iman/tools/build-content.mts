/**
 * Downloads the Quran content once, checks it and writes content/quran/ (plans/04). Run:
 *   node --use-system-ca tools/build-content.mts
 * The Quran text is kept verbatim (Tanzil terms): nothing is normalised or edited.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const OUT = join(ROOT, 'content', 'quran');
const UA = { 'User-Agent': 'prayer-app-content-build/1.0' };

const TAFSIR_SHA = '311a038bf532fa84566ca1bb2cdbeb210da3d5ed';
const TANZIL = 'https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=xml&agree=true';
const META = 'https://api.alquran.cloud/v1/meta';
const TRANSLATION = 'https://quranenc.com/api/v1/translation/sura/english_rwwad';
const TAFSIR = `https://raw.githubusercontent.com/spa5k/tafsir_api/${TAFSIR_SHA}/tafsir`;
/** Ayat the published English Al-Mukhtasar has no entry for (checked 2026-11-30). */
const KNOWN_EN_GAPS = '2:3,4:98,14:49,37:165,42:49';

async function getText(url: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: UA });
      if (res.ok) return await res.text();
      throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (attempt >= 4) throw new Error(`${url}: ${(e as Error).message}`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
}
const getJson = async (url: string) => JSON.parse(await getText(url));
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const check = (ok: boolean, message: string) => {
  if (!ok) throw new Error(`check failed: ${message}`);
};

async function tafsir(slug: string, surah: number, count: number): Promise<string[]> {
  const json = await getJson(`${TAFSIR}/${slug}/${surah}.json`);
  const list: { ayah: number; text: string }[] = Array.isArray(json) ? json : json.ayahs;
  const byAyah = new Map(list.map((x) => [x.ayah, x.text.trim()]));
  return Array.from({ length: count }, (_, i) => byAyah.get(i + 1) ?? '');
}

async function main() {
  mkdirSync(join(OUT, 'surahs'), { recursive: true });

  const xml = await getText(TANZIL);
  const license = xml.match(/<!--([\s\S]*?)-->/)?.[1] ?? '';
  check(license.includes('Tanzil'), 'Tanzil copyright block');
  const suras = [...xml.matchAll(/<sura index="(\d+)" name="([^"]+)">([\s\S]*?)<\/sura>/g)].map((m) => ({
    n: Number(m[1]),
    name: m[2],
    ayat: [...m[3].matchAll(/<aya index="(\d+)" text="([^"]*)"(?: bismillah="([^"]*)")? \/>/g)].map((a) => ({
      n: Number(a[1]),
      text: a[2],
      basmala: a[3] ?? null,
    })),
  }));
  check(suras.length === 114, `114 surahs, got ${suras.length}`);
  check(suras.reduce((s, x) => s + x.ayat.length, 0) === 6236, '6236 ayat');
  suras.forEach((s, i) => {
    check(s.n === i + 1 && s.ayat.every((a, j) => a.n === j + 1 && a.text.length > 0), `surah ${i + 1} order`);
    check(!!s.ayat[0].basmala === (s.n !== 1 && s.n !== 9), `surah ${s.n} basmala`);
  });

  const meta = (await getJson(META)).data;
  const refs = meta.surahs.references;
  check(refs.length === 114 && meta.juzs.references.length === 30, 'metadata counts');
  const surahs = suras.map((s, i) => {
    check(refs[i].numberOfAyahs === s.ayat.length, `surah ${s.n} ayah count`);
    return {
      n: s.n,
      ar: s.name,
      en: refs[i].englishName,
      meaning: refs[i].englishNameTranslation,
      ayahs: s.ayat.length,
      type: refs[i].revelationType === 'Meccan' ? 'meccan' : 'medinan',
    };
  });

  const gaps: string[] = [];
  const queue = [...suras];
  const hashes: string[] = [];
  const worker = async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      const count = s.ayat.length;
      const tr = (await getJson(`${TRANSLATION}/${s.n}`)).result as { aya: string; translation: string; footnotes: string }[];
      check(tr.length === count && tr.every((x, i) => Number(x.aya) === i + 1 && x.translation), `translation ${s.n}`);
      const tafsirAr = await tafsir('ar-tafsir-al-mukhtasar', s.n, count);
      const tafsirEn = await tafsir('en-tafsir-al-mukhtasar', s.n, count);
      check(tafsirAr.every(Boolean), `Arabic tafsir ${s.n}`);
      tafsirEn.forEach((x, i) => x || gaps.push(`${s.n}:${i + 1}`));
      const file = JSON.stringify({
        n: s.n,
        basmala: s.ayat[0].basmala,
        ar: s.ayat.map((a) => a.text),
        en: tr.map((x) => x.translation),
        enNotes: tr.map((x) => x.footnotes ?? ''),
        tafsirAr,
        tafsirEn,
      });
      writeFileSync(join(OUT, 'surahs', `${s.n}.json`), file);
      hashes[s.n - 1] = sha256(file);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));

  gaps.sort((a, b) => Number(a.split(':')[0]) - Number(b.split(':')[0]) || Number(a.split(':')[1]) - Number(b.split(':')[1]));
  check(gaps.join(',') === KNOWN_EN_GAPS, `English tafsir gaps changed: ${gaps.join(',')}`);

  writeFileSync(join(OUT, 'meta.json'), JSON.stringify({ surahs, juz: meta.juzs.references }));
  writeFileSync(join(OUT, 'TANZIL-LICENSE.txt'), license.trim() + '\n');
  const loaders = surahs.map((s) => `  () => require('./surahs/${s.n}.json'),`).join('\n');
  writeFileSync(
    join(OUT, 'index.ts'),
    `/* eslint-disable */\n// Generated by tools/build-content.mts. Do not edit.\nimport type { SurahContent } from '@/features/quran/content';\n\n` +
      `export const SURAH_LOADERS: (() => SurahContent)[] = [\n${loaders}\n];\n`,
  );

  const sourcesPath = join(ROOT, 'content', 'sources.json');
  const sources = JSON.parse(readFileSync(sourcesPath, 'utf8'));
  sources.quran = {
    fetched: new Date().toISOString().slice(0, 10),
    surahFilesSha256: sha256(hashes.join('')),
    items: [
      { name: 'Quran text (Uthmani 1.1)', source: 'Tanzil Project', license: 'CC BY 3.0, verbatim only', url: 'https://tanzil.net' },
      { name: 'English translation (english_rwwad 1.0.21)', source: 'Rowwad Translation Center, QuranEnc.com', url: 'https://quranenc.com' },
      { name: 'Al-Mukhtasar tafsir (Arabic and English)', source: 'Tafsir Center for Quranic Studies, via spa5k/tafsir_api', url: `https://github.com/spa5k/tafsir_api/tree/${TAFSIR_SHA}` },
      { name: 'Surah names and juz boundaries', source: 'AlQuran.cloud', url: 'https://alquran.cloud' },
      { name: 'Quran font', source: 'Amiri Quran', license: 'SIL OFL 1.1', url: 'https://github.com/aliftype/amiri' },
    ],
  };
  writeFileSync(sourcesPath, JSON.stringify(sources, null, 2) + '\n');
  console.log(`ok: 114 surahs, 6236 ayat; english tafsir gaps: ${gaps.join(', ')}`);
}

void main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
