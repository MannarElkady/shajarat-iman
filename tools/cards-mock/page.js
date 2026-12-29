/* global Tree, Picture, X */
{
const $ = (id) => document.getElementById(id);
const S = { light: 0, en: 0, big: 0, dua: 1, kind: 'adhan', done: null, card: 'reask', perm: 1, why: null, span: null, lang: 'ar' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const L = () => (S.en ? 'en' : 'ar');
const num = (s) => (S.en ? String(s) : String(s).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]));
/** An app text: tx('card.title', { prayer }) */
const tx = (k, v = {}) => { let s = k.split('.').reduce((o, p) => o[p], X[L()]) ?? ''; for (const i in v) s = s.replaceAll(`{{${i}}}`, v[i]); return s; };
/** A new text, written here first. */
const nw = (ar, en) => (S.en ? en : ar);
const P = (p) => tx(`prayers.${p}`);

// Colours are the app's night values; the dawn ones come from the same rule as src/ui/theme.ts (toLight).
function dawn(hex, a = 1) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, e = mx - mn;
  const s = e ? (l > 0.5 ? e / (2 - mx - mn) : e / (mx + mn)) : 0;
  const h = !e ? 0 : 60 * (mx === r ? (g - b) / e + (g < b ? 6 : 0) : mx === g ? (b - r) / e + 2 : (r - g) / e + 4);
  if (l < 0.16) return `rgba(244,241,232,${a})`;
  if (h >= 28 && h <= 58 && s > 0.35 && l > 0.45) return `hsla(36,75%,${100 * Math.max(0.2, 0.6 - l * 0.5)}%,${a})`;
  if (s < 0.22 || l < 0.28) return `hsla(151,12%,${100 * Math.max(0.1, 0.98 - l * 1.05)}%,${a})`;
  return `hsla(${h},${s * 95}%,${100 * (l > 0.6 ? Math.max(0.26, l - 0.46) : l * 0.8)}%,${a})`;
}
const night = (hex, a = 1) => hex + Math.round(a * 255).toString(16).padStart(2, '0');
function colours() {
  const c = S.light ? dawn : night, lit = S.light;
  const v = {
    page: lit ? '#EFEBDD' : '#071512', ground: lit ? 'linear-gradient(#F6EAD2,#F4F1E8 45%,#E7EFE6)' : 'linear-gradient(#061114,#0A1817 45%,#0D1511)',
    ink: c('#EDEBE3'), strong: c('#F6F3EA'), mut: c('#C3CEC8'), gold: c('#F0CF85'), leaf: c('#9BE3B8'), rose: lit ? '#A04F44' : '#F4B6A8',
    goldT: lit ? '#6D4A0F' : '#F0CF85', goldB: lit ? 'linear-gradient(#855B14,#6D4A0F)' : 'linear-gradient(#F4D892,#D9A94E)', onGold: lit ? '#FFFDF7' : '#14201B',
    gold1: c('#F0CF85', 0.1), gold4: c('#E2BD6B', 0.42), gold6: c('#F0CF85', 0.6), line: c('#A9B5AE', 0.2), line2: c('#A9B5AE', 0.38),
    card: lit ? '#FBF8EF' : 'linear-gradient(#10201B,#0B1613)', cardWarm: lit ? 'linear-gradient(#F7E8C4,#FBF8EF 45%)' : 'linear-gradient(#383420,#10201B 50%,#0B1613)',
    cardS: lit ? '#FBF8EFF2' : '#12221CF2', cardHot: lit ? '#F8EED4' : '#28311F', soft: c('#FFFFFF', 0.045), glass: lit ? '#E6EDE4' : '#24392F', pill: lit ? '#FBF8EFE8' : '#0E1C18E8',
    med: lit ? 'radial-gradient(circle at 35% 30%,#F2E6C6,#E0CE9E)' : 'radial-gradient(circle at 35% 30%,#3B6A55,#1E3A30)', medR: lit ? '#F2DCD4' : '#4A2F30',
    edge: lit ? '#B9B49E' : '#2A4038', scrim: lit ? 'linear-gradient(#322A1C8c,#5A461E99)' : 'linear-gradient(#050C0Ab8,#281E088c)', otherB: lit ? '#FFFFFF' : '#1B1D22', otherL: lit ? '#E2E4E8' : '#34373F', fs: S.big ? 1.3 : 1,
  };
  for (const k in v) document.documentElement.style.setProperty(`--${k}`, v[k]);
  document.documentElement.classList.toggle('lit', !!lit);
}

const IC = {
  dawn: 'M3 19h18M7 19a5 5 0 0 1 10 0M12 10V4M9 6.5 12 3.5l3 3M4 13l1.5 1M20 13l-1.5 1', dusk: 'M3 19h18M7 19a5 5 0 0 1 10 0M12 3.5V10M9 7l3 3 3-3M4 13l1.5 1M20 13l-1.5 1', noon: 'M3 21h18M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 2.5V4M3.5 12H5M19 12h1.5M6 6l1 1M18 6l-1 1',
  speaker: 'M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13', clock: 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18M12 7v5l3 2', down: 'm6 9 6 6 6-6', go: 'm15 6-6 6 6 6', x: 'M7 7l10 10M17 7 7 17',
  book: 'M2 5c3-1.5 6-1.5 10 1 4-2.5 7-2.5 10-1v14c-3-1.5-6-1.5-10 1-4-2.5-7-2.5-10-1zM12 6v14', moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', hadith: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6M9 11h4',
  lotus: 'M12 4.5c2.1 2.2 3.1 4.6 3.1 7.1 0 2.6-1.3 4.6-3.1 5.9-1.8-1.3-3.1-3.3-3.1-5.9 0-2.5 1-4.9 3.1-7.1zM8.9 9.6C6.2 9.8 4.3 11.6 4 14.3c1.7 2.4 4.7 3.4 8 3.2M15.1 9.6c2.7.2 4.6 2 4.9 4.7-1.7 2.4-4.7 3.4-8 3.2M5 20.5h14',
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8', leaf: 'M5 19c8 0 14-6 14-14-8 0-14 6-14 14zM5 19l7-7', check: 'M20 6 9 17l-5-5',
  alert: 'M12 4 2.8 20h18.4zM12 10v4.5M12 17.3v.1', food: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2.5 1.5-3.5 4.5-3.5 8H17',
  pulse: 'M12 20.5C5 15.5 2.5 12 2.5 8.5a4.7 4.7 0 0 1 9.5-1.6 4.7 4.7 0 0 1 9.5 1.6c0 3.5-2.5 7-9.5 12zM6 11.5h3l1.5-3 2.5 5 1.5-2H18', dots: 'M5 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M17 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0', cane: 'M10 21V7.5a4 4 0 0 1 8 0V9',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20', back: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5', plane: 'M2 16l20-8-6 13-3-6zM13 15l9-7', lantern: 'M12 2v3M8 5h8l-1.5 2.5h-5zM7.5 7.5h9v9.5L12 21l-4.5-4zM12 10v6', save: 'M12 3v11M7.5 10 12 14.5 16.5 10M4 16v4h16v-4', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  wifi: 'M3 9a14 14 0 0 1 18 0M6.5 13a9 9 0 0 1 11 0M12 18h.01M4 4l16 16', battery: 'M3 8h15v8H3zM21 11v2M6 11v2M9 11v2', phone: 'M7 2.5h10v19H7zM11 18.5h2', path: 'M3.5 20.5C8 18.5 6 13.5 11 12.2s6-4.2 8.5-7.7', orchard: 'M12 11.5V20M6 16v4M18 16v4M3 20h18M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M6 11a2.5 2.5 0 1 0 0 5M18 11a2.5 2.5 0 1 1 0 5',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8', sprout: 'M12 21v-9M12 12C7 12 5 9 5 5c5 0 7 3 7 7zM12 15c4 0 6-2 6-6-4 0-6 2-6 6z', season: 'M12 21v-8M12 13c-3-1-4-4-3-7 1 1 2 1 3-2 1 3 2 3 3 2 1 3 0 6-3 7zM5 21h14',
};
const ico = (n, s = 22, cls = '') => `<svg class="${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

/** The branch of every card, as in Art.kt. */
let ids = 0;
function branch(kind = 0) {
  const id = `b${ids++}`;
  const leaf = (x, y, r, f) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0C5-7 15-8 22 0 15 8 5 7 0 0Z" fill="${f}"/><path d="M1 0H19" stroke="#D8F5E4" stroke-opacity=".4" stroke-width=".7"/></g>`;
  const fl = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><circle r="14" fill="url(#${id}r)"/>${[0, 72, 144, 216, 288].map((d) => `<ellipse cy="-5" rx="3.4" ry="5" fill="#FFE2D6" stroke="#E9A9B8" stroke-width=".3" transform="rotate(${d})"/>`).join('')}<circle r="2.2" fill="#F0CF85"/></g>`;
  const fly = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 5}" fill="url(#${id}f)"/><circle cx="${x}" cy="${y}" r="${r}" fill="#FFF3C4"/>`;
  return `<svg viewBox="0 0 366 118" preserveAspectRatio="xMaxYMin slice" aria-hidden="true"><defs><radialGradient id="${id}r"><stop stop-color="#F7C8B8" stop-opacity=".7"/><stop offset="1" stop-color="#F7C8B8" stop-opacity="0"/></radialGradient><radialGradient id="${id}f"><stop stop-color="${S.light ? '#D9962E' : '#FFE7A8'}" stop-opacity=".75"/><stop offset="1" stop-color="#FFE7A8" stop-opacity="0"/></radialGradient><radialGradient id="${id}w" cx=".72" cy=".1" r=".85"><stop stop-color="${kind === 1 ? '#F0CF85' : '#9BE3B8'}" stop-opacity="${kind ? 0.33 : 0.22}"/><stop offset="1" stop-color="#9BE3B8" stop-opacity="0"/></radialGradient><linearGradient id="${id}m" x2="0" y2="1"><stop offset=".34" stop-color="#fff"/><stop offset=".6" stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${id}k"><rect width="366" height="118" fill="url(#${id}m)"/></mask></defs><g mask="url(#${id}k)"><rect width="366" height="118" fill="url(#${id}w)"/><g transform="translate(0 14)" fill="none" stroke-linecap="round"><path d="M366 10C310 14 270 30 230 22 200 16 175 28 150 40 120 52 90 66 50 70" stroke="#7A6546" stroke-width="4.4"/><path d="M366 10C310 14 270 30 230 22" stroke="#A8884F" stroke-opacity=".55" stroke-width="1.4"/><path d="M262 26C252 40 248 52 236 60" stroke="#6B583D" stroke-width="2.2"/><path d="M176 30C172 18 176 10 188 4" stroke="#6B583D" stroke-width="1.8"/>${[[340, 12, 160], [320, 16, -150], [296, 22, 170], [205, 20, 200], [178, 30, -160], [110, 56, 190], [76, 64, -165]].map(([x, y, r]) => leaf(x, y, r, x % 2 ? '#3E8A66' : '#2E6B4F')).join('')}${[[280, 28, 110], [246, 48, 130], [230, 18, -120], [160, 40, 150], [188, 4, -70], [134, 50, -140]].map(([x, y, r]) => leaf(x, y, r, '#7CC9A0')).join('')}${fl(252, 34, 1)}${fl(158, 48, 0.75)}${kind === 2 ? `<circle cx="120" cy="40" r="20" fill="url(#${id}f)"/><g transform="translate(108 46) rotate(-35)"><path d="M0 0C6-9 20-10 30 0 20 10 6 9 0 0Z" fill="${S.light ? '#4FA57C' : '#C9F2D9'}"/><path d="M1 0H27" stroke="#D9A94E"/></g>` : ''}${fly(120, 22, 1.8)}${fly(92, 40, 1.4)}${fly(210, 56, 1.6)}${fly(330, 44, 1.4)}${fly(40, 30, 1.5)}</g></g></svg>`;
}

// ------------------------------------------------------------------ the prayer card
const med = (n, rose) => `<div class="med ${rose ? 'rose' : ''}">${ico(n, 24)}</div>`;
const head = (icon, small, big, end = '', rose) => `<header>${med(icon, rose)}<div class="tt"><small>${esc(small)}</small><strong>${esc(big)}</strong></div>${end}</header>`;
const gold = (s, check, go = '') => `<button class="gold" ${go}>${check ? ico('check', 20) : ''}${esc(s.replace('✓', '').trim())}</button>`;
const glass = (s, go = '') => `<button class="glass" ${go}>${esc(s)}</button>`;
const fold = (title, text, meta, open) => `<details class="box" ${open ? 'open' : ''}><summary>${esc(title)}${ico('down', 18)}</summary><p class="txt">${esc(text)}</p><p class="fine">${esc(meta)}</p></details>`;
const DUA = {
  adhan: () => [tx('card.duaLabel'), X.adhan[L()], X.adhan.source[L()]],
  prayer: () => [tx('card.prayerDuaTitle'), X.dua[L()], `${X.dua.where[L()]} · ${X.dua.source[L()]}`],
  wudu: () => [tx('card.wuduTitle'), X.wudu[L()], `${X.wudu.where[L()]} · ${X.wudu.source[L()]}`],
};
/** The duas of a card, the one that fits the moment first. S.dua: 0 folded rows, 1 one open dua with tabs, 2 that one dua only (none while the adhan plays). */
function duas(names, o = {}) {
  const list = names.map((n) => DUA[n]());
  if (S.dua === 0) return list.map((d, i) => fold(...d, o.open && !i)).join('');
  const text = ([t, s, m], i, label) => `<div class="dua" ${i ? 'inert' : ''}>${label ? `<b class="g">${esc(t)}</b>` : ''}<p class="txt">${esc(s)}</p><p class="fine">${esc(m)}</p></div>`;
  if (S.dua === 2) return o.playing ? '' : text(list[0], 0, true);
  if (list.length < 2) return text(list[0], 0, true);
  return `<div class="duas"><div class="tabs2" role="group">${list.map((d, i) => `<button data-tab="${i}" aria-pressed="${!i}">${esc(d[0])}</button>`).join('')}</div><div class="pile">${list.map((d, i) => text(d, i)).join('')}</div></div>`;
}
const strip = () => `<div class="strip all"><span>${esc(tx('card.makeUpOne', { prayer: P('fajr') }))}</span><button>${esc(tx('card.makeUpOpen'))}</button></div>`;
/** The branch of every card: the new drawing. */
const newBranch = (k = 0) => pic(366, 118, ['cardBranch', k], S.en ? 'transform:scaleX(-1)' : '');
const card = (h, body, foot, o = {}) => `<article class="pc ${o.cls || ''}" dir="${S.en ? 'ltr' : 'rtl'}"><div class="art">${newBranch(o.kind)}</div>${h}<div class="body">${body}</div><footer>${foot}</footer></article>`;
const asr = () => ({ prayer: P('asr') });
const PRAYED = 'data-act="done"', QADA = 'data-act="qada"';

const KINDS = {
  adhan: ['الأذان يُسمع', 'زرّ «إيقاف» في العنوان. في «دعاء واحد» لا يظهر الدعاء حتى ينتهي الأذان.', () => card(head('speaker', tx('card.eyebrowAdhan'), tx('card.title', asr()), `<button class="stop">${esc(tx('card.stop'))}</button>`), `<div class="track"><i></i></div><p class="txt">${esc(tx('card.repeatLine'))}</p>${duas(['adhan', 'prayer', 'wudu'], { playing: 1 })}`, gold(tx('card.prayNow')) + glass(tx('card.laterAdhan')) + strip(), { cls: 'play' })],
  quiet: ['الأذان الصامت', 'البطاقة نفسها بلا صوت: دعاء بعد الأذان أولًا لأن الأذان انتهى.', () => card(head('speaker', tx('card.eyebrowAdhan'), tx('card.title', asr())), `<p class="fine">${esc(tx('card.anchorLine', { when: tx('cueWhen.lunch'), ...asr() }))}</p>${duas(['adhan', 'prayer', 'wudu'], { open: 1 })}`, gold(tx('card.prayNow')) + glass(tx('card.laterAdhan')))],
  reask: ['تذكير', 'أقصر بطاقة: سؤال وزرّان.', () => card(head('speaker', tx('card.eyebrowReask'), tx('card.title', asr())), duas(['prayer', 'wudu']), gold(tx('card.prayed'), 1, PRAYED) + glass(tx('card.later')))],
  followup: ['قبل نهاية الوقت', 'الخيار الثالث «سأقضيها لاحقًا» سطر ذهبي تحت الزرّين.', () => card(head('sprout', tx('card.followSub', { time: num('0:30') }), tx('card.followTitle', asr())), `<p class="fine">${esc(tx('card.anchorLine', { when: tx('cueWhen.lunch'), ...asr() }))}</p>${duas(['wudu'])}`, gold(tx('card.prayed'), 1, PRAYED) + glass(tx('card.later')) + `<button class="link all" ${QADA}>${esc(tx('card.qada'))}</button>`)],
  anchor: ['موعد خطتك', 'تذكير بالموعد الذي اختاره الشخص بنفسه.', () => card(head('clock', tx('card.anchorEyebrow', { time: S.en ? '3:30 pm' : '٣:٣٠ م' }), tx('card.anchorTitle', asr())), `<p class="txt">${esc(tx('card.anchorPre', asr()))}<span class="g">${esc(tx('cueWhen.lunch'))}</span>${esc(tx('card.anchorPost'))}</p>${duas(['wudu'])}<p class="fine">${esc(tx('card.anchorSoundNote', { n: num(3) }))}</p>`, gold(tx('card.prayed'), 1, PRAYED) + glass(tx('card.later')))],
  comeback: ['فرصة العودة', 'بعد صلاة فائتة: ضوء ذهبي وكلمة لطيفة.', () => card(head('sprout', tx('comeback.eyebrow'), tx('comeback.title', asr())), `<p class="txt">${esc(tx('comeback.body', asr()))}</p>${duas(['wudu'])}<p class="fine">${esc(tx('comeback.footer'))}</p>`, gold(tx('card.prayed'), 1, PRAYED) + glass(tx('card.later')) + strip(), { cls: 'warm', kind: 1 })],
  done: ['بعد الإجابة', 'الورقة تتفتّح، و«تراجع» مع عدّاد. زرّ ✕ يغلق البطاقة فورًا وتبقى الإجابة مسجّلة. تدوير الهاتف لا يعيد العدّاد ولا يغيّر الإجابة.', () => card(head('leaf', tx('card.doneSub'), tx('card.doneTitle', { prayer: P('isha') }), `<button class="undo" data-act="undo"><b>${num(8)}</b>${esc(tx('card.undo'))}</button>${shut()}`), `<p class="fine">${esc(tx('card.undoHint', { when: nw('١٠ ثوانٍ', '10 seconds') }))}</p><div class="box sp" style="gap:12px;justify-content:start">${med('book')}<div class="tt"><b>${esc(tx('card.storyReady'))}</b><p class="fine">${esc(nw('أصحاب الفيل · ٥ آيات', 'The People of the Elephant · 5 ayat'))}</p></div></div>`, `<div class="all" style="display:grid">${gold(tx('card.storyRead'))}</div>`, { kind: 2 })],
  azkar: ['الأذكار', 'اضغط الذكر لتعدّه. القائمة تتحرك والأزرار ثابتة.', () => card(head('sun', tx('azkar.morning'), tx('azkar.morningTitle')), X.azkar.slice(1, 4).map((z) => `<button class="box zk" data-n="${z.repeat}"><span class="beads"><em style="font-style:normal">${num('0')}/${num(z.repeat)}</em>${'<i></i>'.repeat(Math.min(z.repeat, 10))}</span><span class="txt">${esc(z[L()])}</span><span class="fine">${esc(z.src[L()])}</span></button>`).join(''), gold(tx('azkar.read')) + glass(tx('azkar.later')))],
  hadith: ['حديث اليوم', 'بلا صوت. إن طال الحديث تحرّك وحده.', () => card(head('hadith', tx('dailyHadith.sub').split(/[،,]/)[0], tx('dailyHadith.title')), `<div class="box"><p class="txt">${esc(X.hadith[L()][0].trim())}</p><p class="fine">${esc(X.hadith[L()].slice(1).join(' · '))}</p></div><p class="fine">${esc(tx('dailyHadith.note'))}</p>`, gold(tx('dailyHadith.read')) + glass(tx('dailyHadith.ok')))],
  excused: ['أيام العذر', 'سؤال هادئ مرة في اليوم.', () => card(head('lotus', tx('excusedCard.eyebrow'), tx('excusedCard.title'), '', 1), `<p class="txt">${esc(tx('excusedCard.body'))}</p><p class="fine">${esc(tx('excusedCard.note'))}</p>`, gold(tx('excusedCard.yes')) + glass(tx('excusedCard.no')))],
};
/** Closes the answered card at once; the answer stays. */
const shut = () => `<button class="shut" data-act="shut" aria-label="${nw('إغلاق', 'Close')}">${ico('x', 20)}</button>`;
const doneCard = (qada) => card(head(qada ? 'sprout' : 'leaf', tx(qada ? 'card.qadaDoneSub' : 'card.doneSub'), qada ? tx('card.qadaDoneTitle') : tx('card.doneTitle', asr()), `<button class="undo" data-act="undo"><b>${num(10)}</b>${esc(tx('card.undo'))}</button>${shut()}`), `<p class="fine">${esc(tx('card.undoHint', { when: nw('١٠ ثوانٍ', '10 seconds') }))}</p>`, '', { kind: qada ? 0 : 2 });
const cardNow = () => (S.done === 'shut' ? '' : S.done ? doneCard(S.done === 'qada') : KINDS[S.kind][2]());

