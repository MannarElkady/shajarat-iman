/**
 * Writes the drawings of src/features/rewards/living/pictures.ts for the Android cards, notifications and widgets,
 * so nothing is drawn twice: node tools/tree-mock/build.mjs && node tools/art-export/build.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const Tree = new Function(`${readFileSync(path.join(root, 'tools/tree-mock/dist/engine.js'), 'utf8')};return Tree;`)();
const P = Tree.Pictures;

const arts = {};
const add = (name, w, h, shapes) => {
  Tree.setScheme('light');
  const day = Tree.forDawn(shapes);
  Tree.setScheme('night');
  arts[name] = { w, h, night: shapes, day };
};
for (const kind of [0, 1, 2]) add(`card${kind}`, 366, 118, P.cardBranch(kind));
for (const kind of ['wilted', 'bud', 'back', 'new', 'sunnah']) add(`mark_${kind}`, 48, 48, P.mark(kind));
add('dayWood', 300, 74, P.dayWood());
for (const rtl of [true, false])
  for (let i = 0; i < 5; i++) for (const s of ['on', 'now', 'qada', 'up']) add(`day_${s}_${i}_${rtl ? 'r' : 'l'}`, 300, 74, P.dayMark(i, s, rtl));

writeFileSync(path.join(root, 'modules/prayer-overlay/android/src/main/assets/art.json'), JSON.stringify(arts));
