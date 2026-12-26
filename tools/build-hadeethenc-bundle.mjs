/**
 * Builds the bundled hadith library from the owner's two HadeethEnc.com downloads (.xlsx, Arabic + English):
 *
 *   node tools/build-hadeethenc-bundle.mjs [ar.xlsx] [en.xlsx]
 *
 * Every hadith in the files goes in (owner, 2026-12-25), word for word, each with its own source and grade. Topics are the
 * encyclopedia's own classification (tools/fetch-hadeethenc-categories.mjs), not a keyword search. Writes:
 *   content/hadith/heen/index.json     {meta, categories:[{id,ar,en,parent}], items:[{id,ar,en,cats,c,k,g,ke,ge,w}]}
 *   content/hadith/heen/h<N>.heen      JSON array of records (40 per file), read when needed by src/features/hadith/heen.ts
 *   src/features/hadith/heenFiles.ts   the static require list Metro needs
 * Small levels are folded into the one above, so nobody opens a chapter to find one hadith in it.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DL = path.join(os.homedir(), 'Downloads');
const AR = process.argv[2] ?? path.join(DL, 'HadeethEnc.com_ar-v1.9.0.xlsx');
const EN = process.argv[3] ?? path.join(DL, 'HadeethEnc.com_en-v1.25.0.xlsx');
const OUT = path.join(ROOT, 'content/hadith/heen');
const CHUNK = 40;
/** A level needs this many hadith to stand alone, and its parent this many before it is split at all. */
const KEEP = 5;
const SPLIT = 25;