// ------------------------------------------------------------------ frames
const dir = () => (S.en ? 'ltr' : 'rtl');
const bars = '<div class="stat"><span>2:41</span><span>▮▮▮ 86%</span></div>';
const dev = (inner, o = {}) => `<div class="fit" data-w="${o.land ? 844 : 390}"><div class="dev ${o.land ? 'land' : ''} ${o.ios ? 'ios' : ''} ${o.cls || ''}" dir="${dir()}">${o.part ? '' : (o.nobar ? '' : bars) + '<div class="cam"></div><div class="home"></div>'}${inner}</div></div>`;
const fig = (title, note, inner) => `<figure>${inner}<figcaption><b>${title}</b>${note}</figcaption></figure>`;
const other = `<div class="other">${[100, 92, 96, 88, 60, 95, 90, 97, 70, 93, 86].map((w) => `<i style="width:${w}%"></i>`).join('')}</div>`;

const AT = { fajr: [327, 358, '5:04', 'ok'], dhuhr: [195, 130, '11:53', 'ok'], asr: [74, 215, '', 'now'], maghrib: [60, 344, '5:02', ''], isha: [136, 454, '6:25', ''] };
const scene = (style) => `<div class="scene" style="${style}"><canvas class="tree" style="inset:0;width:390px;height:600px"></canvas>${Object.entries(AT).map(([p, [x, y, t, s]]) => `<div class="pill ${s}" style="left:${S.en ? 390 - x : x}px;top:${y}px"><span>${P(p)}</span><small>${s === 'now' ? tx('today.now') : num(t)}</small></div>`).join('')}<div class="pill cd" style="top:264px;${S.en ? 'right' : 'left'}:18px"><span dir="ltr">${num('2:21:09')}</span><small>${esc(tx('today.until', { prayer: P('maghrib') }))}</small></div></div>`;
const dateGear = () => `<div class="sp"><div class="date"><i class="moon"></i><div><b>${nw('١٣ رجب', '13 Rajab')}</b><small>${nw('الثلاثاء ٢٢ ديسمبر', 'Tuesday 22 December')}</small></div></div><div class="gear">${ico('gear')}</div></div>`;
const tabs = () => `<div class="tabs"><span>${ico('path', 20)}${tx('tabs.journey')}</span><span class="on">${ico('sun', 20)}${tx('tabs.today')}</span><span>${ico('orchard', 20)}${tx('tabs.more')}</span></div>`;
const leftLine = () => (S.en ? tx('today.left_other', { n: 3 }) : tx('today.left_few', { n: num(3) }));

/** The one card of Today. */
function tc(icon, title, sub, o = {}) {
  const end = o.x ? `<button class="x" aria-label="${nw('إغلاق', 'Close')}">${ico('x', 18)}</button>` : o.one ? `<div class="one">${gold(o.one)}</div>` : o.acts ? '<i></i>' : `<span class="go">${ico('go', 20, 'flip')}</span>`;
  return `<div class="tc ${o.hot ? 'hot' : ''}" dir="${dir()}"><div class="ic">${ico(icon)}</div><div><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>${end}${o.acts ? `<div class="acts" ${o.acts.length < 2 ? 'style="grid-template-columns:1fr"' : ''}>${gold(o.acts[0])}${o.acts[1] ? glass(o.acts[1]) : ''}</div>` : ''}${o.foot ? `<small class="foot">${esc(o.foot)}</small>` : ''}</div>`;
}
const fil = () => nw('أصحاب الفيل', 'The People of the Elephant');
const LIST = {
  story: ['قصة الليلة', () => tc('book', tx('tonight.ready'), tx('tonight.readNow', { title: fil() }), { hot: 1 })],
  gate: ['القصة تنتظر', () => tc('book', tx('tonight.gatedTitle'), tx('tonight.gateMakeUp', asr()))],
  qada: ['القضاء', () => tc('back', tx('today.qadaRecord'), nw(`${tx('today.qadaPending_two')} · أمس: المغرب، العشاء`, '2 prayers not logged · yesterday: Maghrib, Isha'), { one: tx('today.qadaRecordBtn') })],
  travel: ['السفر', () => tc('plane', tx('travel.ask', { city: nw('الإسكندرية', 'Alexandria') }), tx('travel.askSub', { km: num(180), from: nw('القاهرة', 'Cairo') }), { hot: 1, acts: [tx('travel.update'), tx('travel.stay', { city: nw('القاهرة', 'Cairo') })] })],
  crescent: ['هلال رمضان', () => tc('moon', tx('ramadan.askStart'), '', { hot: 1, acts: [tx('ramadan.seen'), tx('ramadan.notSeen')] })],
  fast: ['صيام اليوم', () => tc('lantern', tx('ramadan.fastTitle'), tx('ramadan.fastSub'), { hot: 1, acts: [tx('ramadan.fasted'), nw('أفطرت', 'I did not fast')], foot: nw('أكلت ناسيًا؟ صومك صحيح.', 'Ate by forgetting? Your fast counts.') })],
  weekly: ['تأمّل الأسبوع', () => tc('leaf', nw(tx('weekly.grewBloom', { leaves: '٢٤ ورقة', blossoms: 'زهرتان' }), tx('weekly.grewBloom', { leaves: '24 leaves', blossoms: '2 blossoms' })).replace(' 🌳', ''), '', { x: 1, acts: [tx('weekly.button')] })],
  invite: ['دعوة غصن', () => tc('sprout', tx('invite.title', { prayer: P('dhuhr') }), tx('invite.eyebrow'), { hot: 1 })],
  season: ['موسم جديد', () => tc('season', tx('season.title'), tx('season.body'))],
  backup: ['جديد: تذكير بالنسخة', () => tc('save', nw('احفظ نسخة من شجرتك', 'Save a copy of your tree'), nw('بياناتك على هذا الهاتف وحده', 'Your data is only on this phone'), { x: 1, acts: [tx('backup.save')] })],
  lock: ['جديد: مرة واحدة', () => tc('phone', nw('الصلاة القادمة على شاشة القفل؟', 'Next prayer on the lock screen?'), nw('إشعار هادئ مع عدّ تنازلي', 'A quiet notification with a countdown'), { acts: [nw('أظهرها', 'Show it'), nw('ليس الآن', 'Not now')] })],
};

const back = () => `<span class="gear" style="width:44px;height:44px">${ico('go', 20, S.en ? '' : 'turn')}</span>`;
const top = (t, end = '') => `<div class="top">${back()}<h3 class="grow">${esc(t)}</h3>${end}</div>`;
const set = (icon, a, b, end) => `<div class="set">${ico(icon)}<div><b>${esc(a)}</b><small>${esc(b)}</small></div>${end ?? ico('go', 18, 'flip')}</div>`;
const sw = (on) => `<i class="sw ${on ? 'on' : ''}"></i>`;

/** The tree in one colour, for the lock screen: full leaves are prayed. */
const mono = (n, s) => `<svg width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M24 44V20M24 34c-5-1-9-4-10-8M24 31c5-1 9-4 10-8M20 44h8"/>${[[14, 26, -150], [34, 23, -30], [24, 20, -90], [18, 30, -120], [30, 27, -60]].map(([x, y, r], i) => `<path transform="translate(${x} ${y}) rotate(${r})" d="M0 0C3-6 10-6 14 0 10 6 3 6 0 0Z" fill="${i < n ? 'currentColor' : 'none'}"/>`).join('')}</svg>`;
const nextLine = () => `${P('maghrib')} ${num('5:02')}`;
const app = `<div class="app">${ico('leaf', 22)}</div>`;
/** The Now Bar as One UI draws it: icon and both lines together, on the side where the phone's language starts. */
const GOLD = '#F0CF85';
const pill = (title, sub, icon = 'leaf', col = GOLD, en = S.en, more = '') => `<div class="${more ? 'nbo' : 'nowbar'}" dir="${en ? 'ltr' : 'rtl'}"><div class="row"><i style="background:${DEEP[icon] || col};color:#fff">${ico(icon, 20)}</i><div><b>${title}</b><small>${sub}</small></div></div>${more}</div>`;
const ROSE = '#F4B6A8';
/** The deep colour of each prayer's sky: what sits under Samsung's white sign. */
const DEEP = { dawn: '#4F5FB0', sun: '#8A6418', noon: '#A85A1C', dusk: '#A8483A', moon: '#2F5F96' };
const nowBar = () => pill(nextLine(), nw('أقل من ٢٠ دقيقة', 'Less than 20 minutes'), 'dusk', ROSE);
const nbx = (html) => dev(`<div class="nbx" dir="rtl">${html}</div>`, { part: 1, cls: 'part wall' });
/** Opened: the leaf on the last half hour, `at` minutes in. */
const leafLine = (at, col, badge = DEEP.dusk) => `<div class="prog" dir="rtl">${[0, 1, 2].map((i) => { const p = Math.max(0, Math.min(10, at - i * 10)) * 10; return `<u style="background:linear-gradient(to left,${col} ${p}%,#ffffff38 ${p}%)"></u>`; }).join('')}<em style="inset-inline-start:calc(${at / 30} * (100% - 26px));background:${badge};color:#fff">${ico('leaf', 14)}</em></div>`;
const wds = () => `<div class="wd"><div class="w1">${ico('clock', 24)}<div><b>${nextLine()}</b><small>${nw('بعد ١٨ دقيقة', 'in 18 min')}</small></div></div><div class="w2">${mono(2, 56)}</div></div>`;
const lockTop = (d, at = '2:41') => `<div class="day">${nw('الثلاثاء ٢٢ ديسمبر', 'Tuesday 22 December')}</div><div class="clk">${at}</div>${d}`;
const notif = (title, body) => `<div class="nt"><div class="sp" style="gap:10px;opacity:1">${app}<div class="tt"><b>${esc(title)}</b><p>${esc(body)}</p></div></div></div>`;

// ------------------------------------------------------------------ the settings pages, the live icon and Samsung's lock sizes
const row = (icon, a, b, end, o = {}) => `<${o.go ? 'button' : 'div'} class="rw ${o.cls || ''}" ${o.go || ''}>${icon ? ico(icon, 19, 'g') : ''}<div><b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ''}</div>${end ?? ico('go', 17, 'flip dimgo')}</${o.go ? 'button' : 'div'}>`;
const sc = (rows) => `<div class="sc">${rows.join('')}</div>`;
const lab = (s) => `<h4 class="lab">${esc(s)}</h4>`;
const tog = (on, name) => `<button class="tgl" role="switch" aria-checked="${!!on}" aria-label="${esc(name)}">${sw(on)}</button>`;
/** Choices: one of them, or several when `many`. */
const ch = (title, list, on, many) => `<div class="pd">${title ? `<small>${esc(title)}</small>` : ''}<div class="ch" ${many ? 'data-many' : ''}>${list.map((v, i) => `<button aria-pressed="${many ? on.includes(i) : i === on}">${esc(v)}</button>`).join('')}</div></div>`;
const pg = (title, inner, o = {}) => dev(`<div class="pgs">${top(title)}${inner}</div>`, { part: 1, cls: 'part', ...o });
const SND = () => [nw('نغمة', 'Chime'), nw('اهتزاز', 'Vibrate'), nw('صامت', 'Silent')];
/** Every card over other apps: icon, name, what it is, today's sound, and what can be chosen. */
const CARDS = {
  adhan: ['speaker', () => nw('الأذان', 'The adhan'), () => nw('عند دخول وقت كل صلاة', 'When each prayer time begins'), 'own', {}],
  reask: ['bell', () => nw('التذكير بعد الأذان', 'Reminder after the adhan'), () => nw('يتكرر كل ٢٠ دقيقة حتى تسجّل', 'Every 20 minutes until you record it'), 0, { off: 1, time: 1 }],
  follow: ['sprout', () => nw('المتابعة «هل صليت؟»', 'Follow-up “Did you pray?”'), () => nw('قبل نهاية الوقت بـ ٣٠ دقيقة', '30 minutes before the time ends'), 0, { off: 1, time: 1 }],
  plan: ['clock', () => nw('موعد خطتك', 'Your planned time'), () => nw('في الموعد الذي اخترته أنت', 'At the time you chose'), 0, {}],
  nafl: ['moon', () => nw('الضحى والقيام', 'Duha and night prayer'), () => nw('للنوافل التي فعّلتها في خطتك', 'For the extra prayers in your plan'), 2, { off: 1 }],
  azkar: ['sun', () => nw('أذكار الصباح والمساء', 'Morning and evening azkar'), () => nw('بعد الفجر وبعد العصر', 'After Fajr and after Asr'), 2, { off: 1, time: 1 }],
  tasbeeh: ['leaf', () => nw('التسبيح', 'Tasbeeh'), () => nw('سطر هادئ يظهر ثم يختفي', 'A quiet line that comes and goes'), 'never', { off: 1, time: 1 }],
  hadith: ['hadith', () => tx('dailyHadith.title'), () => nw('مرة واحدة في اليوم', 'Once a day'), 2, { off: 1, time: 1 }],
  excused: ['lotus', () => nw('أيام العذر', 'Excused days'), () => nw('سؤال «هل انتهت؟»، للنساء فقط', '“Have they ended?”, for women only'), 2, {}],
};
const sndName = (s) => (s === 'own' ? nw('أذان الدوحة', 'Doha adhan') : s === 'never' ? nw('صامت دائمًا', 'Always silent') : SND()[s]);
const cardRows = (ios) => sc(Object.entries(CARDS).map(([k, [i, n, , s]]) => row(i, n(), s === 'never' ? sndName(s) : `${ios ? nw('إشعار وبطاقة', 'Notification and card') : nw('بطاقة', 'Card')} · ${sndName(s)}`, undefined, { go: `data-card="${k}"`, cls: k === S.card ? 'cur' : '' })));
/** Two that are notifications on every phone, never a card. */
const notes = () => lab(nw('إشعارات بلا بطاقة', 'Notifications without a card')) + sc([['book', nw('قصة الليلة', 'Tonight’s story'), nw('بعد العشاء', 'After Isha')], ['hadith', nw('ساعة الإجابة', 'The hour of answered dua'), nw('يوم الجمعة قبل المغرب', 'Friday, before Maghrib')]].map(([i, a, b]) => row(i, a, b, tog(1, a))));
const tones = (ios) => notes() + lab(nw('نغمة البطاقات', 'The cards’ chime')) + sc([
  ch(nw('النغمة', 'Chime'), [nw('التذكير', 'Reminder'), nw('نغمة قصيرة', 'Short tone'), ...(ios ? [] : [nw('ملف من هاتفك', 'Your own file')])], 0),
  ios ? row('', nw('مستوى الصوت', 'Volume'), nw('يتبع صوت الهاتف، فلا يسمح آيفون بتغييره هنا', 'Follows the phone; iPhone does not allow changing it here'), '') : `<div class="pd"><small>${nw('مستوى الصوت', 'Volume')}</small><div class="vol"><button class="play1" aria-label="${nw('اسمع النغمة', 'Hear the chime')}">▶</button><input type="range" min="10" max="100" value="100" aria-label="${nw('مستوى الصوت', 'Volume')}"><output>${num(100)}${nw('٪', '%')}</output></div></div>`,
]) + lab(nw('بعد الجواب', 'After you answer')) + sc([ch(nw('مدة «تراجع»', 'How long “Undo” stays'), S.en ? ['5 s', '10 s', '20 s', '30 s', '1 min'] : ['٥ ث', '١٠ ث', '٢٠ ث', '٣٠ ث', 'دقيقة'], 1)]) + glass(nw('أرني بطاقة للتجربة', 'Show me a sample card'));
const cardSheet = (ios) => {
  const [, n, what, s, o] = CARDS[S.card];
  const show = ios ? [nw('إشعار وبطاقة في التطبيق', 'Notification and in-app card'), nw('إشعار فقط', 'Notification only')] : [nw('بطاقة فوق التطبيقات', 'Card over other apps'), nw('إشعار فقط', 'Notification only')];
  const sound = s === 'own' ? sc([row('speaker', tx('onb.enable') && nw('صوت الأذان', 'Adhan sound'), nw('أذان الدوحة · لكل صلاة صوتها', 'Doha · each prayer has its own'))]) : s === 'never' ? `<p class="fine">${nw('بلا صوت دائمًا، لأنه يتكرر كثيرًا.', 'Always silent, because it comes often.')}</p>` : `${ch(nw('الصوت', 'Sound'), ios ? [SND()[0], SND()[2]] : SND(), ios && s === 2 ? 1 : s)}`;
  return `<div class="sheet"><i class="grab"></i><div class="sp" style="gap:12px"><div style="flex:1"><h3>${esc(n())}</h3><p class="fine">${esc(what())}</p></div>${o.off ? tog(1, n()) : ''}</div><div class="in">${s === 'never' ? '' : ch(nw('تظهر على شكل', 'Shown as'), show, 0)}${sound}${o.time ? sc([row('clock', nw('الموعد والتكرار', 'Time and repeat'), nw('يفتح صفحته الحالية', 'Opens its present page'))]) : ''}</div>${gold(nw('أرني هذه البطاقة', 'Show me this card'))}</div>`;
};
const okay = () => `<span class="yes">${ico('check', 16)}${nw('مسموح', 'Allowed')}</span>`;
const fix = () => `<button class="fix">${nw('اسمح', 'Allow')}</button>`;
const steps = (l) => `<ol class="steps">${l.map((x) => `<li>${x}</li>`).join('')}</ol>`;
const mark = () => `<span class="mk">${nw('إذن ناقص', '1 is off')}</span>`;
/** Samsung's two lock sizes: white drawing, no panel; the phone colours it like the clock. */
const s21 = () => `<div class="s21">${ico('clock', 20)}<div><b>${nextLine()}</b><small>${nw('بعد ١٨ دقيقة', 'in 18 min')}</small></div></div>`;
const swds = () => `<div class="swd">${s21()}</div>`;

