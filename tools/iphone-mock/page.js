// ------------------------------------------------------------------ the iPhone page (the kit above comes from tools/cards-mock)
Object.assign(IC, { play: 'M8 5l11 7-11 7z', mute: 'M11 5 6 9H3v6h3l5 4zM16 9l5 6M21 9l-5 6', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5' });
const short = (inner, o = {}) => dev(inner, { nobar: 1, ...o, cls: `short ${o.cls || ''}` });
const lockAt = (top2, bottom) => `<div class="lk" style="padding-top:60px">${lockTop(top2)}<div style="margin-top:auto;width:100%;display:grid;gap:10px">${bottom}</div></div>`;
const btns = (...a) => `<div class="nb">${a.map((x) => `<span>${esc(x.replace('✓ ', ''))}</span>`).join('')}</div>`;
const adhanNote = () => notif(tx('card.notifAdhanTitle', asr()), tx('card.notifAdhanBody', asr()));
const askBtns = () => btns(tx('card.prayed'), tx('card.later'), tx('card.qada'));
const row = (icon, a, b, end) => set(icon, a, b, end);
const enable = () => `<b class="g">${esc(tx('onb.enable'))}</b>`;
const lantern = () => `<div class="wgt">${ico('lantern', 32)}<div class="tt"><b style="font-size:19px">${P('maghrib')}</b><small>${num('5:02')}</small></div><div style="text-align:end"><small>${tx('widget.after')}</small><time dir="ltr">${num('2:21:09')}</time></div></div>`;
const five = () => `<div class="five">${[['fajr', '5:04'], ['dhuhr', '11:53'], ['asr', '2:41'], ['maghrib', '5:02'], ['isha', '6:25']].map(([p, t]) => `<span class="${p === 'maghrib' ? 'n' : ''}">${P(p)}<b>${num(t)}</b></span>`).join('')}</div>`;
const icons = (n) => '<i></i>'.repeat(n);
const A = 'أندرويد', I = 'آيفون';

/** title, what the person sees, Apple's limit, figures [name, note, phone] */
const DIFFS = [
  ['البطاقة فوق التطبيقات', 'يصل إشعار مكانها. اضغط عليه فتفتح البطاقة نفسها داخل التطبيق، أو اضغطه مطوّلًا لتظهر الأزرار.', 'لا يستطيع تطبيق أن يرسم فوق تطبيق آخر، وأزرار الإشعار مخفية حتى الضغط المطوّل.',
    () => [[A, 'البطاقة فوق أي تطبيق.', short(`${other}<div class="scrim"></div>${KINDS.reask[2]()}`)], [I, 'إشعار بالأزرار نفسها.', short(`${other}<div class="ban">${notif(tx('card.title', asr()), tx('card.notifReaskBody', asr()))}${askBtns()}</div>`, { ios: 1 })]]],
  ['الأذان والهاتف مقفل', 'مع «شغّل الأذان حتى في الوضع الصامت» يصل الأذان كاملًا على شكل منبّه، فيه «إيقاف» و«فتح التطبيق». وإن أطفأته، أو كان الهاتف أقدم من iOS 26.1، تسمع التكبير وحده دون قطع، والأذان كاملًا عند فتح التطبيق.', 'صوت الإشعار أقل من ٣٠ ثانية. المنبّه وحده أطول، وشكله من Apple، ويرنّ حتى في الوضع الصامت.',
    () => [[A, 'الأذان كاملًا مع زرّ «إيقاف».', short(lockAt('', adhanNote() + btns(tx('card.stop'))), { cls: 'wall' })],
      [I, 'المنبّه: الأذان كاملًا.', short(`<div class="alarm"><div class="clk">2:41</div><h4>${esc(tx('card.notifAdhanTitle', asr()))}</h4><div class="btns"><span>${nw('فتح التطبيق', 'Open the app')}</span><span>${esc(tx('card.stop'))}</span></div></div>`, { ios: 1, cls: 'night' })],
      [I, 'الإشعار: التكبير.', short(lockAt('', adhanNote()), { ios: 1, cls: 'wall' })]]],
  ['الصلاة القادمة على شاشة القفل', 'العدّ التنازلي نفسه، في المكان الذي تعطيه Apple: بطاقة حيّة أسفل شاشة القفل، وحول الكاميرا والهاتف مفتوح. على ما قبل iOS 26 تبقى ودجت القفل.', 'لا يوجد Now Bar. بدلًا منه النشاط الحيّ، وApple تحدّد مكانه ومدّته.',
    () => [[A, 'شريط Now Bar في سامسونج.', short(lockAt('', nowBar()), { cls: 'wall' })], [I, 'النشاط الحيّ على شاشة القفل.', short(lockAt('', nowBar()), { ios: 1, cls: 'wall' })], [I, 'حول الكاميرا في أي تطبيق.', short(`${other}<div class="isl"><span>${ico('leaf', 18)}</span><span>${num('2:21')}</span></div>`, { ios: 1 })]]],
  ['سطر التسبيح', 'خارج التطبيق يصل إشعارًا صامتًا. وداخله يظهر السطر نفسه.', 'السطر أيضًا رسم فوق التطبيقات. ومع حدّ ٦٤ إشعارًا يُحفظ منه نحو يوم.',
    () => [[A, 'سطر يختفي وحده.', short(`${other}<div class="whis"><div class="med" style="width:34px;height:34px">${ico('leaf', 18)}</div>${nw('سبحان الله', 'SubhanAllah')}</div>`)], [I, 'إشعار صامت بالنص نفسه.', short(`${other}<div class="ban">${notif(nw('سبحان الله', 'SubhanAllah'), '')}</div>`, { ios: 1 })]]],
  ['صمت الصلاة', 'لا يظهر السطر على آيفون، حتى لا نعرض مفتاحًا لا يعمل.', 'لا يستطيع تطبيق أن يُسكت آيفون أو يشغّل «التركيز».',
    () => { const list = (mute) => `<div class="scr">${top(nw('الإعدادات', 'Settings'))}${row('speaker', nw('صوت الأذان', 'Adhan sound'), nw('الأذان كاملًا', 'Full adhan'))}${mute ? row('mute', nw('صمت الصلاة', 'Prayer silence'), nw('يعمل · ٢٠ د', 'On · 20 min')) : ''}${row('bell', nw('التنبيهات', 'Alerts'), nw('قبل ٣٠ دقيقة', '30 minutes before'))}${row('sun', nw('الأذكار والتسبيح', 'Azkar and tasbeeh'), nw('الصباح والمساء', 'Morning and evening'))}${row('hadith', tx('dailyHadith.title'), num('8:00'))}</div>`; return [[A, 'السطر موجود.', short(list(1))], [I, 'بقية القائمة كما هي.', short(list(0), { ios: 1 })]]; }],
  ['الأذونات أول مرة', 'إذنان بدل ثلاثة: الإشعارات، والمنبّهات للأذان الكامل على iOS 26.1 فأحدث.', 'لا يوجد في آيفون إذن للظهور فوق التطبيقات ولا للتوقيت الدقيق، ولا حاجة إلى الثاني.',
    () => { const s = (rows) => `<div class="scr"><h3 style="text-align:center;margin:10px 0">${esc(tx('onb.remindersTitle'))}</h3>${row('bell', tx('onb.notifications'), tx('onb.notifHint'), enable())}${rows}</div>`; return [[A, 'ثلاثة أذونات.', short(s(row('clock', nw('التوقيت الدقيق', 'Exact timing'), nw('ليصل الأذان في وقته', 'So the adhan comes on time'), enable()) + row('layers', nw('الظهور فوق التطبيقات', 'Show over other apps'), nw('لبطاقة الصلاة', 'For the prayer card'), enable())))], [I, 'إذنان.', short(s(row('speaker', nw('المنبّهات', 'Alarms'), nw('ليصل الأذان كاملًا', 'To hear the full adhan'), enable())), { ios: 1 })]]; }],
  ['كم يومًا يستمر الأذان دون فتح التطبيق', 'نحو ٦ أيام مضمونة، ثم يصل هذا التذكير قبل أن تنتهي بيوم. وقد يجدّدها آيفون في الخلفية وحده، لكن Apple تقرّر متى.', 'يحفظ آيفون أقرب ٦٤ إشعارًا فقط لكل تطبيق.',
    () => [[A, '٣٠ يومًا تتجدّد كل يوم، فلا تذكير.', short(lockAt('', adhanNote()), { cls: 'wall' })], [I, 'تذكير قبل النهاية بيوم.', short(lockAt('', notif(nw('افتح التطبيق ليستمر الأذان', 'Open the app to keep the adhan going'), nw('نحضّر لك مواقيت الأيام القادمة.', 'We will prepare the times for the coming days.'))), { ios: 1, cls: 'wall' })]]],
  ['مقاسات الودجات', 'الست كلها موجودة بالرسم نفسه. ودجت السطر الواحد تأخذ سطرين، فتملأ صلوات اليوم المساحة الزائدة.', 'المقاسات ثابتة: مربع صغير، أو عريض بسطرين، أو كبير. لا سطر واحد ولا تكبير بالسحب.',
    () => [[A, 'الفانوس بسطر واحد.', short(`<div class="hs"><div class="w">${lantern()}</div>${icons(16)}</div>`, { cls: 'home1' })], [I, 'الفانوس بالمقاس العريض.', short(`<div class="hs"><div class="w med2">${lantern()}${five()}</div>${icons(12)}</div>`, { ios: 1, cls: 'home1' })]]],
];

const GAPS = [
  '«صليت» من الإشعار تُسجَّل دون فتح التطبيق.',
  'أيقونات عناوين البطاقات، وخط «تراجع» الذهبي، وصندوق قصة الليلة كاملًا.',
  'سماع الأذان من الإعدادات قبل اختياره، والتلاوة في المصحف والقصص.',
  'أذانك من هاتفك داخل البطاقة.',
  'الودجات الست على الشاشة الرئيسية، وودجت شاشة القفل.',
  'حجز وقت الصلاة والمناسبات في تقويم الهاتف.',
  'إزالة الإشعارات التي انتهى وقتها عند فتح التطبيق.',
  'اهتزاز خفيف عند عدّ الأذكار في البطاقة.',
  'إخفاء «صمت الصلاة» وأذونات أندرويد من الإعدادات.',
  'دمج مفتاح «الأذان كاملًا» الخاص بآيفون في «شغّل الأذان حتى في الوضع الصامت»، فتتطابق شاشة الصوت.',
];
const TESTS = [
  'أن يستمر المنبّه حتى آخر الأذان (٣ إلى ٤ دقائق). لا تذكر Apple حدًّا، ومطوّرون يشكون من صوت النظام بدل صوتهم.',
  'أن تبدأ بطاقة الصلاة القادمة على شاشة القفل وحدها عند كل صلاة (iOS 26).',
  'أذانك من هاتفك والتطبيق مغلق: ممكن في الإشعار لما دون ٣٠ ثانية، وغير مؤكد في المنبّه.',
  'مستوى الصوت لكل صلاة والتطبيق مغلق: بحفظ نسخة أخفض من الصوت.',
  '«اهتزاز» بلا صوت: بملف صوت صامت.',
];

const soundScr = () => `<div class="scr">${top(nw('صوت الأذان', 'Adhan sound'))}${['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((p, i) => row('speaker', P(p), i ? nw('الأذان كاملًا', 'Full adhan') : nw('أذان الفجر · من هاتفك', 'Fajr adhan · from your phone'), `<span class="pb">${ico('play', 16)}</span>`)).join('')}${row('bell', nw('شغّل الأذان حتى في الوضع الصامت', 'Play the adhan even on silent'), nw('يستخدم صوت المنبّه', 'Uses the alarm sound'), sw(1))}</div>`;
const todayScr = () => `<div style="position:absolute;top:54px;inset-inline:16px;z-index:2">${dateGear()}</div>${scene('top:96px;left:0')}<div style="position:absolute;inset-inline:16px;bottom:26px;display:flex;flex-direction:column;gap:12px;align-items:center"><div class="goal">${esc(leftLine())}</div>${tabs()}</div>`;
const quranScr = () => `<div class="scr">${top(nw('سورة الإخلاص', 'Al-Ikhlas'), `<span class="pb">${ico('speaker', 18)}</span>`)}<p class="quran" style="margin-top:20px">${X.surah.basmala}</p><p class="quran">${X.surah.ar.map((a, i) => `${a} ﴿${'٠١٢٣٤'[i + 1]}﴾`).join(' ')}</p>${S.en ? `<p class="fine mid">${esc(X.surah.en.join(' ').replace(/\[\d+\]/g, ''))}</p>` : ''}</div>`;

$('gaps').innerHTML = GAPS.map((g) => `<li>${g}</li>`).join('');
$('tests').innerHTML = TESTS.map((g) => `<li>${g}</li>`).join('');

function cardsNow() {
  $('kinds').innerHTML = Object.entries(KINDS).map(([k, [n]]) => `<button data-kind="${k}" aria-pressed="${k === S.kind}">${n}</button>`).join('');
  const dim = S.done === 'shut' ? '' : '<div class="scrim"></div>';
  $('stage').innerHTML = fig('آيفون، طولي', 'تظهر عند فتح التطبيق إن كان وقتها مفتوحًا، وعند وقتها إن كان التطبيق مفتوحًا.', dev(`${todayScr()}${dim}${cardNow()}`, { ios: 1 })) +
    `<div class="frames">${fig('آيفون، بالعرض', 'النص في جهة والأزرار في الجهة الأخرى، كما في أندرويد.', dev(`${scene('left:50%;margin-left:-195px;top:-110px')}${dim}${cardNow()}`, { land: 1, ios: 1, nobar: 1 }))}${S.done || S.kind === 'done' ? '' : fig('آيفون، بعد «صليت»', '«تراجع» مع العدّاد، و✕ يغلقها وتبقى الإجابة.', dev(`${scene('left:50%;margin-left:-195px;top:-110px')}<div class="scrim"></div>${doneCard(false)}`, { land: 1, ios: 1, nobar: 1 }))}</div>`;
}
function draw() {
  colours();
  document.querySelectorAll('[data-set]').forEach((b) => b.setAttribute('aria-pressed', String(S[b.dataset.set] === +b.dataset.v)));
  $('diffs').innerHTML = DIFFS.map(([t, what, why, f]) => { const p = f(); return `<article class="diff"><div><h3>${t}</h3><p>${what}</p><p class="why"><b>حدّ Apple:</b> ${why}</p></div><div class="pair ${p.length > 2 ? 'tri' : ''}">${p.map((x) => fig(...x)).join('')}</div></article>`; }).join('');
  $('screens').innerHTML = fig('اليوم', 'الشجرة والحلقة والتبويبات نفسها.', dev(todayScr(), { ios: 1 })) + fig('صوت الأذان', 'الأصوات والمفاتيح نفسها.', dev(soundScr(), { ios: 1 })) + fig('المصحف', 'النص والتلاوة أنفسهما.', dev(quranScr(), { ios: 1 }));
  cardsNow(); fit(); trees();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.tab) {
    const box = b.closest('.duas');
    box.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    box.querySelectorAll('.dua').forEach((x, i) => { x.inert = i !== +d.tab; });
  } else if (d.set) { S[d.set] = +d.v; draw(); }
  else if (b.classList.contains('zk')) {
    const all = b.querySelectorAll('.beads i'), n = b.querySelectorAll('.beads i.on').length;
    if (n < all.length) { all[n].classList.add('on'); b.querySelector('em').textContent = `${num(n + 1)}/${num(d.n)}`; }
  } else if (d.kind || (d.act && b.closest('#stage') && !b.closest('.frames figure+figure'))) {
    if (d.kind) { S.kind = d.kind; S.done = null; } else S.done = d.act === 'undo' ? null : d.act;
    cardsNow(); fit(); trees();
    if (d.kind) document.querySelector(`[data-kind=${d.kind}]`).focus({ preventScroll: true });
  }
});
draw();
