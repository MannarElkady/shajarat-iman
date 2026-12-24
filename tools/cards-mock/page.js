/* global Tree, Picture, X */
{
const $ = (id) => document.getElementById(id);
const S = { light: 0, en: 0, big: 0, dua: 1, kind: 'adhan', done: null };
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
  back: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5', plane: 'M2 16l20-8-6 13-3-6zM13 15l9-7', lantern: 'M12 2v3M8 5h8l-1.5 2.5h-5zM7.5 7.5h9v9.5L12 21l-4.5-4zM12 10v6', save: 'M12 3v11M7.5 10 12 14.5 16.5 10M4 16v4h16v-4', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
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
const card = (h, body, foot, o = {}) => `<article class="pc ${o.cls || ''}" dir="${S.en ? 'ltr' : 'rtl'}"><div class="art">${branch(o.kind)}</div>${h}<div class="body">${body}</div><footer>${foot}</footer></article>`;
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
  hadith: ['حديث اليوم', 'بلا صوت. إن طال الحديث تحرّك وحده.', () => card(head('hadith', tx('dailyHadith.sub').split(/[،,]/)[0], tx('dailyHadith.title')), `<div class="box"><p class="txt">${esc(X.hadith[L()][0].trim())}</p><p class="fine">${esc(X.hadith[L()].slice(1).join(' · '))} · HadeethEnc.com</p></div><p class="fine">${esc(tx('dailyHadith.note'))}</p>`, gold(tx('dailyHadith.read')) + glass(tx('dailyHadith.ok')))],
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
  return `<div class="tc ${o.hot ? 'hot' : ''}" dir="${dir()}"><div class="ic">${ico(icon)}</div><div><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>${end}${o.acts ? `<div class="acts" ${o.acts.length < 2 ? 'style="grid-template-columns:1fr"' : ''}>${gold(o.acts[0])}${o.acts[1] ? glass(o.acts[1]) : ''}</div>` : ''}</div>`;
}
const fil = () => nw('أصحاب الفيل', 'The People of the Elephant');
const LIST = {
  story: ['قصة الليلة', () => tc('book', tx('tonight.ready'), tx('tonight.readNow', { title: fil() }), { hot: 1 })],
  gate: ['القصة تنتظر', () => tc('book', tx('tonight.gatedTitle'), tx('tonight.gateMakeUp', asr()))],
  qada: ['القضاء', () => tc('back', tx('today.qadaRecord'), nw(`${tx('today.qadaPending_two')} · أمس: المغرب، العشاء`, '2 prayers not logged · yesterday: Maghrib, Isha'), { one: tx('today.qadaRecordBtn') })],
  travel: ['السفر', () => tc('plane', tx('travel.ask', { city: nw('الإسكندرية', 'Alexandria') }), tx('travel.askSub', { km: num(180), from: nw('القاهرة', 'Cairo') }), { hot: 1, acts: [tx('travel.update'), tx('travel.stay', { city: nw('القاهرة', 'Cairo') })] })],
  crescent: ['هلال رمضان', () => tc('moon', tx('ramadan.askStart'), '', { hot: 1, acts: [tx('ramadan.seen'), tx('ramadan.notSeen')] })],
  fast: ['صيام اليوم', () => tc('lantern', tx('ramadan.fastTitle'), tx('ramadan.fastSub'), { hot: 1, one: tx('ramadan.fasted') })],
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
const pill = (title, sub, icon = 'leaf', col = GOLD, en = S.en, more = '') => `<div class="${more ? 'nbo' : 'nowbar'}" dir="${en ? 'ltr' : 'rtl'}"><div class="row"><i style="background:${col}">${ico(icon, 20)}</i><div><b>${title}</b><small>${sub}</small></div></div>${more}</div>`;
const ROSE = '#F4B6A8';
const nowBar = () => pill(nextLine(), nw('أقل من ٢٠ دقيقة', 'Less than 20 minutes'), 'dusk', ROSE);
const nbx = (html) => dev(`<div class="nbx" dir="rtl">${html}</div>`, { part: 1, cls: 'part wall' });
/** Opened: the leaf on the last half hour, `at` minutes in. */
const leafLine = (at, col) => `<div class="prog" dir="rtl">${[0, 1, 2].map((i) => { const p = Math.max(0, Math.min(10, at - i * 10)) * 10; return `<u style="background:linear-gradient(to left,${col} ${p}%,#ffffff38 ${p}%)"></u>`; }).join('')}<em style="inset-inline-start:calc(${at / 30} * (100% - 26px));background:${col}">${ico('leaf', 14)}</em></div>`;
const wds = () => `<div class="wd"><div class="w1">${ico('clock', 24)}<div><b>${nextLine()}</b><small>${nw('بعد ١٨ دقيقة', 'in 18 min')}</small></div></div><div class="w2">${mono(2, 56)}</div></div>`;
const lockTop = (d, at = '2:41') => `<div class="day">${nw('الثلاثاء ٢٢ ديسمبر', 'Tuesday 22 December')}</div><div class="clk">${at}</div>${d}`;
const notif = (title, body) => `<div class="nt"><div class="sp" style="gap:10px;opacity:1">${app}<div class="tt"><b>${esc(title)}</b><p>${esc(body)}</p></div></div></div>`;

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
    fig('سامسونج، شاشة القفل', 'ودجتان تحت الساعة، وشريط Now Bar في الأسفل، في آخر ٣٠ دقيقة قبل الصلاة.', dev(`<div class="lk">${lockTop(wds(), '4:44')}${nowBar()}</div>`, { cls: 'wall', nobar: 1 })) +
    fig('سامسونج، الشاشة الدائمة', 'أسود كامل وخطوط بيضاء، والأيقونة بالذهبي وحدها.', dev(`<div class="lk">${lockTop(wds(), '4:44')}${nowBar()}</div>`, { cls: 'night', nobar: 1 })) +
    fig('آيفون، شاشة القفل', 'الودجتان نفسهما بمقاس آيفون.', dev(`<div class="lk" style="padding-top:64px">${lockTop(wds(), '4:44')}</div>`, { ios: 1, cls: 'wall', nobar: 1 }));

  const sky = [['الفجر ٥:١٨', 'dawn', '#B9C4F5'], ['الظهر ١١:٥٥', 'sun', '#F7DE9A'], ['العصر ٢:٤١', 'noon', '#F2B978'], ['المغرب ٥:٠٢', 'dusk', ROSE], ['العشاء ٦:٢٤', 'moon', '#9FC3F0']];
  const min20 = 'أقل من ٢٠ دقيقة', cap = (t) => `<small>${t}</small>`;
  $('nowbars').innerHTML =
    fig('الشريط والعدّاد', 'بلغة الهاتف. العدّاد في شريط الحالة يأخذ رمز الصلاة ولونها.', nbx(cap('هاتف بالعربية') + pill('المغرب ٥:٠٢', min20, 'dusk', ROSE, 0) + cap('هاتف بالإنجليزية') + pill('Maghrib 5:02', 'Less than 20 minutes', 'dusk', ROSE, 1) + cap('العدّاد في شريط الحالة') + `<div class="stb" dir="ltr"><b>4:44</b>${['١٨ د', '18 min'].map((t) => `<span class="chip" style="background:${ROSE}">${ico('dusk', 13)}<bdi>${t}</bdi></span>`).join('')}</div>`)) +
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

  fit(); trees();
}
let drawn = '';