function extras() {
  // The notification in the panel: the sign is white (Samsung draws it), so the colour under it has to be deep.
  const PALE = { dawn: '#B9C4F5', sun: '#F7DE9A', noon: '#F2B978', dusk: '#F4B6A8', moon: '#9FC3F0' };
  const names = [['dawn', 'fajr', '5:18'], ['sun', 'dhuhr', '11:55'], ['noon', 'asr', '2:41'], ['dusk', 'maghrib', '5:02'], ['moon', 'isha', '6:24']];
  const pn = (k, p, time, bg, lit, line, badge) => `<div class="pnl ${lit ? 'lt' : ''}"><i style="background:${bg}">${ico(k, 20)}</i><div><b>${P(p)} ${num(time)}</b><small>${nw('أقل من ٢٠ دقيقة', 'Less than 20 minutes')}</small>${line ? leafLine(10, line, badge).replaceAll('#ffffff38', lit ? '#00000022' : '#ffffff38') : ''}</div></div>`;
  $('liveicons').innerHTML =
    fig('الآن', 'علامة بيضاء على لون فاتح، فلا تكاد تُرى.', dev(`<div class="frames" style="gap:10px">${names.map(([k, p, t]) => pn(k, p, t, PALE[k], 1)).join('')}</div>`, { part: 1, cls: 'part panel lt' })) +
    fig('الجديد، والهاتف فاتح', 'اللون نفسه لكن أعمق، والعلامة البيضاء واضحة.', dev(`<div class="frames" style="gap:10px">${names.map(([k, p, t]) => pn(k, p, t, DEEP[k], 1)).join('')}</div>`, { part: 1, cls: 'part panel lt' })) +
    fig('الجديد، والهاتف داكن', 'الأيقونة لا تتغيّر.', dev(`<div class="frames" style="gap:10px">${names.map(([k, p, t]) => pn(k, p, t, DEEP[k], 0)).join('')}</div>`, { part: 1, cls: 'part panel' })) +
    fig('عند فتحه', 'خط التقدّم فاتح على الهاتف الداكن، وعميق على الفاتح، ليُرى في الحالين.', dev(`<div class="frames" style="gap:10px">${pn('dusk', 'maghrib', '5:02', DEEP.dusk, 0, PALE.dusk, DEEP.dusk)}${pn('dusk', 'maghrib', '5:02', DEEP.dusk, 1, DEEP.dusk, DEEP.dusk)}</div>`, { part: 1, cls: 'part panel mid2' }));

  const wall = (cls, tint, clock) => dev(`<div class="lk" style="color:${tint}">${lockTop(swds(), clock)}</div>`, { cls, nobar: 1 });
  $('slocks').innerHTML =
    fig('شاشة القفل', 'الصلاة القادمة وحدها، تحت الساعة.', wall('wall', '#fff', '4:44')) +
    fig('بلون ساعتك', 'إن غيّرت لون الساعة تغيّر لونها معها.', wall('wall w2', '#FFD9A8', '4:44')) +
    fig('الشاشة الدائمة', 'الشكل نفسه إن أبقتها سامسونج ظاهرة. لم نتأكد من ذلك بعد.', wall('night', '#e8e8e8', '4:44'));
  $('ssizes').innerHTML =
    fig('الصلاة القادمة', 'الاسم والوقت، ثم الباقي بالدقائق.', dev(`<div class="big2">${s21()}</div>`, { part: 1, cls: 'part wall' })) +
    fig('إضافتها إلى شاشة القفل', 'هذه الخطوات تظهر في صفحة «شاشة القفل».', dev(`<div class="frames" style="gap:10px"><h3 style="margin:0">${nw('أضف الودجت', 'Add the widgets')}</h3>${addSteps()}</div>`, { part: 1, cls: 'part' }));

  $('setidx').innerHTML =
    fig('الإعدادات', 'مجموعة جديدة «البطاقات والشاشة». العلامة تظهر فقط إن كان إذن يحتاجه الأذان متوقفًا.', pg(tx('settings.title') || nw('الإعدادات', 'Settings'), indexPage())) +
    fig('البطاقات فوق التطبيقات', 'كل بطاقة في سطر. اضغط سطرًا هنا ليتغيّر المثال المجاور.', pg(nw('البطاقات فوق التطبيقات', 'Cards over other apps'), cardRows() + tones())) +
    fig('عند الضغط على بطاقة', 'نافذة سفلية بخيارات هذه البطاقة. الاختيار الحالي لا يتغيّر عند التحديث.', dev(`<div class="pgs" style="padding:52px 18px 0">${top(nw('البطاقات فوق التطبيقات', 'Cards over other apps'))}${cardRows()}</div><div class="scrim"></div>${cardSheet()}`));
  $('setlock').innerHTML =
    fig('شاشة القفل و Now Bar', 'الإشعار الحي والودجت في مكان واحد.', pg(nw('شاشة القفل و Now Bar', 'Lock screen and Now Bar'), lockPage())) +
    fig('الأذونات، وفيها إذن ناقص', 'الناقص أولًا، وزرّه يفتح صفحته في الهاتف.', pg(nw('الأذونات', 'Permissions'), permPage(1))) +
    fig('الأذونات كلها مسموحة', 'لا زرّ يُضغط.', pg(nw('الأذونات', 'Permissions'), permPage(0)));
  const iosPart = { ios: 1 };
  $('setios').innerHTML =
    fig('البطاقات', 'لا يسمح آيفون بتحديد مستوى صوت الإشعار. والنغمة من نغمتي التطبيق فقط.', pg(nw('البطاقات والإشعارات', 'Cards and notifications'), cardRows(1) + tones(1), iosPart)) +
    fig('عند الضغط على بطاقة', '«بطاقة فوق التطبيقات» تصير «إشعار وبطاقة في التطبيق». ولا يهتز آيفون وحده بلا نغمة.', dev(`<div class="pgs" style="padding:56px 18px 0">${top(nw('البطاقات والإشعارات', 'Cards and notifications'))}${cardRows(1)}</div><div class="scrim"></div>${cardSheet(1)}`, iosPart)) +
    fig('شاشة القفل والأذونات', 'على آيفون ما يوجد فيه فقط.', pg(nw('شاشة القفل', 'Lock screen'), lockPage(1) + lab(nw('الأذونات', 'Permissions')) + permPage(0, 1), iosPart));
}
const addSteps = (ios) => steps(ios ? [nw('اضغط مطوّلًا على شاشة القفل، ثم «تخصيص».', 'Press and hold the lock screen, then “Customise”.'), nw('اضغط المكان الذي تحت الساعة.', 'Tap the space under the clock.'), nw('اختر «شجرة الإيمان».', 'Choose “Shajarat al-Iman”.')] : [nw('اضغط مطوّلًا على شاشة القفل.', 'Press and hold the lock screen.'), nw('اضغط «الودجت» تحت الساعة.', 'Tap “Widgets” under the clock.'), nw('اختر «شجرة الإيمان».', 'Choose “Shajarat al-Iman”.')]);
const lockPage = (ios) => {
  const five = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(P);
  return lab(nw('الصلاة القادمة', 'The next prayer')) + sc([
    row('phone', ios ? nw('بطاقة حيّة على شاشة القفل', 'Live card on the lock screen') : nw('أظهرها في Now Bar وشاشة القفل', 'Show it in the Now Bar and lock screen'), nw('الاسم والوقت والباقي بالدقائق، بلا صوت', 'Name, time and minutes left, without sound'), tog(1, nw('الصلاة القادمة', 'The next prayer'))),
    ch(nw('تظهر قبل الصلاة بـ', 'Shown before the prayer by'), [15, 30, 45, 60].map((n) => (n === 60 ? nw('ساعة', '1 hour') : `${num(n)} ${nw('د', 'min')}`)), 1),
    ch(nw('لأي صلوات', 'For which prayers'), five, [0, 1, 2, 3, 4], 1),
    ...(ios ? [] : [row('check', nw('الهاتف يسمح بها', 'The phone allows it'), nw('الإشعارات الحية مسموحة لهذا التطبيق', 'Live notifications are allowed for this app'), okay())]),
  ]) + (ios ? `<p class="fine">${nw('تظهر إذا فتحت التطبيق خلال هذه المدة قبل الصلاة.', 'It appears if you open the app within this time before the prayer.')}</p>` : `<p class="fine">${nw('إن لم تظهر في Now Bar على سامسونج: خيارات المطور ← «الإشعارات الحية لكل التطبيقات».', 'If it is not in the Now Bar on Samsung: Developer options → “Live notifications for all apps”.')}</p>`) +
    lab(nw('ودجت شاشة القفل', 'Lock screen widgets')) + sc([`<div class="pd">${addSteps(ios)}</div>`, ...(ios ? [] : [row('phone', nw('لم تجدها في القائمة؟', 'Not in the list?'), nw('أضفها بتطبيق LockStar من Good Lock', 'Add them with LockStar, from Good Lock'))])]);
};
const permPage = (off, ios) => {
  const list = ios ? [['bell', nw('الإشعارات', 'Notifications'), nw('الأذان والتذكير', 'The adhan and reminders')], ['clock', nw('المنبّهات', 'Alarms'), nw('الأذان كاملًا، من iOS 26.1', 'The full adhan, from iOS 26.1')], ['phone', nw('الأنشطة الحيّة', 'Live Activities'), nw('الصلاة القادمة على شاشة القفل', 'The next prayer on the lock screen')]]
    : [['battery', nw('العمل في الخلفية', 'Background work'), nw('حتى لا يوقف الهاتف الأذان', 'So the phone does not stop the adhan')], ['bell', nw('الإشعارات', 'Notifications'), nw('الأذان والتذكير', 'The adhan and reminders')], ['clock', nw('المنبّه الدقيق', 'Exact alarms'), nw('الأذان في وقته تمامًا', 'The adhan exactly on time')], ['book', nw('الظهور فوق التطبيقات', 'Show over other apps'), nw('بطاقة الصلاة', 'The prayer card')], ['phone', nw('الإشعارات الحية', 'Live notifications'), nw('Now Bar وشاشة القفل', 'Now Bar and lock screen')], ['moon', nw('عدم الإزعاج', 'Do Not Disturb'), nw('لصمت الصلاة فقط', 'Only for silence during prayer')]];
  const rows = list.map(([i, a, b], n) => row(i, a, b, off && !n ? fix() : okay()));
  return off ? `<p class="fine">${nw('إذن واحد متوقف، وقد لا يصل الأذان في وقته.', 'One permission is off, so the adhan may not arrive on time.')}</p>` + sc([rows[0]]) + lab(nw('مسموح', 'Allowed')) + sc(rows.slice(1)) : (ios ? '' : `<p class="fine">${nw('كل ما يحتاجه الأذان مسموح.', 'Everything the adhan needs is allowed.')}</p>`) + sc(rows);
};
const indexPage = () => lab(tx('settings.groupSound')) + sc([row('speaker', tx('settings.sound')), row('bell', tx('settings.alerts')), row('moon', nw('صمت الصلاة', 'Silence during prayer'), '', `<small>${tx('settings.off')}</small>${ico('go', 17, 'flip dimgo')}`)]) +
  lab(nw('البطاقات والشاشة', 'Cards and screen')) + sc([row('book', nw('البطاقات فوق التطبيقات', 'Cards over other apps')), row('phone', nw('شاشة القفل و Now Bar', 'Lock screen and Now Bar')), row('check', nw('الأذونات', 'Permissions'), '', mark() + ico('go', 17, 'flip dimgo'))]) +
  lab(tx('settings.groupDhikr')) + sc([row('leaf', tx('azkar.title')), row('hadith', tx('dailyHadith.title'))]) +
  `<p class="fine mid">${nw('وفي «بطاقة المتابعة والتذكير» سطر البطارية أيضًا.', 'The battery row is also in “Follow-up and reminder cards”.')}</p>`;

// ------------------------------------------------------------------ Ramadan make-up, the hadith library, the language page
/** What each answer owes. */
const OWES = {
  need: ['عليك قضاء يوم.', 'One day to make up.'], ate: ['التوبة، وقضاء يوم.', 'Repentance, and one day to make up.'],
  ill: ['عليك قضاء يوم.', 'One day to make up.'], travel: ['عليك قضاء يوم.', 'One day to make up.'],
  baby: ['عليك قضاء يوم.', 'One day to make up.'], old: ['إطعام مسكين عن هذا اليوم، بلا قضاء.', 'Feed one poor person for this day. Nothing to make up.'], lasting: ['إطعام مسكين عن هذا اليوم، بلا قضاء.', 'Feed one poor person for this day. Nothing to make up.'],
};
const REF = { ill: ['البقرة ١٨٥', 'Al-Baqarah 185'], travel: ['البقرة ١٨٥', 'Al-Baqarah 185'], old: ['البقرة ١٨٤', 'Al-Baqarah 184'], lasting: ['البقرة ١٨٤', 'Al-Baqarah 184'] };
/** The reasons as big buttons. Menses are not here: «أيام العذر» is the one place that records them. */
const TILES = (w) => [['ill', 'pulse', nw('مرض', 'Illness')], ['travel', 'plane', nw('سفر', 'Travel')], ['old', 'cane', nw('كبر السن', 'Old age')], ...(w ? [['baby', 'sprout', nw('حمل أو رضاعة', 'Pregnancy or nursing')]] : []), ['need', 'alert', nw('ضرورة', 'Necessity')], ['ate', 'food', nw('أكل عمدًا', 'Ate on purpose')]];
const whySheet = (w, first, len = 'one') => {
  let on = S.why || first;
  if (!w && on === 'baby') on = first;
  const sick = on === 'ill' || on === 'lasting', always = on === 'old' || on === 'lasting', span = S.span || len, many = span === 'many' && on !== 'ate';
  const o = !many ? OWES[on] : always ? ['إطعام مسكين عن كل يوم من رمضان، بلا قضاء.', 'Feed one poor person for each day of Ramadan. Nothing to make up.'] : ['عليك قضاء كل يوم تفطره.', 'One day to make up for each day you miss.'];
  const tiles = TILES(w).map(([k, i, n]) => { const p = k === on || (k === 'ill' && sick); return `<button data-why="${k}" class="${p ? 'on' : ''}" aria-pressed="${p}">${ico(i, 24)}<b>${esc(n)}</b></button>`; }).join('');
  const heal = sick ? `<div class="heal"><span>${nw('هل يُرجى شفاؤه؟', 'Is it expected to heal?')}</span><div class="ch"><button data-why="ill" aria-pressed="${on === 'ill'}">${nw('نعم', 'Yes')}</button><button data-why="lasting" aria-pressed="${on === 'lasting'}">${nw('لا', 'No')}</button></div></div>` : '';
  const days = on === 'ate' ? '' : `<div class="heal"><span>${nw('المدة', 'How long?')}</span><div class="ch"><button data-span="one" aria-pressed="${!many}">${nw('اليوم فقط', 'Today only')}</button><button data-span="many" aria-pressed="${many}">${always ? nw('كل رمضان', 'All Ramadan') : nw('أكثر من يوم', 'More than a day')}</button></div></div>`;
  const daily = many && !always ? `<small>${nw('نسألك كل يوم: «هل عدت إلى الصيام؟»', 'We ask once a day: “Are you fasting again?”')}</small>` : '';
  const toExcused = w ? `<button class="link">${nw('حيض أو نفاس؟ سجّليه في «أيام العذر»', 'Menses or postnatal? Use “Excused days”')}</button>` : '';
  return `<div class="sheet"><i class="grab"></i><h3>${nw('ما سبب الفطر؟', 'Why did you not fast?')}</h3><div class="in"><div class="why ${w ? '' : 'w5'}">${tiles}</div>${heal}${days}</div><div class="owes"><b>${esc(nw(...o))}</b>${daily || (REF[on] ? `<small>${esc(nw(...REF[on]))}</small>` : '')}</div>${gold(nw('سجّل', 'Save'))}${toExcused}</div>`;
};
const kindOf = (d, w) => { const m = w ? { 9: 'b', 10: 'b', 11: 'b', 12: 'b', 13: 'b' } : { 4: 'b', 5: 'b', 19: 'b' }; return m[d] || ([16, 22].includes(d) ? 'q' : 'f'); };
const month = (w, ask) => `<div class="mon">${Array.from({ length: 30 }, (_, i) => { const k = kindOf(i + 1, w); return `<span class="${k === 'q' && !ask ? 'f' : k}">${num(i + 1)}</span>`; }).join('')}</div><div class="keys"><span><i class="f"></i>${nw('صمت', 'Fasted')}</span><span><i class="b"></i>${nw('أفطرت', 'Not fasted')}</span>${ask ? `<span><i class="q"></i>${nw('لم تُجب', 'Not answered')}</span>` : ''}</div>`;
const sum = (list) => `<div class="sums">${list.map(([n, a, b]) => `<div class="${n ? '' : 'zero'}"><strong>${num(n)}</strong><b>${esc(a)}</b><small>${esc(b)}</small></div>`).join('')}</div>`;
const chip = (s) => `<small class="ow">${esc(s)}</small>`;
const Q = () => nw('قضاء', 'Make up');
const owedPage = (w) => sum([[w ? 5 : 3, Q(), nw('أيام', 'days')], [0, nw('فدية', 'Fidya'), nw('إطعام مسكين', 'meals')]]) +
  gold(nw('قضيت يومًا', 'I made up a day')) +
  lab(nw('رمضان ١٤٤٧', 'Ramadan 1447')) + `<div class="sc"><div class="pd">${month(w)}</div>${(w ? [['٩–١٣ رمضان', '9–13 Ramadan', nw('حيض · من «أيام العذر»', 'Menses · from “Excused days”')]] : [['٤–٥ رمضان', '4–5 Ramadan', nw('سفر', 'Travel')], ['١٩ رمضان', '19 Ramadan', nw('مرض', 'Illness')]]).map(([a, b, c]) => row('', nw(a, b), c, chip(Q()) + (w ? '' : ico('go', 17, 'flip dimgo')))).join('')}</div>` +
  lab(nw('سنوات سابقة', 'Earlier years')) + sc([row('back', nw('أضف أيامًا من رمضان سابق', 'Add days from an earlier Ramadan'), nw('العدد والسبب', 'How many, and why'))]) +
  lab(nw('التذكير', 'Reminder')) + sc([row('bell', nw('ذكّرني مساء الأحد والأربعاء', 'Remind me on Sunday and Wednesday evenings'), nw('لصيام الاثنين والخميس. لا يذكر السبب', 'To fast Monday and Thursday. It never shows the reason'), tog(0, nw('التذكير', 'Reminder')))]) +
  `<details class="box"><summary>${nw('الأحكام ومصادرها', 'The rulings and their sources')}${ico('down', 18)}</summary><p class="txt">«${'فَمَن كَانَ مِنكُم مَّرِيضًا أَوْ عَلَىٰ سَفَرٍ فَعِدَّةٌ مِّنْ أَيَّامٍ أُخَرَ'}»</p><p class="fine">${nw('البقرة ١٨٤', 'Al-Baqarah 184')}</p></details>` +
  `<p class="fine">${w ? nw('يبقى كل هذا على هاتفك فقط.', 'All of this stays on your phone.') : nw('المرض والسفر لا يُسقطان الصلاة. يبقى كل هذا على هاتفك فقط.', 'Illness and travel do not lift the prayer. All of this stays on your phone.')}</p>`;

