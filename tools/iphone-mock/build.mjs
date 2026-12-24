/**
 * Makes dist/ for the iPhone page from the approved cards page: its card kit, style, tree and texts, so both show the same cards.
 * node tools/tree-mock/build.mjs && node tools/cards-mock/build.mjs && node tools/iphone-mock/build.mjs
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const cards = path.join(here, '../cards-mock');
mkdirSync(path.join(here, 'dist'), { recursive: true });
for (const f of ['engine.js', 'render.js', 'texts.js']) copyFileSync(path.join(cards, 'dist', f), path.join(here, 'dist', f));
copyFileSync(path.join(cards, 'style.css'), path.join(here, 'dist/cards.css'));
const src = readFileSync(path.join(cards, 'page.js'), 'utf8').replaceAll('\r\n', '\n');
const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const kit = cut('/* global', 'function draw() {') + cut('/** The live tree', "document.addEventListener('click'");
writeFileSync(path.join(here, 'dist/page.js'), `${kit}\n${readFileSync(path.join(here, 'page.js'), 'utf8')}\n}\n`);
