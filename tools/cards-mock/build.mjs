/**
 * Makes dist/ for the cards design page: the app's tree code and the app's own texts, so the page shows what the app says.
 * node tools/tree-mock/build.mjs && node tools/cards-mock/build.mjs
 */
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const root = path.resolve(here, '../..');
const json = (f) => JSON.parse(readFileSync(path.join(root, f), 'utf8'));
mkdirSync(path.join(here, 'dist'), { recursive: true });
copyFileSync(path.join(here, '../tree-mock/dist/engine.js'), path.join(here, 'dist/engine.js'));
copyFileSync(path.join(here, '../tree-mock/render.js'), path.join(here, 'dist/render.js'));

const parts = ['calendar', 'fasting', 'card', 'comeback', 'excusedCard', 'dailyHadith', 'azkar', 'tonight', 'ramadan', 'weekly', 'invite', 'season', 'today', 'prayers', 'tabs', 'backup', 'live', 'travel', 'qada', 'cueWhen', 'hadith', 'onb', 'widget', 'settings'];
const pick = (o) => Object.fromEntries(parts.map((k) => [k, o[k]]));
const duas = json('content/prayer-duas.json');
const azkar = json('content/azkar.json').morning.filter((a) => a.ar);
const heen = readdirSync(path.join(root, 'content/hadith/heen')).filter((f) => f.endsWith('.heen'));
const hadith = heen.flatMap((f) => json(`content/hadith/heen/${f}`)).filter((h) => h.en?.x && h.x.length > 150 && h.x.length < 260 && h.en.x.length < 330 && /smil|gentle|kindness|merciful/i.test(h.en.x))[0];
// The library as the app will show it, from the built index (tools/build-hadeethenc-bundle.mjs).
const idx = json('content/hadith/heen/index.json');
const under = (id) => [id, ...idx.categories.filter((c) => c.parent === id).flatMap((c) => under(c.id))];
const inside = (id) => { const s = new Set(under(id)); return idx.items.filter((i) => i.cats.some((c) => s.has(c))); };
const cat = (id) => { const c = idx.categories.find((x) => x.id === id); return { ar: c.ar, en: c.en, n: inside(id).length }; };
const kids = (id) => idx.categories.filter((c) => c.parent === id).map((c) => c.id);
const bare = (s) => s?.replace(/^\[(.*)\]\.?$/, '$1');
const brief = (i) => ({ ar: i.ar, en: i.en, k: i.k, ken: bare(i.ke), g: i.g, gen: bare(i.ge) });
const all = heen.flatMap((f) => json(`content/hadith/heen/${f}`));
const best = (id, test) => inside(id).filter((i) => i.en && test(i))[0];
const today = best('282', (i) => /رواه مسلم/.test(i.k) && i.ar.length > 45 && i.ar.length < 90);
const day = all.find((h) => h.en && h.g === 'حسن' && /الترمذي/.test(h.k) && h.x.length > 70 && h.x.length < 170 && h.en.x.length < 260 && inside('5').some((i) => i.id === h.i));
const dayCat = idx.items.find((i) => i.id === day.i).cats.map(cat)[0];
const lib = {
  todayCat: cat('282'), today: brief(today), worship: kids('121').map(cat), top: kids(null).map((id) => ({ ...cat(id), sub: kids(id).map(cat).sort((a, b) => b.n - a.n).slice(0, 3) })),
  fiqh: cat('4'), chapter: cat('137'), chapters: kids('137').map(cat), sub: cat('513'), list: inside('513').slice(0, 6).map(brief),
  daily: { x: day.x, xen: day.en.x, k: day.k, ken: bare(day.en.k), g: day.g, gen: bare(day.en.g) }, dailyCat: dayCat,
};
const surah = json('content/quran/surahs/112.json');
writeFileSync(
  path.join(here, 'dist/texts.js'),
  `window.X = ${JSON.stringify({ ar: pick(json('src/i18n/ar.json')), en: pick(json('src/i18n/en.json')), adhan: duas.afterAdhan, dua: duas.inPrayer[0], wudu: duas.wudu, azkar, lib, occ: json('content/dua-occasions.json').occasions.filter((o) => !o.azkar).slice(0, 5), hadith: { ar: [hadith.x, hadith.k, hadith.g], en: [hadith.en.x, hadith.en.k, hadith.en.g] }, surah: { basmala: surah.basmala, ar: surah.ar, en: surah.en } }, null, 1)};\n`,
);
console.log(hadith.x, '\n', hadith.en.x, '\n', surah.basmala, surah.ar);