const lib = () => X.lib;
const nm = (c) => (S.en && c.en) || c.ar;
const tag = (h) => `<span class="src">${esc(S.en && h.ken ? h.ken : h.k)}</span><span class="src go2">${esc(S.en && h.gen ? h.gen : h.g)}</span>`;
const words = (h) => ((S.en && h.en) || h.ar);
const hrow = (h) => `<div class="hr"><p dir="auto">«${esc(words(h))}»</p><div>${tag(h)}</div></div>`;
const libPage = () => `<div class="find">${ico('search', 18)}${tx('hadith.searchHint')}</div><div class="hero"><small>${nw('حديث اليوم', 'Today’s hadith')} · ${esc(nm(lib().todayCat))}</small><p dir="auto">«${esc(words(lib().today))}»</p><div>${tag(lib().today)}</div></div>` +
  lab(tx('hadith.occasionsTitle')) + `<div class="occ">${X.occ.map((o) => `<div>${ico(o.icon === 'moon' ? 'moon' : 'leaf', 19)}<b>${esc(nm(o))}</b></div>`).join('')}</div>` +
  lab(nw('العبادات', 'Acts of worship')) + `<div class="tiles">${lib().worship.map((c) => `<div><b>${esc(nm(c))}</b><small>${num(c.n)}</small></div>`).join('')}</div>` +
  lab(nw('كل الأقسام', 'All sections')) + sc(lib().top.map((c) => row('', nm(c), c.sub.map(nm).join(S.en ? ', ' : '، '), `<small class="cnt">${num(c.n)}</small>${ico('go', 17, 'flip dimgo')}`)));
const chapPage = () => `<p class="crumb">${esc(nm(lib().fiqh))} ‹ ${nw('العبادات', 'Acts of worship')}</p>` + sc(lib().chapters.map((c) => row('', nm(c), '', `<small class="cnt">${num(c.n)}</small>${ico('go', 17, 'flip dimgo')}`)));
const listPage = () => `<p class="crumb">${esc(nm(lib().fiqh))} ‹ ${nw('العبادات', 'Acts of worship')} ‹ ${esc(nm(lib().chapter))}</p><div class="sc">${lib().list.map(hrow).join('')}</div>`;

const LANGS = { ar: ['العربية', 'ar', 'السلام عليكم'], en: ['English', 'en', 'Peace be upon you'] };
const emblem = (s) => { const c = S.light ? ['#A9802F', '#6B4F2F', '#3E8A66', '#2E6B4F'] : ['#F0CF85', '#8A6A43', '#8FD3AE', '#5FB08A'], lf = (x, y, r, k, f) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${k})" d="M0 0C3-7 11-9 17-7 13 0 6 3 0 0z" fill="${f}"/>`;
  return `<svg width="${s}" height="${s}" viewBox="24 12 60 78" fill="none" stroke-linecap="round" aria-hidden="true"><path d="M31 88V58Q31 39 54 29Q77 39 77 58V88" stroke="${c[0]}" stroke-width="2.6"/><path d="M54 82C53 72 53 64 54 54M54 66C48 62 44 58 42 52M54 62C60 58 64 54 66 48M54 56C52 50 53 45 55 40" stroke="${c[1]}" stroke-width="2.6"/>${lf(42, 52, -120, 0.8, c[2])}${lf(66, 48, -50, 0.8, c[2])}${lf(55, 40, -95, 0.75, c[3])}${lf(47, 58, -160, 0.6, c[3])}${lf(61, 55, -15, 0.6, c[2])}<path d="M54 20.5A3 3 0 1 0 56.8 24.6A2.3 2.3 0 1 1 54 20.5z" fill="${c[0]}"/></svg>`; };