// ---------- the .xlsx files (a zip of XML) ----------
function unzip(file) {
  const b = fs.readFileSync(file);
  let end = b.length - 22;
  while (b.readUInt32LE(end) !== 0x06054b50) end--;
  const out = {};
  for (let i = 0, o = b.readUInt32LE(end + 16); i < b.readUInt16LE(end + 10); i++) {
    const [name, extra, note] = [28, 30, 32].map((k) => b.readUInt16LE(o + k));
    const at = b.readUInt32LE(o + 42);
    const start = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
    const raw = b.subarray(start, start + b.readUInt32LE(o + 20));
    const packed = b.readUInt16LE(o + 10) !== 0;
    out[b.toString('utf8', o + 46, o + 46 + name)] = () => (packed ? zlib.inflateRawSync(raw) : raw).toString('utf8');
    o += 46 + name + extra + note;
  }
  return out;
}
const MARKS = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
const plain = (s) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|quot|apos|amp));/gi, (_, h, d, n) => (n ? MARKS[n] : String.fromCodePoint(parseInt(h ?? d, h ? 16 : 10))));
const words = (xml) => plain([...xml.matchAll(/<t(?: [^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));

function load(file) {
  const z = unzip(file);
  const shared = [...z['xl/sharedStrings.xml']().matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => words(m[1]));
  const rows = [...z['xl/worksheets/sheet1.xml']().matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map((r) =>
    Object.fromEntries(
      [...r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(([, col, attr, body = '']) => {
        const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
        return [col, /t="s"/.test(attr) ? shared[Number(v)] : v === undefined ? words(body) : plain(v)];
      }),
    ),
  );
  const [, updated, version] = /Last update: (.*?) \(v([\d.]+)\)/.exec(rows[0].A);
  const head = Object.entries(rows[1]).map(([c, n]) => [c, n.trim()]);
  const data = rows.slice(2).map((r) => Object.fromEntries(head.map(([c, n]) => [n, r[c] ?? '']))).filter((r) => /^\d+$/.test(r.id));
  return { meta: { version, updated }, data };
}
const lines = (s) => s.replace(/\r/g, '').split('\n').map((x) => x.trim()).filter((x) => x && x !== '...');

const ar = load(AR);
const en = load(EN);
const english = new Map(en.data.map((r) => [r.id, r]));
const all = ar.data.sort((a, b) => a.id - b.id);

// ---------- the classification ----------
const cache = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', f), 'utf8'));
const cats = cache('hadeethenc-cache/categories.json');
const lists = cache('hadeethenc-cache/cat-ids.json');
const own = cache('hadith-categories.json');
const enName = new Map(cats.en.map((c) => [String(c.id), c.title.trim()]));
const known = new Set(all.map((r) => r.id));
const node = new Map(cats.ar.map((c) => [String(c.id), { id: String(c.id), ar: c.title.trim(), en: enName.get(String(c.id)) || own.english[c.id] || '', parent: c.parent_id == null ? null : String(c.parent_id), has: new Set((lists[c.id] ?? []).map(String).filter((h) => known.has(h))) }]));
for (const [h, list] of Object.entries(own.placed)) for (let c of list) for (; c; c = node.get(c).parent) node.get(c).has.add(h);
const kids = (id) => [...node.values()].filter((n) => n.parent === id);
// A parent holds at least what its children hold.
const fill = (n) => { for (const k of kids(n.id)) { fill(k); for (const h of k.has) n.has.add(h); } };
const top = kids(null);
top.forEach(fill);
/** What stays: a chapter that is big enough, under a parent that is big enough, and not the only one there. */
const kept = [];
const walk = (n) => {
  kept.push(n);
  const next = n.has.size >= SPLIT ? kids(n.id).filter((k) => k.has.size >= KEEP) : [];
  if (next.length > 1) next.forEach(walk);
};
top.forEach(walk);
const stays = new Set(kept.map((n) => n.id));
const catsOf = (h) => kept.filter((n) => n.has.has(h) && !kids(n.id).some((k) => stays.has(k.id) && k.has.has(h))).map((n) => n.id);

// ---------- never «حديث اليوم» ----------
// The hadith of the day appears unasked, also to children (owner, 2026-12-26): nothing weak, and nothing about intimacy,
// adultery or menstruation. Those stay in their chapters for whoever looks. Deliberately generous: the pool is thousands.
const ADULT_CHAPTERS = ['224', '440', '581', '197', '195'].filter((c) => stays.has(c)).flatMap((c) => [...node.get(c).has]);
const bareArabic = (s) => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '');
const ADULT = /جماع|جامع(?!ة)(?!\S)|يجامع|جامعها|جامعت|الزنا|زنى|زنا |زنيت|يزني|زانية|زانٍ|فرجه|فرجها|الفرج|وطئ|يطأ|احتلم|المني|منيا|حيض|حاض|استحاض|نفاس|النفساء|شهوة|شهوته|شهوتها|عسيلت|ختانان|الختان|لوط|دبر(?:ها)? (?:المرأة|امرأت)|في دبرها|أتى امرأت|يأتي امرأت|أتى أهله|يأتي أهله|غشيها|يغشى|يباشر|تباشر|عورة|عورته|ذكره|الذكر والأنثيين|المذي|مذاء|الودي|البغي|بغايا|مهر البغي|سفاح|المتعة|الخصاء|نختصي|المخنث|عاهر|جنابة|وهو جنب|أغتسل أنا|يضاجع/;
const adult = new Set(ADULT_CHAPTERS);
for (const r of all) if (ADULT.test(bareArabic(r.hadith_text))) adult.add(r.id);

// ---------- the files ----------
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.heen')) fs.rmSync(path.join(OUT, f));
const items = [];
let count = 0;
for (let n = 0; n < all.length; n += CHUNK, count++) {
  const part = all.slice(n, n + CHUNK).map((r) => {
    const rec = { i: r.id, t: r.title.trim(), x: r.hadith_text.trim(), e: r.explanation.trim(), b: lines(r.benefits), w: lines(r.word_meanings), g: r.grade.trim(), k: r.takhrij.trim(), u: r.link.trim() };
    const e = english.get(r.id);
    if (e?.hadith_text.trim()) rec.en = { t: e.title.trim(), x: e.hadith_text.trim(), e: e.explanation.trim(), b: lines(e.benefits), g: e.grade.trim(), k: e.takhrij.trim() };
    const item = { id: r.id, ar: rec.t, en: rec.en?.t ?? '', cats: catsOf(r.id), c: count, k: rec.k, g: rec.g };
    if (rec.en) Object.assign(item, { ke: rec.en.k, ge: rec.en.g });
    if (/ضعيف|موضوع|منكر|شاذ|لا يصح|لا أصل/.test(rec.g) || adult.has(r.id)) item.d = 1; // never «حديث اليوم»
    items.push(item);
    return rec;
  });
  fs.writeFileSync(path.join(OUT, `h${count}.heen`), JSON.stringify(part));
}
const categories = kept.map(({ id, ar: a, en: e, parent }) => ({ id, ar: a, en: e, parent }));
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ meta: { ar: ar.meta, en: en.meta, source: 'https://hadeethenc.com', chunk: CHUNK }, categories, items }));
const files = Array.from({ length: count }, (_, i) => `  require('../../../content/hadith/heen/h${i}.heen'),\n`).join('');
fs.writeFileSync(path.join(ROOT, 'src/features/hadith/heenFiles.ts'), `// Generated by tools/build-hadeethenc-bundle.mjs — do not edit.\n/* eslint-disable @typescript-eslint/no-require-imports */\nexport const HEEN_FILES: number[] = [\n${files}];\n`);

const lost = items.filter((i) => !i.cats.length);
const noEn = categories.filter((c) => !c.en);
console.log(`${items.length} hadith, ${items.filter((i) => i.en).length} with English, ${count} files, ${categories.length} categories, ${items.filter((i) => i.d).length} never the hadith of the day`);
if (lost.length) console.log('NO CATEGORY:', lost.map((i) => `${i.id} ${i.ar}`).join('\n  '));
if (noEn.length) console.log('NO ENGLISH NAME:', noEn.map((c) => `${c.id} ${c.ar}`).join('\n  '));
