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

const parts = ['card', 'comeback', 'excusedCard', 'dailyHadith', 'azkar', 'tonight', 'ramadan', 'weekly', 'invite', 'season', 'today', 'prayers', 'tabs', 'backup', 'live', 'travel', 'qada', 'cueWhen', 'onb', 'widget'];
const pick = (o) => Object.fromEntries(parts.map((k) => [k, o[k]]));
const duas = json('content/prayer-duas.json');
const azkar = json('content/azkar.json').morning.filter((a) => a.ar);
const heen = readdirSync(path.join(root, 'content/hadith/heen')).filter((f) => f.endsWith('.heen'));
const hadith = heen.flatMap((f) => json(`content/hadith/heen/${f}`)).filter((h) => h.en?.x && h.x.length > 150 && h.x.length < 260 && h.en.x.length < 330 && /smil|gentle|kindness|merciful/i.test(h.en.x))[0];
const surah = json('content/quran/surahs/112.json');
writeFileSync(
  path.join(here, 'dist/texts.js'),
  `window.X = ${JSON.stringify({ ar: pick(json('src/i18n/ar.json')), en: pick(json('src/i18n/en.json')), adhan: duas.afterAdhan, dua: duas.inPrayer[0], wudu: duas.wudu, azkar, hadith: { ar: [hadith.x, hadith.k, hadith.g], en: [hadith.en.x, hadith.en.k, hadith.en.g] }, surah: { basmala: surah.basmala, ar: surah.ar, en: surah.en } }, null, 1)};\n`,
);
console.log(hadith.x, '\n', hadith.en.x, '\n', surah.basmala, surah.ar);