const names2 = () => `<h3 class="nm"><span lang="ar">شجرة الإيمان</span><span lang="en" dir="ltr">Shajarat al-Iman</span></h3>`;
const ask2 = () => `<p class="ask"><span lang="ar">اختر لغتك</span><i></i><span lang="en" dir="ltr">Choose your language</span></p>`;
const foot2 = () => `<div class="ft">${gold(S.lang === 'en' ? 'Next' : 'التالي')}<div class="dots"><i class="on"></i><i></i><i></i><i></i><i></i></div></div>`;
const pickB = (k, cls, inner) => `<button class="${cls} ${S.lang === k ? 'on' : ''}" data-lang="${k}" lang="${k}" dir="${k === 'en' ? 'ltr' : 'rtl'}" aria-pressed="${S.lang === k}">${inner}</button>`;
const tick = (k) => `<span class="tk">${S.lang === k ? ico('check', 16) : ''}</span>`;
const doorA = (k) => pickB(k, 'door', `<svg viewBox="0 0 160 230" preserveAspectRatio="none" aria-hidden="true"><path d="M4 226V104Q4 40 80 6Q156 40 156 104V226Z"/></svg><span class="big3">${k === 'ar' ? 'ع' : 'A'}</span><b>${LANGS[k][0]}</b><small>${LANGS[k][2]}</small>${tick(k)}`);
/** One tree with a bough for each language; the chosen bough has leaves and blossoms. */
function twoBoughs() {
  const c = S.light ? { bark: '#7A5C36', edge: '#A8884F', l1: '#3E8A66', l2: '#2E6B4F', off: '#A9B5A0', gold: '#A9802F' } : { bark: '#8A6A43', edge: '#C9A25E', l1: '#7CC9A0', l2: '#3E8A66', off: '#3A5A4B', gold: '#F0CF85' };
  const bough = (k, sx) => {
    const on = S.lang === k, pt = (t) => { const u = 1 - t, X = [0, 34, 62, 128], Y = [0, -44, -62, -88]; const b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [b.reduce((s, v, i) => s + v * X[i], 0), b.reduce((s, v, i) => s + v * Y[i], 0)]; };
    const leaf = (x, y, r, s, f) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0C5-7 15-8 22 0 15 8 5 7 0 0Z" fill="${f}"/>`;
    const fl = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map((d) => `<ellipse cy="-5" rx="3.4" ry="5" fill="#FFE2D6" stroke="#E9A9B8" stroke-width=".4" transform="rotate(${d})"/>`).join('')}<circle r="2.2" fill="#F0CF85"/></g>`;
    const twig = [[0.42, 18, 26], [0.62, -26, -22], [0.8, 24, 14], [0.9, -14, -30]].map(([t, dx, dy]) => { const [x, y] = pt(t); return [x, y, x + dx, y + dy]; });
    const ls = [0.3, 0.38, 0.48, 0.56, 0.66, 0.74, 0.82, 0.9, 0.97].map((t, i) => { const [x, y] = pt(t); return leaf(x, y, (i % 2 ? 40 : -105) + t * 20, on ? 0.95 : 0.55, on ? (i % 3 ? c.l1 : c.l2) : c.off); }).join('') + twig.map(([, , x, y], i) => [-60, 10, 80].map((r) => leaf(x, y, r + i * 30, on ? 0.8 : 0.45, on ? (r ? c.l1 : c.l2) : c.off)).join('')).join('');
    return `<g transform="translate(170 196) scale(${sx} 1)"><path d="M0 4C34-44 62-62 128-88" stroke="${c.bark}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M2 0C34-46 62-64 124-88" stroke="${c.edge}" stroke-opacity=".5" stroke-width="2" fill="none"/>${twig.map(([a, b, x, y]) => `<path d="M${a} ${b}Q${(a + x) / 2 + 4} ${(b + y) / 2} ${x} ${y}" stroke="${c.bark}" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('')}${ls}${on ? fl(78, -76, 1.1) + fl(112, -70, 0.9) + fl(40, -34, 0.9) + fl(130, -96, 1) : ''}</g>`;
  };
  const roots = `<path d="M170 300C168 262 171 232 170 194" stroke="${c.bark}" stroke-width="17" fill="none" stroke-linecap="round"/><path d="M165 296C164 262 167 232 167 204" stroke="${c.edge}" stroke-opacity=".45" stroke-width="3" fill="none"/><path d="M168 292C150 306 130 306 112 314M172 292C190 306 210 306 228 314M170 296V318" stroke="${c.bark}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M40 322H300" stroke="${c.gold}" stroke-opacity=".35"/>`;
  return `<svg class="tw" viewBox="20 60 300 270" aria-hidden="true">${roots}${bough('ar', 1)}${bough('en', -1)}</svg>`;
}
const LPAGES = {
  a: () => `<div class="lg">${names2()}${ask2()}<div class="doors">${doorA('ar')}${doorA('en')}</div>${foot2()}</div>`,
  b: () => `<div class="lg">${names2()}<div class="tree2">${twoBoughs()}<div class="lbs">${pickB('en', 'lb', `<b>English</b>${tick('en')}`)}${pickB('ar', 'lb', `<b>العربية</b>${tick('ar')}`)}</div></div>${ask2()}${foot2()}</div>`,
  c: () => `<div class="lg"><div class="em">${emblem(132)}</div>${names2()}${ask2()}<div class="rows3">${['ar', 'en'].map((k) => pickB(k, 'lr', `<div><b>${LANGS[k][0]}</b><small>${LANGS[k][2]}</small></div>${tick(k)}`)).join('')}</div>${foot2()}</div>`,
};
const lpage = (k, o = {}) => `<div class="fit" data-w="${o.land ? 844 : 390}"><div class="dev lgd l${k} ${o.land ? 'land' : ''}" dir="rtl">${o.land ? '' : bars}<div class="cam"></div><div class="home"></div>${LPAGES[k]()}</div></div>`;

/** «ما ينتظرك»: a drawer that rises from under the roots. --p is how far it is open. */
const CREST = 'M0 40V34C0 20 12 14 34 14H138C166 14 180 11 195 1C210 11 224 14 252 14H356C378 14 390 20 390 34V40';
const headRow = (w) => `<div class="hrow"><div class="date"><i class="moon"></i><div><b>${nw('١٣ رجب', '13 Rajab')}</b><small>${nw('الثلاثاء ٢٢ ديسمبر', 'Tuesday 22 December')}</small></div></div>${w ? `<div class="gear">${ico('lotus')}</div>` : ''}<div class="gear">${ico('gear')}</div></div>`;
const peek = (n) => `<button class="peek" aria-label="${nw('ما ينتظرك', 'Waiting for you')}"><svg viewBox="0 -42 320 96" aria-hidden="true"><path d="M27 0H42C78 0 76 -30 114 -30H138C150 -30 156 -33 160 -39C164 -33 170 -30 182 -30H206C244 -30 242 0 278 0H293A27 27 0 0 1 293 54H27A27 27 0 0 1 27 0Z"/></svg><u></u>${n ? `<span><i>${num(n)}</i>${nw('تنتظرك', 'waiting')}</span>` : ''}</button>`;
const NEXT = {
  weekly: { i: 'leaf', t: () => nw('هذا الأسبوع نبتت ٢٤ ورقة وتفتحت زهرتان', 'This week 24 leaves grew and 2 blossoms opened'), a: () => [tx('weekly.button')], x: 1 },
  yesterday: { i: 'lantern', t: () => nw('هل صمت أمس؟', 'Did you fast yesterday?'), s: () => nw('١٤ رمضان', '14 Ramadan'), a: () => [tx('ramadan.fasted'), nw('أفطرت', 'I did not fast')], x: 1 },
  excused: { i: 'lotus', rose: 1, t: () => tx('excusedCard.title'), s: () => tx('excusedCard.note'), a: () => [tx('excusedCard.yes'), tx('excusedCard.no')] },
  invite: { i: 'sprout', t: () => nw('هل توقظ غصن الظهر؟', 'Shall we wake the Dhuhr branch?'), s: () => nw('أغصانك ثابتة، ما شاء الله', 'Your limbs are steady, masha’Allah') },
  owed: { i: 'lantern', t: () => nw('بقي عليك قضاء ٣ أيام', '3 days left to make up'), s: () => tx('fasting.leftSub') },
  backup: { i: 'save', t: () => nw('احفظ نسخة من شجرتك', 'Save a copy of your tree'), s: () => nw('بياناتك على هذا الهاتف وحده', 'Your data is only on this phone'), x: 1 },
  season: { i: 'season', t: () => nw('موسم جديد', 'A new season'), s: () => nw('ابدأ من حيث أنت', 'Start from where you are') },
};
const shutX = '<button class="tx" aria-label="✕">' + ico('x', 16) + '</button>';
const hero = (k) => { const c = NEXT[k], a = c.a(); return `<div class="dhero ${c.rose ? 'rs' : ''}">${c.x ? shutX : ''}<div class="dhalo">${ico(c.i, 30)}</div><b>${esc(c.t())}</b>${c.s ? `<small>${esc(c.s())}</small>` : ''}<div class="ha">${gold(a[0])}${a[1] ? glass(a[1]) : ''}</div></div>`; };
const lines = (ks) => ks.length ? `<div class="lines">${ks.map((k) => { const c = NEXT[k]; return `<button class="ln"><i>${ico(c.i, 20)}</i><span><b>${esc(c.t())}</b><small>${esc(c.s())}</small></span>${ico('go', 18, 'flip')}</button>`; }).join('')}</div>` : '';
const TILE = {
  azkar: () => `<div class="dtile sunny">${shutX}<svg class="sky" viewBox="0 0 170 80" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="85" cy="74" r="44" opacity=".14"/><circle cx="85" cy="74" r="31" opacity=".22"/><circle cx="85" cy="74" r="19" opacity=".95"/><path d="M0 80C40 66 70 74 100 70S150 62 170 70V80Z"/></svg><b>${esc(tx('azkar.morning'))}</b><small>${esc(tx('azkar.morningTitle'))}</small></div>`,
  hadith: () => `<div class="dtile">${shutX}<b class="g">${esc(tx('dailyHadith.title'))}</b><p>«${esc(nw('الكلمة الطيبة صدقة', 'A good word is charity'))}»</p><small>${nw('متفق عليه', 'Agreed upon')}</small></div>`,
  duha: () => `<div class="dtile sunny">${shutX}<svg class="sky" viewBox="0 0 170 80" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="85" cy="42" r="38" opacity=".14"/><circle cx="85" cy="42" r="27" opacity=".22"/><circle cx="85" cy="42" r="16" opacity=".95"/><path d="M0 80C40 66 70 74 100 70S150 62 170 70V80Z"/></svg><b>${nw('صلاة الضحى', 'Duha prayer')}</b><small>${nw('وقتها الآن', 'Its time is now')}</small></div>`,
};
const drawer = (o) => `<div class="scrim dim"></div><div class="drawer"><svg class="crest" viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true"><path d="${CREST}"/></svg><div class="dbody"><div class="dart">${pic(366, 118, ['cardBranch', 0], 'width:100%')}</div><h3>${nw('ما ينتظرك', 'Waiting for you')}</h3><div class="din">${o.hero ? hero(o.hero) + lines(o.lines || []) + (o.tiles ? lab(nw('من اليوم', 'From today')) + `<div class="dtiles">${o.tiles.map((k) => TILE[k]()).join('')}</div>` : '') : `<div class="empty">${emblem(76)}<b>${nw('لا شيء ينتظرك الآن', 'Nothing is waiting now')}</b></div>`}</div></div></div>`;
const FULL = { hero: 'weekly', lines: ['invite', 'owed', 'backup'], tiles: ['azkar', 'hadith'] };
/** Large text: drawn scrolled to the end, as the app scrolls. The handle stays on the tab bar. */
const day = (p, d, o = {}, up = S.big ? 130 : 0) => dev(`${scene(`left:0;top:${46 - up}px`)}${headRow(o.w)}<div class="low" style="top:${572 - up}px"><div class="goal">${esc(leftLine())}</div>${LIST.story[1]()}${LIST.qada[1]()}</div>${peek(o.n)}${tabs()}${drawer(d)}`, { cls: 'tdy' + (o.live ? ' live' : ''), ios: o.ios }).replace('class="dev', `style="--p:${p}" class="dev`);
function center() {
  $('centerways').innerHTML =
    fig('مغلق', 'قوس من شريط التبويبات نفسه، ظاهر في «اليوم» وفيه العدد. اسحبه بإصبعك هنا، أو اضغطه.', day(0, FULL, { n: 6, live: 1 })) +
    fig('أثناء السحب', 'يتبع إصبعك، والشجرة ترتفع معه وتهدأ.', day(0.5, FULL, { n: 6 })) +
    fig('مفتوح', 'الأهم أولًا بزرّه، ثم الباقي سطورًا، ثم ما كان من اليوم. اسحب إلى أسفل فيعود.', day(1, FULL, { n: 6 }));
  $('centeropen').innerHTML =
    fig('في رمضان', 'سؤال أمس أولًا، بالزرّين نفسيهما.', day(1, { hero: 'yesterday', lines: ['season', 'backup'], tiles: ['duha', 'hadith'] }, { n: 5 })) +
    fig('في أيام العذر · آيفون', 'بلا صلوات ولا أذكار. ويبقى «أيام العذر» في الأعلى كما هو.', day(1, { hero: 'excused', rose: 1, lines: ['owed'] }, { n: 2, w: 1, ios: 1 })) +
    fig('لا شيء ينتظر', 'اللسان خط ذهبي بلا عدد.', day(1, {}, { n: 0 }));
  const land = (p) => dev(`${scene('left:56px;top:-84px;transform:scale(.86);' + (S.en ? '' : 'left:auto;right:56px;transform-origin:100% 0'))}<div class="side">${headRow()}<div class="goal">${esc(leftLine())}</div><div class="more">${LIST.story[1]()}${LIST.qada[1]()}</div><div class="tabw">${peek(6)}${tabs()}</div></div><div class="col">${drawer(FULL)}</div>`, { land: 1, nobar: 1, cls: 'wd2' }).replace('class="dev', `style="--p:${p}" class="dev`);
  $('centerwide').innerHTML = fig('بالعرض، مغلق', '', land(0)) + fig('بالعرض، مفتوح', 'فوق عمود البطاقات وحده، والشجرة تبقى أمامك.', land(1));
}
{
  let d = null;
  const go = (el, p) => { el.classList.add('ease'); el.style.setProperty('--p', p); };
  document.addEventListener('pointerdown', (e) => { const el = e.target.closest('.live'); if (el && !e.target.closest('.din')) d = { el, y: e.clientY, p: +el.style.getPropertyValue('--p'), h: el.getBoundingClientRect().height * 0.7, m: 0 }; });
  document.addEventListener('pointermove', (e) => { if (!d) return; const dy = d.y - e.clientY; if (Math.abs(dy) > 4) d.m = 1; d.el.classList.remove('ease'); d.now = Math.max(0, Math.min(1, d.p + dy / d.h)); d.el.style.setProperty('--p', d.now); });
  const end = (e) => { if (!d) return; const { el, p, now, m } = d; d = null; if (m) go(el, Math.abs(now - p) > 0.12 ? (now > p ? 1 : 0) : p); else if (e.target.closest?.('.peek')) go(el, 1); else if (e.target.closest?.('.dim')) go(el, 0); };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  document.addEventListener('click', (e) => { const el = e.target.closest('.live'); if (el && e.detail === 0 && e.target.closest('.peek')) go(el, 1); });
}


// ------------------------------------------------------------------ the drawings, before and after
/** A drawing of the app (src/features/rewards/living/pictures.ts), painted after the page is written. */
const pic = (w, h, call, css = '') => `<canvas class="pic" data-w="${w}" data-h="${h}" data-call='${JSON.stringify(call)}' style="width:${w}px;${css}" aria-hidden="true"></canvas>`;
function paint() {
  for (const c of document.querySelectorAll('canvas.pic')) {
    const w = +c.dataset.w, h = +c.dataset.h, [name, ...args] = JSON.parse(c.dataset.call), k = 3;
    c.width = w * k; c.height = h * k;
    const x = c.getContext('2d'); x.scale(k, k);
    if (name[0] === '@') { if (name === '@motif') x.translate(30, 25); drawShapes(x, Tree.Scenes[name.slice(1)](...args, !!S.light), k); continue; }
    const list = Tree.Pictures[name](...args);
    drawShapes(x, S.light ? Tree.forDawn(list) : list, k);
  }
}
const LEAF0 = 'M0,0 C6,-8 18,-9 26,0 C18,9 6,8 0,0 Z';
/** Light mode as the app does it (`lc`); the round pictures (48) keep their night colours there. */
const lc0 = (s) => (S.light ? s.replace(/#([0-9a-f]{6})([0-9a-f]{2})?"/gi, (_, c, a) => `${dawn(`#${c}`, a ? parseInt(a, 16) / 255 : 1)}"`) : s);
const svg0 = (w, h, box, inner) => `<svg width="${w}" height="${h}" viewBox="${box}" fill="none" stroke-linecap="round" aria-hidden="true">${w === 48 ? inner : lc0(inner)}</svg>`;
const petals0 = (x, y, k, a = '#F7B7C4') => `<g transform="translate(${x} ${y}) scale(${k})">${[0, 72, 144, 216, 288].map((d) => `<ellipse cy="-7" rx="4" ry="7" fill="${a}" transform="rotate(${d})"/>`).join('')}<circle r="3.5" fill="#F0CF85"/></g>`;
const leaf0 = (x, y, r, k, c = '#8FD3AE') => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${k})" d="${LEAF0}" fill="${c}"/>`;
/** The drawings as they are in the app today. */
const OLD = {
  qada: () => svg0(200, 70, '0 0 220 76', '<path d="M10 62C60 56 100 46 150 36" stroke="#7A6546" stroke-width="4"/><path d="M46 56c-2 8-6 11-10 12-4-4-3-10 2-13 2-2 6-2 8 1z" fill="#9C8A63"/><path d="M84 46l22 0m-6-5l6 5-6 5" stroke="#F0CF85" stroke-width="1.6"/><circle cx="160" cy="34" r="26" fill="#F0CF8533"/><path d="M146 40C152 24 172 20 186 28 176 42 158 46 146 40z" fill="#8FD3AE"/><path d="M146 40C160 34 172 30 186 28" stroke="#E2BD6B" stroke-width="2"/>'),
  bud: (done) => svg0(22, 22, '0 0 24 24', done ? '<path d="M3 15C5 7 14 4 21 6 18 14 10 19 3 15z" fill="#8FD3AE"/><path d="M3 15c6-3 11-6 18-9" stroke="#E2BD6B" stroke-width="1.6"/>' : '<path d="M12 20c0-6-4-9-8-9 0 6 4 9 8 9z" fill="#9C8A63"/>'),
  sprout: () => svg0(48, 48, '0 0 48 48', '<path d="M24,40 C24,32 24,26 24,20" stroke="#7A6546" stroke-width="2.4"/><path d="M24,22 C18,20 15,14 17,8 C22,10 26,15 24,22 Z" fill="#C7A86A"/><path d="M24,28 C30,27 34,23 34,17 C29,17 25,21 24,28 Z" fill="#6FA585"/>'),
  new: () => svg0(48, 48, '0 0 52 52', '<path d="M10,30 C18,16 34,14 44,22 C34,34 18,36 10,30 Z" fill="#8FD3AE"/><path d="M10,30 C22,26 32,24 44,22" stroke="#1D5A43" stroke-width="1.2"/><path d="M20,26 l3,3 l6,-6" stroke="#0F2A20" stroke-width="2"/>'),
  back: () => svg0(48, 48, '0 0 54 54', '<path d="M27,46 C27,38 27,32 27,26" stroke="#9A7F55" stroke-width="2.6"/><path d="M27,28 C19,26 15,18 18,10 C25,12 30,19 27,28 Z" fill="#8FD3AE"/><path d="M27,28 C23,22 21,16 18,10" stroke="#E2BD6B" stroke-width="1.8"/><path d="M27,34 C35,33 40,27 40,19 C33,19 28,25 27,34 Z" fill="#5FB08A"/>'),
  sunnah: () => svg0(48, 48, '0 0 40 40', '<path d="M20,36 C20,28 20,22 20,16" stroke="#9A7F55" stroke-width="2.4"/><path d="M20,18 C14,16 11,10 13,4 C18,6 21,11 20,18 Z" fill="#8FD3AE"/><path d="M20,24 C25,23 28,19 28,14 C24,14 21,18 20,24 Z" fill="#C6F2D6"/><circle cx="28" cy="13" r="2.2" fill="#F0CF85"/>'),
  story: (n, bud) => svg0(340, 150, '0 0 340 150', `<path d="M0,130 C70,122 120,104 170,90 C200,80 240,74 300,56" stroke="#7A6546" stroke-width="5"/>${leaf0(50, 126, -160, 1, '#3E8A66')}${leaf0(104, 110, 150, 1, '#3E8A66')}${leaf0(76, 118, -110, 1, '#7CC9A0')}${n === 1 && !bud ? petals0(172, 80, 2.3, '#F3C4B2') : Array.from({ length: n }, (_, i) => petals0(80 + i * 56, 106 - i * 13.4, 1.5, '#F3C4B2')).join('')}${bud ? `<path transform="translate(${80 + n * 56} ${106 - n * 13.4})" d="M0,-8 C5,-4 5,4 0,8 C-5,4 -5,-4 0,-8 Z" fill="#9BE3B8" opacity=".7"/>` : ''}`),
  fruit: () => svg0(110, 110, '0 0 110 110', '<circle cx="55" cy="60" r="40" fill="#F2B65A33"/><circle cx="55" cy="62" r="26" fill="#E9AC54"/><path d="M55,36 C57,26 64,20 74,20" stroke="#6FBF8E" stroke-width="3"/><path d="M64,26 C70,18 80,18 86,24 C80,30 70,30 64,26 Z" fill="#5FB08A"/>'),
  blossom: () => svg0(44, 44, '-22 -22 44 44', petals0(0, 0, 1.25)),
  vine: (w, f) => { const y = (x) => 17 + 5 * Math.sin(x / 26), way = (to) => { let d = `M0 ${y(0)}`; for (let x = 4; x <= to; x += 4) d += `L${x} ${y(x).toFixed(1)}`; return d; }, g = w * f, n = Math.min(14, Math.floor(g / 22)); return svg0(w, 34, `0 0 ${w} 34`, `<path d="${way(w)}" stroke="#788C8266" stroke-width="3"/>${g > 2 ? `<path d="${way(g)}" stroke="#8FD3AE" stroke-width="3.5"/>` : ''}${Array.from({ length: n }, (_, i) => { const x = 10 + ((g - 14) * i) / Math.max(1, n - 1), up = i % 2 === 0, cy = y(x) + (up ? -5 : 5); return `<ellipse cx="${x}" cy="${cy}" rx="5.5" ry="2.6" fill="#8FD3AE" transform="rotate(${up ? -30 : 25} ${x} ${cy})"/>`; }).join('')}<circle cx="${Math.max(5, g)}" cy="${y(Math.max(5, g))}" r="4" fill="#F0CF85"/>`); },
  grow: () => svg0(300, 225, '0 0 200 150', `<path d="M20 135H180" stroke="#5a4a32" stroke-width="2"/><path d="M45 135V118" stroke="#7FC79E" stroke-width="3"/>${leaf0(45, 124, -150, 0.5)}${leaf0(45, 122, -30, 0.5)}<path d="M70 120l14 0m-4-4 4 4-4 4" stroke="#F0CF85" stroke-width="1.4"/><path d="M140 135C139 118 139 104 140 86M140 110C130 104 124 98 120 90M140 104C150 98 156 92 160 84M140 96C138 88 139 80 142 72" stroke="#8A6A43" stroke-width="3"/>${leaf0(120, 90, -120, 0.7)}${leaf0(160, 84, -50, 0.7)}${leaf0(142, 72, -95, 0.6)}${leaf0(128, 100, -170, 0.5, '#E2BD6B')}<circle cx="146" cy="64" r="5" fill="#F7B7C4"/><circle cx="118" cy="82" r="4" fill="#F2B65A"/>`),
  night: () => svg0(300, 225, '0 0 200 150', `<path d="M30 120 Q100 20 170 120" stroke="#F0CF8566" stroke-dasharray="3 5"/><circle cx="45" cy="98" r="14" fill="#1a2e40"/><path d="M50 92a8 8 0 1 0 0 12 6 6 0 0 1 0-12z" fill="#F0CF85"/><circle cx="100" cy="52" r="16" fill="#163128"/>${petals0(100, 52, 1)}<g transform="translate(155 98)"><circle r="14" fill="#2a2416"/><path d="M-8-5c3-1.5 5.5-1.5 8 0.5 2.5-2 5-2 8-0.5v11c-3-1.5-5.5-1.5-8 0.5-2.5-2-5-2-8-0.5zM0-4.5v11" stroke="#F0CF85" stroke-width="1.5"/></g>`),
  place: () => svg0(300, 219, '0 0 342 250', `<ellipse cx="171" cy="125" rx="120" ry="80" stroke="#F0CF8559" stroke-dasharray="2 7"/><circle cx="171" cy="118" r="70" fill="#F0CF8522"/><path d="M171,64 C146,64 128,82 128,106 C128,138 171,172 171,172 C171,172 214,138 214,106 C214,82 196,64 171,64 Z" fill="#1E3A30" stroke="#F0CF85" stroke-width="2"/><circle cx="171" cy="106" r="14" fill="#F0CF85"/>${leaf0(70, 140, -30, 1, '#3E8A66')}${leaf0(266, 150, 200, 1, '#3E8A66')}${leaf0(92, 70, 20, 1, '#3E8A66')}${leaf0(240, 70, 150, 1)}${leaf0(54, 110, -10, 1)}`),
  phone: () => svg0(300, 225, '0 0 200 150', `<rect x="45" y="10" width="110" height="130" rx="16" fill="#0d1f1a" stroke="#A9B5AE4d"/><rect x="57" y="22" width="40" height="5" rx="2.5" fill="#33443e"/><rect x="57" y="32" width="70" height="5" rx="2.5" fill="#33443e"/><rect x="57" y="42" width="55" height="5" rx="2.5" fill="#33443e"/><rect x="55" y="62" width="90" height="66" rx="12" fill="#163128" stroke="#F0CF8580"/><rect x="62" y="104" width="76" height="15" rx="7.5" fill="#F0CF85"/><circle cx="160" cy="30" r="14" fill="#1F4D3B"/><path d="M154 32a6 6 0 0 1 12 0v3h-12z M158 37h4" stroke="#F0CF85" stroke-width="1.6"/>`),
  day: (st) => svg0(300, 74, '0 0 300 74', `<path d="M2 45C60 30 110 53 160 40C210 26 250 25 298 36" stroke="#8F6A3E" stroke-width="7"/>${st.map((s, i) => { const x = S.en ? 30 + i * 60 : 270 - i * 60, y = 27; return s === 'on' ? `<path transform="translate(${x} ${y}) scale(1.6)" d="M-6 3C-3-5 5-7 8-6 6 1 0 5-6 3z" fill="#BDF0D4"/>` : s === 'now' ? `<ellipse cx="${x}" cy="${y - 2}" rx="6.5" ry="9.5" fill="#F0CF85"/>` : `<path transform="translate(${x} ${y + 4}) scale(1.2)" d="M0 6C-5 1-4-4 0-7 4-4 5 1 0 6z" fill="${s === 'qada' ? '#E8CF98' : '#6E7F74'}"/>`; }).join('')}`),
};
/** Before beside after, on the app's own ground. */
const pair = (title, note, a, b, h = '') => `<figure class="pair"><div class="ba" ${h ? `style="min-height:${h}px"` : ''}><div><small>${nw('قبل', 'Before')}</small>${a}</div><div class="now"><small>${nw('بعد', 'After')}</small>${b}</div></div><figcaption><b>${title}</b>${note}</figcaption></figure>`;
const oldCard = (h, d) => h.replace(/<canvas class="pic"[^>]*><\/canvas>/g, '').replace('<div class="art">', `<div class="art">${d}`);
const rows4 = () => [['maghrib', nw('أمس', 'Yesterday')], ['isha', nw('أمس', 'Yesterday')], ['fajr', nw('الجمعة ٢٥ ديسمبر', 'Friday 25 December')], ['asr', nw('الجمعة ٢٥ ديسمبر', 'Friday 25 December')]];
function qadaSheet(done, old) {
  const left = 4 - done;
  const title = left ? (S.en ? tx(done ? 'qada.left_other' : 'qada.listTitle_other', { n: left }) : tx(`${done ? 'qada.left' : 'qada.listTitle'}_${left === 2 ? 'two' : left === 1 ? 'one' : 'few'}`, { n: num(left) })) : tx('qada.allDone');
  const art = old ? OLD.qada() : pic(260, 68, ['qadaBranch', [0, 1, 2, 3].map((i) => (i < done ? 1 : 0))], S.en ? 'transform:scaleX(-1)' : '');
  return `<div class="sheet qs"><i class="grab"></i><div class="qa">${art}</div><h3>${esc(title)}</h3>${done ? '' : `<p>${esc(old ? tx('qada.listBody') : nw('لا بأس، المهم أن تعود. قضاؤها يعيد الورقة الذابلة خضراء بعرق ذهبي.', 'It\'s okay; what matters is coming back. Making it up turns the wilted leaf green, with a golden vein.'))}</p>`}<div class="in">${rows4().map(([p, d], i) => `<div class="qr ${i < done ? 'ok' : ''}"><span class="qi">${old ? OLD.bud(i < done) : pic(48, 48, ['mark', i < done ? 'golden' : 'wilted'], 'width:36px')}</span><div><b>${P(p)}</b><small>${d}</small></div>${i < done ? ico('check', 20) : `<button class="gold">${esc(tx('today.qadaDone'))}</button>`}</div>`).join('')}</div></div>`;
}
function treeAt(day, w, h, scale, top) { return `<canvas class="growpic" data-day="${day}" data-k="${scale}" data-top="${top}" width="${w * 3}" height="${h * 3}" style="width:${w}px;height:${h}px" aria-hidden="true"></canvas>`; }
const grown = {};
function growPics() {
  for (const c of document.querySelectorAll('canvas.growpic')) {
    const key = `${c.dataset.day}${S.light}`;
    if (!grown[key]) { const q = document.createElement('canvas'); q.width = 1170; q.height = 2370; const x = q.getContext('2d'); x.scale(3, 3); new Picture(Tree.buildLiving(Tree.sample(+c.dataset.day)), 3).draw(x, null); grown[key] = q; }
    const x = c.getContext('2d'), k = +c.dataset.k; x.scale(3, 3); x.translate(c.width / 6, -c.dataset.top * k); x.scale(k, k); x.drawImage(grown[key], -195, 0, 390, 790);
  }
}
/** The phone of the onboarding pictures, holding today's real prayer card. */
const mini = (w) => `<div class="mini" style="zoom:${w / 200}"><i></i><i style="width:78%"></i><i style="width:60%"></i><div class="mc">${pic(366, 118, ['cardBranch', 0], 'width:188px;position:absolute;top:0;inset-inline-end:0' + (S.en ? ';transform:scaleX(-1)' : ''))}<b>${esc(tx('onb.cardArtTitle'))}</b><span>${ico('check', 13)}${esc(tx('card.prayed').replace('✓', '').trim())}</span></div></div>`;
const jp = [[56, 40], [294, 118], [56, 196], [175, 292]];
const journeyBox = (old) => {
  const pts = S.en ? jp : jp.map(([x, y]) => [350 - x, y]);
  const curve = (l) => l.map(([x, y], i) => (i ? `C${l[i - 1][0]},${(l[i - 1][1] + y) / 2} ${x},${(l[i - 1][1] + y) / 2} ${x},${y}` : `M${x},${y}`)).join(' ');
  const line = old ? svg0(350, 340, '0 0 350 340', `<path d="${curve(pts)}" stroke="#9A7F55" stroke-width="3.2"/><path d="M${pts[3]}L${pts[3][0]} 340" stroke="#4D5A53" stroke-width="2.4" stroke-dasharray="3 7"/>${pts.slice(1).map((p, i) => leaf0((p[0] + pts[i][0]) / 2, (p[1] + pts[i][1]) / 2, i % 2 ? 40 : -140, 0.85, i % 2 ? '#BFEBD0' : '#8FD3AE')).join('')}`) : pic(350, 340, ['journeyVine', [...pts, [pts[3][0] + 1, 345]], 4]);
  const names = S.en ? ['The Elephant', 'Joseph', 'Quraysh'] : ['أصحاب الفيل', 'يوسف', 'قريش'];
  return `<div class="jb">${line}${pts.slice(0, 3).map(([x, y], i) => `<span class="jn" style="left:${x - 24}px;top:${y - 24}px">${old ? svg0(26, 26, '-13 -13 26 26', petals0(0, 0, 0.8)) : pic(44, 44, ['memoryBlossom'], 'width:40px')}</span><b style="top:${y - 13}px;${x < 175 ? 'left' : 'right'}:${(x < 175 ? x : 350 - x) + 32}px">${names[i]}</b>`).join('')}<div class="jt">${esc(tx('tonight.ready'))}</div></div>`;
};
const beats = (old) => `<div class="bts">${[0, 1].map((i) => `<div class="bt">${old ? svg0(20, 118, '0 0 20 118', `<path d="M10 0C13 30 13 50 10 59 7 70 7 95 10 118" stroke="#8F6E43" stroke-width="2.4"/><ellipse cx="${i ? 1.5 : 18.5}" cy="20" rx="2.6" ry="3.4" fill="#F0CF85"/><path d="${i ? 'M10 44C14 36 20 35 23 38 19 45 14 46 10 44Z' : 'M10 44C6 36 0 35-3 38 1 45 6 46 10 44Z'}" fill="#8FD3AE"/>`) : pic(30, 118, ['rail', 118, !!i])}<div class="box"><i style="width:36%"></i><i></i><i style="width:88%"></i><i style="width:60%"></i></div></div>`).join('')}</div>`;
/* The calendar: Rajab 1448 (10 Dec 2026 – 8 Jan 2027, Umm al-Qura), as the app marks it. */
const HM = () => nw('رجب', 'Rajab');
const calGrid = (sel = 0) => {
  const dow = X[L()].calendar.dow;
  const cells = Array.from({ length: 30 }, (_, i) => {
    const d = i + 1, wd = (4 + i) % 7, g = ((9 + i) % 31) + 1, white = d >= 13 && d <= 15;
    const mark = d === 27 ? 'ev' : white ? 'lf' : wd === 1 || wd === 4 ? 'ft' : '';
    return `<span class="cd ${wd === 5 ? 'fr' : ''} ${white ? 'wh' : ''} ${d === 17 ? 'td' : ''} ${d === sel ? 'sl' : ''}"><b>${num(d)}</b><small>${num(g)}</small><i class="${mark}"></i></span>`;
  }).join('');
  return `<div class="cg">${dow.map((d, i) => `<em class="${i === 5 ? 'fr' : ''}">${esc(d)}</em>`).join('')}${'<span></span>'.repeat(4)}${cells}</div>`;
};
const calNav = (cls = '') => `<div class="cn ${cls}"><button aria-label="${esc(tx('calendar.prevMonth'))}">${ico('go', 18, 'pv')}</button><div><b>${HM()} ${num(1448)}</b><small>${nw('ديسمبر ٢٠٢٦ – يناير ٢٠٢٧', 'December 2026 – January 2027')}</small></div><button aria-label="${esc(tx('calendar.nextMonth'))}">${ico('go', 18, 'nx')}</button></div>`;
const calKey = () => `<div class="ck"><span><i class="ev"></i>${esc(tx('calendar.legendEvent'))}</span><span><i class="lf"></i>${esc(tx('calendar.legendFast'))}</span><span><i class="no"></i>${esc(tx('calendar.legendNo'))}</span><u>${esc(tx('calendar.legendHelp'))}</u></div>`;
const moon = (s) => `<svg width="${s}" height="${s}" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" fill="${S.light ? '#D69A2E' : '#F0CF85'}"/><circle cx="15" cy="17" r="3" opacity=".12"/><circle cx="22" cy="29" r="4" opacity=".1"/><path d="M22 3A19 19 0 0 1 22 41A14.5 19 0 0 0 22 3z" fill="#0B1613" opacity="${S.light ? 0.3 : 0.72}"/></svg>`;
const bell = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/></svg>';
const calTop = (extra = '') => `<div class="ct"><button class="gear">${ico('go', 18, 'pv')}</button><h3>${esc(tx('calendar.islamicTitle'))}</h3>${extra}<button class="gear g">${bell}</button></div>`;
const calTabs = (on, three) => `<div class="cb">${[['month', tx('calendar.tabMonth')], ['next', tx('calendar.tabNext')], ...(three ? [['qada', nw('القضاء', 'Make up')]] : [])].map(([k, n]) => `<span class="${k === on ? 'on' : ''}">${esc(n)}${k === 'qada' ? `<i>${num(3)}</i>` : ''}</span>`).join('')}</div>`;
const calStrip = () => `<div class="cs">${moon(40)}<div><b>${num(17)} ${HM()} ${num(1448)}</b><small>${nw('السبت ٢٦ ديسمبر · باقٍ ١٣ يومًا من الشهر', 'Saturday 26 December · 13 days left in the month')}</small></div></div>`;
const owedN = () => nw('بقي عليك قضاء ٣ أيام', '3 days left to make up');
const calPage = (inner, cls = '') => dev(`<div class="cp ${cls}">${inner}</div>`);
const calA = () => calPage(`${calTop()}${calTabs('month')}${calStrip()}<div class="cc">${calNav()}${calGrid()}${calKey()}</div><button class="cq">${ico('lantern', 22)}<span><b>${owedN()}</b><small>${esc(tx('fasting.leftSub'))}</small></span>${ico('go', 18, 'nx')}</button>`);
const calB = (sel = 0) => {
  const day = sel
    ? `<div class="cdh"><b>${num(26)} ${HM()}</b><small>${nw('الاثنين ٤ يناير · بعد ٩ أيام', 'Monday 4 January · in 9 days')}</small></div><p><i class="lf"></i>${nw('صيام الاثنين، وصيامه مستحب.', 'A Monday: fasting it is recommended.')}</p><button class="crem">${bell}${esc(tx('calendar.remindMe'))}</button>`
    : `<div class="cdh"><b>${nw('اليوم', 'Today')}</b><small>${nw('السبت ٢٦ ديسمبر', 'Saturday 26 December')}</small><u>${esc(tx('calendar.legendHelp'))}</u></div><p>${esc(tx('calendar.season_rajab'))}</p><div class="cnh"><span>${esc(tx('calendar.upcoming'))}</span><u>${nw('الكل', 'See all')}</u></div>${[['ev', tx('calendar.ev_isra'), 10], ['ev', tx('calendar.season_shaban'), 14], ['ev', tx('calendar.ev_halfShaban'), 28]].map(([m, n, d]) => `<div class="cnx"><i class="${m}"></i><span>${esc(n)}</span><em>${d === 10 ? nw('بعد ١٠ أيام', 'in 10 days') : esc(tx('calendar.inDays', { n: num(d) }))}</em></div>`).join('')}`;
  return calPage(`${calTop(`<button class="gear g lanb" aria-label="${owedN()}">${ico('lantern', 21)}<i>${num(3)}</i></button>`)}<div class="chero">${moon(58)}<div><b>${num(17)} ${HM()}</b><small>${nw('باقٍ ١٣ يومًا من الشهر', '13 days left in the month')}</small></div></div>${calNav('bare')}${calGrid(sel || 17)}<div class="cday">${day}</div>`, 'open');
};
const calC = (tab) => calPage(`${calTop()}${calTabs(tab, 1)}${tab === 'month' ? `${calStrip()}<div class="cc">${calNav()}${calGrid()}${calKey()}</div><p class="chint">${esc(tx('calendar.tapHint'))}</p>` : `<div class="cown">${ico('lantern', 40)}<strong>${num(3)}</strong><b>${nw('أيام عليك قضاؤها', 'days to make up')}</b><small>${esc(tx('fasting.leftSub'))}</small><button class="gb">${esc(tx('fasting.madeUp'))}</button></div><h4>${nw('أيام قريبة يُستحب صيامها', 'Coming days good for fasting')}</h4><div class="clist">${[[nw('الاثنين', 'Monday'), nw('١٩ رجب · ٢٨ ديسمبر', '19 Rajab · 28 December'), nw('بعد يومين', 'in 2 days')], [nw('الخميس', 'Thursday'), nw('٢٢ رجب · ٣١ ديسمبر', '22 Rajab · 31 December'), nw('بعد ٥ أيام', 'in 5 days')], [nw('الاثنين', 'Monday'), nw('٢٦ رجب · ٤ يناير', '26 Rajab · 4 January'), nw('بعد ٩ أيام', 'in 9 days')]].map(([a, b, c]) => `<div><i class="lf"></i><span><b>${a}</b><small>${b}</small></span><em>${c}</em></div>`).join('')}</div><button class="cq">${ico('book', 22)}<span><b>${nw('السجل والأسباب والفدية', 'Record, reasons and fidya')}</b></span>${ico('go', 18, 'nx')}</button>`}`);
const calNow = () => calPage(`${calTop()}${calTabs('month')}<div class="cbad">${esc(tx('fasting.row'))}</div><div class="ccut">${calStrip()}<div class="cc">${calNav()}${calGrid()}${calKey()}</div></div>`);
function cal() {
  $('calways').innerHTML =
    fig('أ · الشهر كاملًا، والقضاء سطر تحته', 'سطر واحد نحيف أسفل الشهر، فيه ما بقي عليك. لا يظهر إن لم يكن عليك شيء.', calA()) +
    fig('ب · اليوم تحت الشهر', 'بلا تبويبات ولا نافذة منبثقة: اضغط يومًا فتقرأ عنه أسفل الشهر. والقضاء فانوس في الأعلى عليه العدد.', calB()) +
    fig('ج · تبويب للقضاء', 'الشهر وحده في تبويبه، والقضاء في تبويب ثالث عليه العدد.', calC('month'));
  $('calmore').innerHTML =
    fig('الآن', 'سطر القضاء يأخذ نصف الشاشة، والشهر مقطوع.', calNow()) +
    fig('ب · بعد الضغط على يوم', 'يتبدل ما تحت الشهر وحده، ومعه التذكير.', calB(26)) +
    fig('ج · تبويب القضاء', 'العدد، وزرّ «قضيت يومًا»، وأقرب الأيام المناسبة.', calC('qada'));
}
// ------------------------------------------------------------------ a card of its own for everything
const N1 = (n) => num(n);
/** t title, s line, a answers, x can be put away, now: it passes soon. */
const U = {
  iftar: { now: 1, t: () => tx('ramadan.iftarTitle'), s: () => tx('ramadan.iftarDua').split(' · ')[0], x: 1 },
  eid: { now: 1, t: () => tx('ramadan.eidTitle'), s: () => tx('ramadan.eidSub', { n: N1(28) }), x: 1 },
  suhoor: { now: 1, t: () => tx('ramadan.suhoorTitle'), s: () => tx('ramadan.suhoorBody', { min: N1(40) }), x: 1 },
  fridayHour: { now: 1, t: () => nw('ساعة الإجابة', 'The hour of acceptance'), s: () => nw('حتى المغرب ٥:٠٢', 'Until Maghrib 5:02'), a: () => [nw('اقرأ الحديث', 'Read the hadith')], x: 1 },
  duha: { now: 1, t: () => nw('وقت الضحى', 'Duha time'), s: () => nw('ركعتان أو أكثر بعد ارتفاع الشمس', 'Two rakaat or more once the sun has risen'), a: () => [nw('صليت', 'I prayed')], x: 1 },
  qiyam: { now: 1, t: () => nw('قيام الليل', 'Night prayer'), s: () => nw('ثلث الليل الأخير وقت الاستجابة', 'The last third of the night is a time of answered prayers'), a: () => [nw('صليت', 'I prayed')], x: 1 },
  travel: { t: () => tx('travel.ask', { city: nw('الإسكندرية', 'Alexandria') }), s: () => tx('travel.askSub', { km: N1(180), from: nw('القاهرة', 'Cairo') }), a: () => [tx('travel.update'), tx('travel.stay', { city: nw('القاهرة', 'Cairo') })] },
  excused: { t: () => tx('excusedCard.title'), s: () => tx('excusedCard.note'), a: () => [tx('excusedCard.yes'), tx('excusedCard.no')] },
  spell: { t: () => nw('أيام الفطر · اليوم ٣', 'Days not fasting · day 3'), s: () => nw('أيام حتى الآن: ٣', 'Days so far: 3'), a: () => [nw('عدت للصيام', 'Fasting again')] },
  fast: { t: () => tx('ramadan.fastTitle'), s: () => tx('ramadan.fastSub'), a: () => [tx('ramadan.fasted'), nw('أفطرت', 'I did not fast')] },
  fastYesterday: { t: () => nw('هل صمت أمس؟', 'Did you fast yesterday?'), s: () => nw('١٤ رمضان', '14 Ramadan'), a: () => [tx('ramadan.fasted'), nw('أفطرت', 'I did not fast')], x: 1 },
  ramadanAsk: { t: () => tx('ramadan.askStart'), a: () => [tx('ramadan.seen'), tx('ramadan.notSeen')] },
  qada: { t: () => tx('today.qadaRecord'), s: () => nw('صلاتان لم تُسجَّلا · المغرب، العشاء', '2 prayers not logged · Maghrib, Isha'), a: () => [tx('today.qadaRecordBtn')] },
  azkarMorning: { t: () => tx('azkar.morning'), s: () => tx('azkar.morningTitle'), x: 1 },
  azkarEvening: { t: () => tx('azkar.evening'), s: () => tx('azkar.eveningTitle'), x: 1 },
  hadith: { t: () => tx('dailyHadith.title'), s: () => nw('«الكلمة الطيبة صدقة» · متفق عليه', '“A good word is charity” · Agreed upon'), x: 1 },
  jumuah: { t: () => nw('الجمعة اليوم', 'It’s Friday'), s: () => nw('اغتسل وبكّر واقرأ سورة الكهف', 'Take a bath, go early and read Surat al-Kahf'), x: 1 },
  tomorrowFast: { t: () => nw('غدًا: الاثنين', 'Tomorrow: Monday'), s: () => tx('calendar.remindBody'), x: 1 },
  occasion: { t: () => tx('calendar.occT_witr'), s: () => tx('calendar.occB_witr'), x: 1 },
  fastQada: { t: () => nw('بقي عليك قضاء ٣ أيام', '3 days left to make up'), s: () => tx('fasting.leftSub') },
  fastReview: { t: () => tx('fasting.reviewCard'), s: () => nw('أيام لم تُجب عنها: ٤', 'Days without an answer: 4') },
  weekly: { t: () => nw('هذا الأسبوع نبتت ٢٤ ورقة وتفتحت زهرتان', 'This week 24 leaves grew and 2 blossoms opened'), a: () => [tx('weekly.button')], x: 1 },
  invite: { t: () => nw('هل توقظ غصن الظهر؟', 'Shall we wake the Dhuhr branch?'), s: () => nw('ما شاء الله، أغصانك ثابتة', 'Masha’Allah, your limbs are steady') },
  season: { t: () => nw('موسم جديد', 'A new season'), s: () => nw('ابدأ من حيث أنت', 'Start from where you are') },
  backup: { t: () => tx('backup.remindTitle'), s: () => tx('backup.remindSub'), a: () => [tx('backup.save')], x: 1 },
};
const GROUPS = () => [[nw('الآن', 'Now'), ['iftar', 'eid', 'suhoor', 'fridayHour', 'duha', 'qiyam']], [nw('ينتظر جوابك', 'Needs your answer'), ['travel', 'excused', 'spell', 'fast', 'fastYesterday', 'ramadanAsk', 'qada']], [nw('من اليوم', 'From today'), ['azkarMorning', 'azkarEvening', 'hadith', 'jumuah', 'tomorrowFast', 'occasion']], [nw('على مهلك', 'When you can'), ['fastQada', 'fastReview', 'weekly', 'invite', 'season', 'backup']]];
const DAYS = { plain: ['duha', 'qada', 'travel', 'azkarMorning', 'hadith', 'fastQada', 'invite', 'backup'], ramadan: ['iftar', 'fastYesterday', 'azkarEvening', 'occasion', 'hadith'], excused: ['excused', 'fastQada', 'season'] };
const skyOf = (k) => { const s = Tree.Scenes.SCENES[k], [a, b] = S.light ? s.day : s.night; return `--a:${a};--b:${b};--t:${S.light ? dawn(s.tint) : s.tint}`; };
/** The object with room around it, so its light is never cut. */
const obj = (k, w) => `<div class="obj" style="width:${w}px;height:${w / 1.2}px">${pic(180, 150, ['@motif', k], `width:${w * 1.5}px;height:${w * 1.25}px;margin:${-w * 0.2083}px ${-w * 0.25}px`)}</div>`;
const land0 = (k, w, h) => pic(w, h, ['@backdrop', Tree.Scenes.SCENES[k].ground, w, h], 'width:100%;height:100%');
const uacts = (c) => { const a = c.a?.(); return a ? `<div class="uac">${gold(a[0])}${a[1] ? glass(a[1]) : ''}</div>` : ''; };
const uend = (c) => (c.x ? shutX : c.a ? '' : `<span class="ugo">${ico('go', 18, 'flip')}</span>`);
/** The first of the list is the large one. */
const UCARD = {
  a: (k) => { const c = U[k]; return `<div class="ua ${c.now ? 'now' : ''}" style="${skyOf(k)}"><div class="ubg">${land0(k, 354, 124)}</div><div class="uob">${obj(k, c.x ? 108 : 122)}</div><div class="utx"><b>${esc(c.t())}</b>${c.s ? `<small>${esc(c.s())}</small>` : ''}${uacts(c)}</div>${uend(c)}</div>`; },
  b: (k, i) => { const c = U[k], w = !i; return `<div class="ub ${w ? 'wide' : ''} ${c.now ? 'now' : ''}" style="${skyOf(k)}"><div class="uwin"><div class="ubg">${land0(k, w ? 354 : 170, w ? 168 : 132)}</div>${obj(k, w ? 168 : 126)}</div><b>${esc(c.t())}</b>${c.s ? `<small>${esc(c.s())}</small>` : ''}${uacts(c)}${c.x ? shutX : ''}</div>`; },
  c: (k, i) => { const c = U[k]; return `<div class="uc f${Object.keys(U).indexOf(k) % 6} ${i % 2 ? 'odd' : ''} ${c.now ? 'now' : ''}" style="${skyOf(k)}"><div class="umd"><div>${obj(k, 78)}</div></div><div class="utx"><b>${esc(c.t())}</b>${c.s ? `<small>${esc(c.s())}</small>` : ''}${uacts(c)}</div>${uend(c)}</div>`; },
};
const ulist = (d, ks) => `<div class="ul u${d}l">${ks.map((k, i) => UCARD[d](k, i)).join('')}</div>`;
const udrawer = (d, ks) => `<div class="scrim dim"></div><div class="drawer"><svg class="crest" viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true"><path d="${CREST}"/></svg><div class="dbody"><div class="dart">${pic(366, 118, ['cardBranch', 0], 'width:100%')}</div><h3>${nw('ما ينتظرك', 'Waiting for you')}</h3><div class="din">${ulist(d, ks)}</div></div></div>`;
/** Today at the size of a phone: the ring and the tree take what the words leave; the names keep their size. */
function today1(w, h, o = {}) {
  const topIn = h > 700 ? 36 : 24, bot = h > 700 ? 24 : 12, low = S.big ? 128 : 104, room = h - topIn - bot - low - 108;
  const s = Math.max(0.72, Math.min(room / 528, w / 375)), spare = Math.max(0, room - 528 * s), y0 = topIn + spare * 0.45, at = y0 + 528 * s + spare * 0.3;
  return `<div class="fit" data-w="${o.w || w}"><div class="dev uqd" dir="${dir()}" style="width:${w}px;height:${h}px;--p:${o.p || 0};--k:${1 / s}">${bars}<div class="cam"></div><div class="home"></div>${scene(`left:${(w - 390 * s) / 2}px;top:${y0}px;transform:scale(${s})`)}${headRow(o.x)}<div class="low" style="top:${at}px"><div class="goal">${esc(leftLine())}</div>${LIST.story[1]()}</div>${o.glow ? peek(o.n).replace('class="peek', 'class="peek glow') : peek(o.n)}${tabs()}${o.d || ''}</div></div>`;
}
function unique() {
  $('uqtoday').innerHTML =
    fig('هاتف صغير، ٣٦٠ × ٦٤٠', 'الحلقة والشجرة تصغران معًا، وأسماء الصلوات والكلام بحجمها. لا تمرير.', today1(360, 640, { n: 8, w: 412 })) +
    fig('هاتفك S26، ٣٦٠ × ٧٨٠', 'بطاقة القصة وحدها تحت الشجرة. القوس يحمل العدد، ويضيء حين يكون في الداخل شيء وقته الآن.', today1(360, 780, { n: 8, glow: 1, w: 412 })) +
    fig('هاتف طويل، ٤١٢ × ٩١٥', 'الشجرة تكبر قليلًا بدل أن يبقى فراغ.', today1(412, 915, { n: 8 }));
  const T = { a: ['أ · مشاهد', 'كل بطاقة لوحة لها سماؤها وشيؤها. الأغنى بالألوان.'], b: ['ب · نوافذ', 'نوافذ مقوسة، اثنتان في الصف، والأعجل نافذة عريضة. الأجمل، والأطول في التمرير.'], c: ['ج · ثمار الغصن', 'غصن ينزل، وعليه كل بطاقة بشكلها ولونها. الأهدأ، وتظهر فيه أكثر البطاقات معًا.'] };
  $('uqopen').innerHTML = Object.keys(T).map((d) => fig(T[d][0], T[d][1], today1(390, 844, { n: 8, p: 1, d: udrawer(d, DAYS.plain) }))).join('');
  $('uqall').innerHTML = Object.keys(T).map((d) => fig(T[d][0], '', `<div class="fit" data-w="390"><div class="dev part uboard" dir="${dir()}">${GROUPS().map(([n, ks]) => lab(n) + ulist(d, ks)).join('')}</div></div>`)).join('');
  $('uqram').innerHTML = Object.keys(T).map((d) => fig(`${T[d][0]} · مساء رمضان`, '', today1(390, 844, { n: 5, p: 1, d: udrawer(d, DAYS.ramadan) }))).join('');
  $('uqexc').innerHTML = Object.keys(T).map((d) => fig(`${T[d][0]} · أيام العذر`, '', today1(390, 844, { n: 3, p: 1, x: 1, d: udrawer(d, DAYS.excused) }))).join('');
  $('uqwide').innerHTML = Object.keys(T).map((d) => fig(`${T[d][0]} · بالعرض`, '', dev(`${scene('left:56px;top:-84px;transform:scale(.86);' + (S.en ? '' : 'left:auto;right:56px;transform-origin:100% 0'))}<div class="side"></div><div class="col">${udrawer(d, DAYS.plain)}</div>`, { land: 1, nobar: 1, cls: 'wd2' }).replace('class="dev', 'style="--p:1" class="dev'))).join('') + fig('لا شيء ينتظر', 'القوس خط ذهبي بلا عدد.', dev(day(1, {}, { n: 0 }).match(/<div class="drawer">[\s\S]*/)[0].replace(/<\/div><\/div>$/, ''), { part: 1, cls: 'part uempty' }));
}
/** The stem of ج: the tree's own wood, as long as its list. */
function stems() { document.querySelectorAll('.ucl').forEach((l) => { const h = Math.round(l.scrollHeight / 10) * 10; l.insertAdjacentHTML('afterbegin', `<div class="ustem">${pic(60, h, ['@stem', h])}</div>`); }); }
function graphics() {
  const phone = (inner) => dev(`${scene('left:0;top:46px')}<div class="scrim"></div>${inner}`);
  $('gqada').innerHTML = fig(nw('قبل', 'Before'), 'ورقة بنية بلا ملامح وسهم، ونقطة في كل صف.', phone(qadaSheet(0, 1))) + fig(nw('بعد', 'After'), 'لكل صلاة فائتة ورقة ذابلة على الغصن، كما هي على شجرتك.', phone(qadaSheet(0))) + fig('بعد قضاء اثنتين', 'كل «قضيت» تُحيي ورقة: تخضرّ وترتفع ويظهر عرقها الذهبي.', phone(qadaSheet(2)));
  const swap = (h, k) => h.replace(/(<div class="med ">).*?(<\/div>)/, `$1${pic(48, 48, ['mark', k], 'width:42px')}$2`), old = (h, k) => h.replace(/(<div class="med ">).*?(<\/div>)/, `$1${OLD[k]()}$2`);
  $('gcards').innerHTML = fig(nw('قبل', 'Before'), 'غصن خط واحد وورق مسطّح.', phone(oldCard(old(KINDS.comeback[2](), 'back'), branch(1)))) + fig(nw('بعد', 'After'), 'خشب بحُبيباته وورق بنصفه المضيء وزهر على سيقانه. الكلام والأزرار كما هي.', phone(swap(KINDS.comeback[2](), 'back'))) + fig('بعد «صليت»', 'الورقة الجديدة مضيئة بعرق ذهبي.', phone(swap(doneCard(false), 'new')));
  const M = [['sprout', 'wilted', 'سُجّلت قضاءً', 'ورقة ذابلة، وليست ميتة'], ['sprout', 'bud', 'قبل نهاية الوقت', 'برعم ذهبي: صلاة لم تتفتح بعد'], ['back', 'back', 'فرصة العودة', 'الذابلة تحت، والجديدة فوقها'], ['new', 'new', 'بعد «صليت»', 'ورقة مضيئة وعليها ندى'], ['sunnah', 'sunnah', 'السنّة', 'غصين صغير بأربع أوراق']];
  $('gmarks').innerHTML = M.map(([a, b, t, n]) => pair(t, n, `<div class="med big">${OLD[a]()}</div>`, `<div class="med big">${pic(48, 48, ['mark', b], 'width:60px')}</div>`)).join('');
  $('gstory').innerHTML = pair('نهاية قصة من جزء واحد', '', OLD.story(1, 0), pic(340, 150, ['storyBranch', 1, false])) + pair('قصة قرأت منها جزأين', 'البرعم المغلق هو الجزء التالي.', OLD.story(2, 1), pic(340, 150, ['storyBranch', 2, true])) + pair('الغصن بجانب بطاقات القصة', '', beats(1), beats(0)) + pair('طريق القصص', 'الساق خشب مورق حتى قصة الليلة، ثم فرع رفيع عارٍ ينتظر.', journeyBox(1), journeyBox(0));
  const W = 320;
  $('gmem').innerHTML = pair('ثمرة إنجاز', 'حين تضغط ثمرة على شجرتك.', OLD.fruit(), pic(110, 110, ['memoryFruit', false], 'width:150px')) + pair('ثمرة الختمة', 'كانت مثل غيرها. صارت الرمانة نفسها التي على الشجرة.', OLD.fruit(), pic(110, 110, ['memoryFruit', true], 'width:150px')) + pair('زهرة قصة', '', OLD.blossom(), pic(44, 44, ['memoryBlossom'], 'width:64px'));
  const flip = S.en ? '' : 'transform:scaleX(-1)', v = (f) => pic(W, 40, ['vine', W, f], flip), o = (f) => `<div style="${flip}">${OLD.vine(W, f)}</div>`;
  $('gvine').innerHTML = pair('ساق السورة والختمة', 'أول القراءة، ثم نصفها، ثم تمامها وقد أزهرت.', `<div class="vs">${o(0.12)}${o(0.55)}${o(1)}</div>`, `<div class="vs">${v(0.12)}${v(0.55)}${v(1)}</div>`) + (() => { const st = ['on', 'qada', 'on', 'now', 'up']; return pair('ودجت «الغصن» وغصن اليوم', 'صلاة مؤداة، وفائتة، ومؤداة، والآن، ولم يحن وقتها.', `<div class="wg">${OLD.day(st)}</div>`, `<div class="wg">${pic(300, 74, ['dayBranch', st, !S.en])}</div>`); })();
  $('gonb').innerHTML = pair('الشجرة تنمو', 'شجرة التطبيق الحقيقية: أول يوم، ثم بعد أشهر.', OLD.grow(), `<div class="gr">${treeAt(1, 130, 250, 0.72, 270)}${ico('go', 22, 'flip')}${treeAt(200, 230, 250, 0.44, 60)}</div>`) + pair('بطاقة الصلاة', 'هاتف فيه البطاقة الحقيقية. والرسم نفسه أصغر في صفحة التذكير.', OLD.phone(), mini(200)) + pair('قصة كل ليلة', 'من برعم إلى زهرة فوق كتاب مفتوح.', OLD.night(), pic(200, 150, ['nightStory'], 'width:300px;' + flip)) + pair('مكان الصلاة', 'علامة المكان تنبت من الأرض، وفي نافذتها أول نبتة.', OLD.place(), pic(342, 250, ['placePin'], 'width:310px'));
}

function next() {
  cal();
  graphics();
  center();
  unique();
  $('fastcards').innerHTML =
    fig('كل يوم في رمضان بعد العصر', 'السؤال نفسه، ومعه زرّ «أفطرت». يظهر حتى لو كانت هناك صلاة تنتظر القضاء.', LIST.fast[1]()) +
    fig('في اليوم التالي', 'إن لم تُجب أمس، يمكنك أن تجيب اليوم.', tc('lantern', nw('هل صمت أمس؟', 'Did you fast yesterday?'), nw('١٤ رمضان', '14 Ramadan'), { x: 1, acts: [tx('ramadan.fasted'), nw('أفطرت', 'I did not fast')] })) +
    fig('بعد رمضان', 'سطر واحد يفتح صفحة القضاء.', tc('lantern', nw('بقي عليك قضاء ٣ أيام', '3 days left to make up'), nw('من رمضان ١٤٤٧', 'From Ramadan 1447')));
  const behind = `<div class="pgs" style="padding:52px 18px 0">${dateGear()}${LIST.fast[1]()}</div><div class="scrim"></div>`;
  $('fastwhy').innerHTML =
    fig('الرجل: خمسة أزرار', 'السبب، ثم المدة: «اليوم فقط» أو «أكثر من يوم». جرّب الضغط.', dev(behind + whySheet(0, 'travel', 'many'))) +
    fig('المرأة: زرّ سادس', 'الحيض والنفاس ليسا في القائمة. مكانهما «أيام العذر» وحدها، والسطر الأخير يفتحها.', dev(behind + whySheet(1, 'baby', 'many'))) +
    fig('المرض: سؤال واحد', '«نعم» قضاء، و«لا» إطعام مسكين، ومدته «كل رمضان» بلا سؤال يومي.', dev(behind + whySheet(0, 'ill'))) +
    fig('السؤال اليومي', 'مثل سؤال «أيام العذر»: بلا صوت، مرة في اليوم، في الوقت نفسه. ولا يذكر السبب.', dev(other + '<div class="scrim"></div>' + card(head('lantern', nw('رمضان', 'Ramadan'), nw('هل عدت إلى الصيام؟', 'Are you fasting again?'), '', 0), `<p class="txt">${nw('إن عدت، لا يُحسب عليك اليوم. وإن لم تعد، يُحسب يوم آخر ونسألك غدًا في الوقت نفسه.', 'If you are, today is not counted. If not, one more day is counted and we ask again tomorrow at the same time.')}</p><p class="fine">${esc(tx('excusedCard.note'))}</p>`, gold(nw('نعم، عدت', 'Yes, I am')) + glass(tx('excusedCard.no'))))) +
    fig('في «اليوم» أثناءها', 'سطر واحد بدل «صمت اليوم؟». تنتهي بضغطة في أي وقت، أو وحدها يوم العيد. والصلاة كما هي.', dev(`<div class="frames" style="gap:10px">${tc('lantern', nw('أيام الفطر · اليوم ٣', 'Days not fasting · day 3'), nw('عليك ٣ أيام حتى الآن', '3 days so far'), { one: nw('عدت للصيام', 'Fasting again') })}</div>`, { part: 1, cls: 'part' })) +
    fig('مراجعة الشهر يوم العيد', 'مرة واحدة. الأيام التي لم تُجب عنها لا تُحسب عليك وحدها، بل تسألك عنها.', pg(nw('راجع رمضان', 'Review Ramadan'), `<div class="sc"><div class="pd">${month(0, 1)}</div></div>` + lab(nw('يومان بلا جواب', 'Two days without an answer')) + sc([16, 22].map((d) => `<div class="rw"><div><b>${num(d)} ${nw('رمضان', 'Ramadan')}</b></div><div class="ch" style="flex:none"><button>${tx('ramadan.fasted')}</button><button>${nw('أفطرت', 'Not fasted')}</button></div></div>`)) + gold(nw('تم', 'Done')) + `<button class="link">${nw('لاحقًا', 'Later')}</button>`));
  $('fastpage').innerHTML =
    fig('صفحة القضاء، للرجل', 'ما عليك أولًا، ثم أيام كل رمضان بسببها.', pg(nw('قضاء رمضان', 'Ramadan make-up'), owedPage(0))) +
    fig('صفحة القضاء، للمرأة', 'أيام العذر دخلت وحدها، ولا تتكرر، وتُعدَّل من «أيام العذر» فقط. وأثناءها لا يسألها التطبيق عن الصيام.', pg(nw('قضاء رمضان', 'Ramadan make-up'), owedPage(1))) +
    fig('الفدية', 'لها عددها وزرّها، ولا تختلط بالقضاء.', pg(nw('قضاء رمضان', 'Ramadan make-up'), sum([[1, Q(), nw('يوم', 'day')], [30, nw('فدية', 'Fidya'), nw('إطعام مسكين', 'meals')]]) + lab(nw('الفدية', 'Fidya')) + sc([row('', nw('٣٠ يومًا · كبر السن', '30 days · old age'), nw('إطعام مسكين عن كل يوم', 'Feed one poor person for each day'), `<button class="fix">${nw('أخرجتها', 'Paid')}</button>`)]) + `<div class="toast"><div class="tt"><b>${nw('قُضي يوم. تقبّل الله', 'One day made up. May Allah accept it')}</b></div><button class="link">${tx('card.undo')}</button></div>`));
  $('hadiths').innerHTML =
    fig('مكتبة الحديث', 'البحث والأدعية كما هما اليوم، ثم العبادات بترتيب كتب الفقه، ثم الأقسام السبعة.', pg(tx('hadith.title'), libPage())) +
    fig('داخل باب «الصيام»', 'بترتيب كتب الفقه، وعدد أحاديث كل باب.', pg(nm(lib().chapter), chapPage())) +
    fig('«فضل الصيام»', 'كل حديث بمصدره ودرجته، لأنها لم تعد كلها «متفق عليه».', pg(nm(lib().sub), listPage()));
  const h = lib().daily;
  $('hadiths2').innerHTML = fig('بطاقة حديث اليوم', 'المصدر والدرجة فقط. اسم الموقع في صفحة المصادر وحدها.', dev(other + '<div class="scrim"></div>' + card(head('hadith', nm(lib().dailyCat), tx('dailyHadith.title')), `<div class="box"><p class="txt" dir="auto">${esc((S.en && h.xen) || h.x)}</p><p class="fine">${esc(S.en && h.ken ? `${h.ken} · ${h.gen}` : `${h.k} · ${h.g}`)}</p></div><p class="fine">${esc(tx('dailyHadith.note'))}</p>`, gold(tx('dailyHadith.read')) + glass(tx('dailyHadith.ok'))))) +
    fig('صفحة المصادر في الإعدادات', 'المكان الوحيد الذي يظهر فيه اسم الموقع ورقم الإصدار.', pg(nw('المصادر', 'Sources'), sc([row('hadith', nw('الأحاديث وشرحها', 'Hadith and their explanation'), nw('HadeethEnc.com، مركز رواد الترجمة. العربية v1.9.0 (٢٣ ديسمبر ٢٠٢٦)، الإنجليزية v1.25.0 (١٠ مايو ٢٠٢٦). النص بلا تغيير.', 'HadeethEnc.com, Rowwad Translation Center. Arabic v1.9.0 (23 December 2026), English v1.25.0 (10 May 2026). Text unchanged.'), ''), row('book', nw('نص القرآن', 'Quran text'), 'Tanzil', '')])));
  $('langs').innerHTML = fig('عموديًا', 'الاختيار يبدأ بلغة الهاتف.', lpage('c')) + fig('بالعرض', '', lpage('c', { land: 1 }));
}
function draw() {
  colours();
  const open = [...document.querySelectorAll('#stage details')].map((d) => d.open);
  $('kinds').innerHTML = Object.entries(KINDS).map(([k, [n]]) => `<button data-kind="${k}" aria-pressed="${k === S.kind}">${n}</button>`).join('');
  document.querySelectorAll('[data-set]').forEach((b) => b.setAttribute('aria-pressed', String(S[b.dataset.set] === +b.dataset.v)));
  const c = cardNow, dim = S.done === 'shut' ? '' : '<div class="scrim"></div>';
  $('stage').innerHTML = fig('أندرويد، طولي', KINDS[S.kind][1], dev(`${other}${dim}${c()}`)) +
    `<div class="frames">${fig('أندرويد، بالعرض', 'فوق أي تطبيق: النص يتحرك، والأزرار في مكانها.', dev(`${other}${dim}${c()}`, { land: 1, nobar: 1 }))}${fig('آيفون، بالعرض', 'داخل التطبيق، بعيدًا عن الكاميرا والشريط السفلي.', dev(`${scene('left:50%;margin-left:-195px;top:-110px')}${dim}${c()}`, { land: 1, ios: 1, nobar: 1 }))}</div>`;
  document.querySelectorAll('#stage details').forEach((d, i) => { if (open.length && drawn === S.kind + S.done) d.open = open[i]; });
  drawn = S.kind + S.done;

  $('ios').innerHTML =
    fig('الإشعار', 'الأزرار تظهر بالضغط المطوّل. الإجابة تفتح التطبيق وتُسجَّل.', dev(`<div class="lk">${lockTop('')}<div style="margin-top:auto;width:100%;display:grid;gap:10px">${notif(tx('card.notifAdhanTitle', asr()), tx('card.notifAdhanBody', asr()))}<div class="nb"><span>${esc(tx('card.prayed').replace('✓ ', ''))}</span><span>${esc(tx('card.later'))}</span><span>${esc(tx('card.qada'))}</span></div></div></div>`, { ios: 1, cls: 'wall', nobar: 1 })) +
    fig('البطاقة داخل التطبيق', 'تظهر عند فتح التطبيق والصلاة لم تُجَب بعد.', dev(`${scene('top:44px;left:0')}<div class="scrim"></div>${KINDS.reask[2]()}`, { ios: 1 })) +
    fig('حتى لا يتوقف الأذان', 'يحفظ آيفون نحو ١٠ أيام من الأذان. إن لم يُفتح التطبيق يصل هذا قبل أن تنتهي.', dev(`<div class="lk">${lockTop('')}<div style="margin-top:auto;width:100%">${notif(nw('افتح التطبيق ليستمر الأذان', 'Open the app to keep the adhan going'), nw('نحضّر لك مواقيت الأيام القادمة.', 'We will prepare the times for the coming days.'))}</div></div>`, { ios: 1, cls: 'wall', nobar: 1 }));

  $('list').innerHTML = Object.values(LIST).map(([n, f]) => `<figure><figcaption>${n}</figcaption>${f()}</figure>`).join('');

  $('wideToday').innerHTML = fig('أندرويد وآيفون', 'إن كثرت البطاقات تحركت وحدها، والتبويبات ثابتة.', dev(`${scene('left:56px;top:-84px;transform:scale(.86);' + (S.en ? '' : 'left:auto;right:56px;transform-origin:100% 0'))}<div class="side">${dateGear()}<div class="goal">${esc(leftLine())}</div><div class="more">${LIST.story[1]()}${LIST.qada[1]()}</div>${tabs()}</div>`, { land: 1, nobar: 1 }));

  $('others').innerHTML =
    fig('المصحف والقصص', 'عمود واحد في الوسط بعرض مريح للعين.', dev(`<div class="page">${top(nw('سورة الإخلاص', 'Al-Ikhlas'), ico('speaker'))}<p class="quran">${X.surah.basmala}</p><p class="quran">${X.surah.ar.map((a, i) => `${a} ﴿${'٠١٢٣٤'[i + 1]}﴾`).join(' ')}</p>${S.en ? `<p class="fine mid">${esc(X.surah.en.join(' ').replace(/\[\d+\]/g, ''))}</p>` : ''}</div>`, { land: 1, nobar: 1 })) +
    fig('الأذكار', 'عمودان، والعدّ بالضغط على البطاقة.', dev(`<div class="page">${top(tx('azkar.morning'), `<span class="g">${num(1)}/${num(3)}</span>`)}<div class="cols">${X.azkar.slice(1, 3).map((z, i) => `<div class="box"><div class="beads">${num(i ? 0 : z.repeat)}/${num(z.repeat)}${`<i class="${i ? '' : 'on'}"></i>`.repeat(Math.min(10, z.repeat))}</div><p class="txt" style="display:-webkit-box;-webkit-line-clamp:7;-webkit-box-orient:vertical;overflow:hidden">${esc(z[L()])}</p></div>`).join('')}</div></div>`, { land: 1, nobar: 1 })) +
    fig('الإعدادات', 'عمودان بدل صف طويل. على آيفون تختفي «صمت الصلاة» و«البطاقة فوق التطبيقات».', dev(`<div class="page">${top(nw('التنبيهات', 'Alerts'))}<div class="cols">${set('speaker', nw('صوت الأذان', 'Adhan sound'), nw('أذان الدوحة', 'Doha'))}${set('bell', nw('تذكير قبل نهاية الوقت', 'Reminder before the end'), nw('قبل ٣٠ دقيقة', '30 minutes before'))}${set('phone', tx('live.name'), nw('تعمل الآن', 'Working now'), sw(1))}${set('battery', nw('السماح بالعمل في الخلفية', 'Allow background work'), nw('حتى لا يوقف الهاتف الأذان', 'So the phone does not stop the adhan'))}${set('moon', tx('ramadan.suhoor'), tx('ramadan.suhoorBefore', { n: num(45) }), sw(0))}${set('save', tx('backup.title'), nw('آخر نسخة: ١/١٢/٢٠٢٦', 'Last backup: 1/12/2026'))}</div></div>`, { land: 1, nobar: 1 })) +
    fig('نافذة سفلية', 'قائمة القضاء: العنوان والزرّ ثابتان، والصفوف تتحرك.', dev(`${scene('left:50%;margin-left:-195px;top:-110px')}<div class="scrim"></div><div class="sheet"><i class="grab"></i><h3>${esc(nw(tx('qada.listTitle_few', { n: '٤' }), tx('qada.listTitle_other', { n: 4 })))}</h3><div class="in">${['fajr', 'dhuhr', 'asr', 'maghrib'].map((p) => `<div class="set">${ico('leaf')}<div><b>${P(p)}</b><small>${tx('qada.yesterday')}</small></div><button class="glass" style="min-height:44px;font-size:14px;padding-inline:18px">${esc(tx('today.qadaDone'))}</button></div>`).join('')}</div>${gold(tx('qada.doneAll'))}</div>`, { land: 1, nobar: 1 }));

  $('locks').innerHTML =
    fig('سامسونج، شاشة القفل', 'شكل الودجت إن أضفتها بتطبيق LockStar، وشريط Now Bar في الأسفل. الشكل الجديد بلا LockStar في أول الصفحة.', dev(`<div class="lk">${lockTop(wds(), '4:44')}${nowBar()}</div>`, { cls: 'wall', nobar: 1 })) +
    fig('سامسونج، الشاشة الدائمة', 'أسود كامل وخطوط بيضاء، والأيقونة بالذهبي وحدها.', dev(`<div class="lk">${lockTop(wds(), '4:44')}${nowBar()}</div>`, { cls: 'night', nobar: 1 })) +
    fig('آيفون، شاشة القفل', 'الودجتان نفسهما بمقاس آيفون.', dev(`<div class="lk" style="padding-top:64px">${lockTop(wds(), '4:44')}</div>`, { ios: 1, cls: 'wall', nobar: 1 }));

  const sky = [['الفجر ٥:١٨', 'dawn', '#B9C4F5'], ['الظهر ١١:٥٥', 'sun', '#F7DE9A'], ['العصر ٢:٤١', 'noon', '#F2B978'], ['المغرب ٥:٠٢', 'dusk', ROSE], ['العشاء ٦:٢٤', 'moon', '#9FC3F0']];
  const min20 = 'أقل من ٢٠ دقيقة', cap = (t) => `<small>${t}</small>`;
  $('nowbars').innerHTML =
    fig('الشريط والعدّاد', 'بلغة الهاتف. العدّاد في شريط الحالة يأخذ رمز الصلاة ولونها.', nbx(cap('هاتف بالعربية') + pill('المغرب ٥:٠٢', min20, 'dusk', ROSE, 0) + cap('هاتف بالإنجليزية') + pill('Maghrib 5:02', 'Less than 20 minutes', 'dusk', ROSE, 1) + cap('العدّاد في شريط الحالة') + `<div class="stb" dir="ltr"><b>4:44</b>${['١٨ د', '18 min'].map((t) => `<span class="chip" style="background:${DEEP.dusk};color:#fff">${ico('dusk', 13)}<bdi>${t}</bdi></span>`).join('')}</div>`)) +
    fig('عند فتحه', 'الورقة تتقدّم في آخر نصف ساعة. وفي آخر ٥ دقائق يقول: استعدّ للصلاة.', nbx([[30, 'أقل من ٣٠ دقيقة', 0], [20, min20, 10], [5, 'أقل من ٥ دقائق، استعدّ للصلاة', 25]].map(([, t, at]) => pill('المغرب ٥:٠٢', t, 'dusk', ROSE, 0, leafLine(at, ROSE))).join(''))) +
    fig('لكل صلاة رمزها ولونها', 'من لون السماء في وقتها.', nbx(sky.map(([n, i, c]) => pill(n, min20, i, c, 0)).join('')));

  $('bits').innerHTML =
    fig('هل حُفظت النسخة؟', 'بعد إغلاق نافذة المشاركة، لأن الهاتف لا يخبرنا.', dev(`<div class="fail" style="padding:6px"><h3>${nw('هل حفظت الملف؟', 'Did you save the file?')}</h3><p class="fine">${nw('نسجّل تاريخ النسخة فقط إن حُفظت.', 'We note the date only if it was saved.')}</p><div class="tc" style="display:block;border:0;background:none;padding:0"><div class="acts">${gold(nw('نعم، حفظته', 'Yes, saved'))}${glass(nw('لا', 'No'))}</div></div></div>`, { part: 1, cls: 'part' })) +
    fig('تغيير الحساب بلا إنترنت', 'المواقيت القديمة تبقى ولا يضيع شيء.', dev(`<div class="toast">${ico('wifi', 26)}<div><b>${nw('لم تتغيّر طريقة الحساب', 'The method did not change')}</b><p class="fine">${nw('لا يوجد اتصال. مواقيتك الحالية كما هي، حاول عندما يعود الإنترنت.', 'No connection. Your current times are kept; try again when you are online.')}</p></div></div>`, { part: 1, cls: 'part' })) +
    fig('إن تعذّر فتح التطبيق أو صفحة', 'كلام مفهوم وزرّ، والتفاصيل التقنية صغيرة في الأسفل.', dev(`<div class="fail">${med('sprout')}<h3>${nw('تعذّر فتح هذه الصفحة', 'This page could not open')}</h3><p class="fine">${nw('سجلّك وشجرتك محفوظان على هاتفك.', 'Your records and your tree are safe on your phone.')}</p>${gold(nw('حاول مجددًا', 'Try again'))}<code>Startup is taking too long</code></div>`, { part: 1, cls: 'part' })) +
    fig('السماح بالعمل في الخلفية', 'سطر في الإعدادات ← التنبيهات، على أندرويد فقط.', dev(set('battery', nw('السماح بالعمل في الخلفية', 'Allow background work'), nw('حتى لا يوقف الهاتف الأذان', 'So the phone does not stop the adhan')), { part: 1, cls: 'part' })) +
    fig('أول تشغيل على آيفون', 'إذن واحد بدل ثلاثة.', dev(`<div class="frames" style="gap:12px"><h3 style="margin:0;text-align:center">${esc(tx('onb.remindersTitle'))}</h3>${set('bell', tx('onb.notifications'), tx('onb.notifHint'), `<b class="g">${esc(tx('onb.enable'))}</b>`)}${gold(tx('onb.enableNotifications'))}</div>`, { part: 1, cls: 'part' })) +
    fig('دليل سامسونج', 'يظهر فقط إن لم تظهر الودجت في قائمة الهاتف.', dev(`<div class="frames" style="gap:10px"><h3 style="margin:0">${nw('أضف شجرتك إلى شاشة القفل', 'Put your tree on the lock screen')}</h3><ol class="steps"><li>${nw('نزّل تطبيق Good Lock من سامسونج.', 'Install Good Lock from Samsung.')}</li><li>${nw('افتح منه LockStar.', 'Open LockStar inside it.')}</li><li>${nw('أضف ودجت «شجرة الإيمان» تحت الساعة.', 'Add the “Shajarat al-Iman” widget under the clock.')}</li></ol></div>`, { part: 1, cls: 'part' }));

  const wg = (inner) => dev(`<div class="wgt">${inner}</div>`, { part: 1, cls: 'part home1' });
  $('widgetsList').innerHTML =
    fig('بعد ٣ أيام: اليوم', 'هذا هو العيب: تفرغ الودجت وتطلب المدينة وهي مضبوطة.', wg(`<p class="mid" style="margin:0;flex:1">${tx('widget.open')}</p>`)) +
    fig('بعد ٣ أيام: الجديد', 'تبقى الصلاة القادمة والعدّ ظاهرين.', wg(`${ico('lantern', 34)}<div class="tt"><b style="font-size:20px">${P('maghrib')}</b><small>${num('5:02')}</small></div><div style="text-align:end"><small>${tx('widget.after')}</small><time dir="ltr">${num('2:21:09')}</time></div>`)) +
    fig('إن انتهت المواقيت المحفوظة', 'بعد نحو شهر بلا فتح التطبيق، وبلا عمل في الخلفية.', wg(`${ico('back', 28)}<p style="margin:0;flex:1">${nw('افتح التطبيق لتحديث المواقيت', 'Open the app to refresh the times')}</p>`));

  extras();
  next();
  stems(); fit(); trees();
}
let drawn = '';

/** The live tree of the app, drawn once and copied into every phone. */
const pics = {};
function trees() {
  Tree.setScheme(S.light ? 'light' : 'night');
  paint(); growPics();
  const key = S.light;
  if (!pics[key]) {
    const c = document.createElement('canvas'); c.width = 780; c.height = 1200;
    const x = c.getContext('2d'); x.scale(2, 2);
    const p = new Picture(Tree.buildLiving(Tree.sample(60, ['blossom'])), 2);
    x.strokeStyle = S.light ? 'rgba(140,96,30,.4)' : 'rgba(240,207,133,.32)'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(195, 300, 140, 170, 0, 0, 7); x.stroke();
    p.draw(x, null);
    pics[key] = c;
  }
  for (const c of document.querySelectorAll('canvas.tree')) {
    c.width = 780; c.height = 1200;
    const x = c.getContext('2d');
    if (S.en) { x.translate(780, 0); x.scale(-1, 1); }
    x.drawImage(pics[key], 0, 0);
  }
}
const size = (f) => { f.firstElementChild.style.zoom = Math.min(1, f.clientWidth / f.dataset.w); };
const ro = new ResizeObserver((es) => es.forEach((e) => size(e.target)));
function fit() { ro.disconnect(); document.querySelectorAll('.fit').forEach((f) => { size(f); ro.observe(f); }); }

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) {
    const box = b.closest('.duas');
    box.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    box.querySelectorAll('.dua').forEach((x, i) => { x.inert = i !== +b.dataset.tab; });
    return;
  }
  if (b.closest('.ch')) {
    if (b.parentElement.dataset.many === undefined) b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    else if (b.getAttribute('aria-pressed') === 'false' || b.parentElement.querySelectorAll('[aria-pressed=true]').length > 1) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') === 'false'));
    return;
  }
  if (b.classList.contains('tgl')) { b.setAttribute('aria-checked', String(b.firstElementChild.classList.toggle('on'))); return; }
  if (b.dataset.card) {
    const sec = b.closest('section').id;
    S.card = b.dataset.card; draw();
    document.querySelector(`#${sec} [data-card=${S.card}]`).focus({ preventScroll: true });
    return;
  }
  if (b.dataset.why || b.dataset.span || b.dataset.lang) {
    const k = b.dataset.why ? 'why' : b.dataset.span ? 'span' : 'lang', at = [...document.querySelectorAll(`[data-${k}]`)].indexOf(b);
    S[k] = b.dataset[k]; draw();
    document.querySelectorAll(`[data-${k}]`)[at].focus({ preventScroll: true });
    return;
  }
  if (b.dataset.set) S[b.dataset.set] = +b.dataset.v;
  else if (b.dataset.kind) { S.kind = b.dataset.kind; S.done = null; }
  else if (b.dataset.act && b.closest('#stage')) S.done = b.dataset.act === 'undo' ? null : b.dataset.act;
  else if (b.classList.contains('zk')) {
    const all = b.querySelectorAll('.beads i'), n = b.querySelectorAll('.beads i.on').length;
    if (n < all.length) { all[n].classList.add('on'); b.querySelector('em').textContent = `${num(n + 1)}/${num(b.dataset.n)}`; }
    return;
  } else return;
  const id = b.dataset.kind ? `[data-kind=${b.dataset.kind}]` : null;
  draw();
  if (id) document.querySelector(id).focus({ preventScroll: true });
});