/** The live tree of the app, drawn once and copied into every phone. */
const pics = {};
function trees() {
  Tree.setScheme(S.light ? 'light' : 'night');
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
  S.kind = p.find((x) => KINDS[x]) || 'adhan';
  document.querySelectorAll('section').forEach((s) => s.classList.toggle('pickd', s.id === p[0]));
  draw();
  if (p.includes('open')) document.querySelectorAll('#stage details').forEach((d) => { d.open = true; });
  if (p.includes('tab')) document.querySelectorAll('#stage [data-tab]:last-child').forEach((b) => b.click());
};
/** What does not fit: clipped buttons and words. */
window.audit = () => [...(document.documentElement.scrollWidth > innerWidth || document.body.scrollWidth > innerWidth ? [`page ${document.body.scrollWidth} > ${innerWidth}: ${[...document.querySelectorAll('.pickd *')].filter((n) => !n.parentElement.closest('.dev') && n.getBoundingClientRect().left < -1).map((n) => n.className || n.tagName).slice(0, 5)}`] : []), ...audit1()];
const audit1 = () => [...document.querySelectorAll('.pickd .dev')].flatMap((d) => {
  const D = d.getBoundingClientRect();
  return [...d.querySelectorAll('button,header,b,strong,h3')].filter((n) => !n.closest('.body,.in,.more,.cols')).filter((n) => { const r = n.getBoundingClientRect(); return r.width && (r.top < D.top - 1 || r.bottom > D.bottom + 1 || r.left < D.left - 1 || r.right > D.right + 1 || n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline'); }).map((n) => `${d.className}: ${n.textContent.slice(0, 40)}`);
});
window.seek = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => { const a = window.audit(); if (a.length) setTimeout(() => { throw new Error(`${S.kind} en${S.en} big${S.big}\n${a.join('\n')}`); }); window.lastAudit = a; ok(true); })));
if (location.hash === '#shot') document.documentElement.classList.add('shot');
draw();
document.fonts.ready.then(() => { window.treeReady = true; });
}