// For the screenshot script: scene('cards-azkar-en-big', { theme })
window.scene = (name, o = {}) => {
  const p = name.split('-');
  S.light = o.theme === 'light' ? 1 : 0; S.en = p.includes('en') ? 1 : 0; S.big = p.includes('big') ? 1 : 0; S.dua = p.includes('d0') ? 0 : p.includes('d2') ? 2 : 1; S.done = p.includes('ok') ? 'done' : p.includes('shut') ? 'shut' : null;
  S.kind = p.find((x) => KINDS[x]) || 'adhan'; S.card = p.slice(1).find((x) => CARDS[x]) || 'reask'; S.lang = S.en ? 'en' : 'ar'; S.why = p.find((x) => OWES[x]) || null;
  document.querySelectorAll('section').forEach((s) => s.classList.toggle('pickd', s.id === p[0]));
  draw();
  if (p.includes('drag')) { const el = document.querySelector('.live'), r = el.getBoundingClientRect(), y = r.bottom - 60, fire = (k, dy) => el.querySelector('.peek').dispatchEvent(new PointerEvent(k, { bubbles: true, clientX: r.left + r.width / 2, clientY: y - dy })); fire('pointerdown', 0); fire('pointermove', 200); fire('pointermove', 420); if (!p.includes('hold')) fire('pointerup', 420); }
  if (p.includes('open')) document.querySelectorAll('#stage details').forEach((d) => { d.open = true; });
  if (p.includes('tab')) document.querySelectorAll('#stage [data-tab]:last-child').forEach((b) => b.click());
};
/** What does not fit: clipped buttons and words. */
window.audit = () => [...(document.documentElement.scrollWidth > innerWidth || document.body.scrollWidth > innerWidth ? [`page ${document.body.scrollWidth} > ${innerWidth}: ${[...document.querySelectorAll('.pickd *')].filter((n) => !n.parentElement.closest('.dev') && n.getBoundingClientRect().left < -1).map((n) => n.className || n.tagName).slice(0, 5)}`] : []), ...audit1()];
const audit1 = () => [...document.querySelectorAll('.pickd .dev')].flatMap((d) => {
  const D = d.getBoundingClientRect();
  return [...d.querySelectorAll('button,header,b,strong,h3')].filter((n) => !n.closest('.body,.in,.more,.cols,.occ,.din,.drawer') && !n.matches('.peek,.lanb,.ccut *')).filter((n) => { const r = n.getBoundingClientRect(); return r.width && (r.top < D.top - 1 || r.bottom > D.bottom + 1 || r.left < D.left - 1 || r.right > D.right + 1 || n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline'); }).map((n) => `${d.className}: ${n.textContent.slice(0, 40)}`);
});
window.seek = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { const a = window.audit(); if (a.length) setTimeout(() => { throw new Error(`${S.kind} en${S.en} big${S.big}\n${a.join('\n')}`); }); window.lastAudit = a; ok(true); })));
if (location.hash === '#shot') document.documentElement.classList.add('shot');
draw();
document.fonts.ready.then(() => { window.treeReady = true; });
}
