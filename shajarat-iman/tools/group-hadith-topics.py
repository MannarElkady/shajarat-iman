"""
Groups the bundled «متفق عليه» hadith into topics BY KEYWORD SEARCH (owner decision 2026-12-04: «group them by searching»).
HadeethEnc's own category lists cannot be fetched on this network, so topics come from tools/hadith-topics.json.
Reads content/hadith/heen/h*.heen (run build-hadeethenc-bundle.py first), writes tools/hadeethenc-cache/categories.json and
cat-ids.json in the format build-hadeethenc-bundle.py reads, then re-run that script to put the topics in index.json.

  python -X utf8 tools/group-hadith-topics.py
A hadith goes to its best-scoring topic (title hit x3, text hit x1) and also to a second topic scoring >= 70% of the best;
no hit at all -> «متفرقات». A reviewer may move hadith: the grouping is Claude's keyword search, not HadeethEnc's.
"""
import glob
import io
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', 'hadeethenc-cache')
TASH = re.compile('[ؐ-ًؚ-ٰٟۖ-ۭـ]')


def norm(s):
    s = TASH.sub('', s)
    for a, b in (('أ', 'ا'), ('إ', 'ا'), ('آ', 'ا'), ('ٱ', 'ا'), ('ى', 'ي'), ('ة', 'ه')):
        s = s.replace(a, b)
    return s.lower()


NARR = re.compile(r'عن [^،:«]{0,70}? رضي الله عن\S+')
BLESS = re.compile(r'صلي الله عليه وسلم|عليه الصلاه والسلام|عليه السلام|رضي الله عن\S+|عز وجل|تعالي|سبحانه')


def clean(s):
    # drop the narrator clause and the blessing formulas, which appear in nearly every hadith and say nothing about its topic
    return BLESS.sub(' ', NARR.sub(' ', s))


topics = json.load(io.open(os.path.join(ROOT, 'tools', 'hadith-topics.json'), encoding='utf-8'))
rx = {}
for t in topics:
    rx[t['id']] = [re.compile(r'(?<![ء-ي])(?:و|ف|ب|ل|ك|وب|ول)?(?:ال)?' + re.escape(norm(k)) + r'(?![ء-ي])') if ' ' not in k and len(k) <= 4
                   else re.compile(re.escape(norm(k))) for k in t['k']]

recs = []
for f in sorted(glob.glob(os.path.join(ROOT, 'content', 'hadith', 'heen', 'h*.heen')), key=lambda p: int(re.search(r'h(\d+)\.heen', p).group(1))):
    recs += json.load(io.open(f, encoding='utf-8'))
if not recs:
    sys.exit('no .heen files: run tools/build-hadeethenc-bundle.py first')

members = {t['id']: [] for t in topics}
for r in recs:
    title, text = clean(norm(r['t'])), clean(norm(r['x']))
    score = {}
    for t in topics[:-1]:
        s = 0
        for k in rx[t['id']]:
            if k.search(title):
                s += 3
            if k.search(text):
                s += 1
        if s:
            score[t['id']] = s
    if not score:
        # no keyword hit: a hadith about what the Prophet said or did goes to his life; the rest are «متفرقات»
        members['t19' if re.search(r'رسول الله|النبي|الانصار|قريش', title + ' ' + text) else topics[-1]['id']].append(r['i'])
        continue
    best = max(score.values())
    ranked = sorted(score.items(), key=lambda kv: -kv[1])
    chosen = [ranked[0][0]] + [k for k, v in ranked[1:2] if v >= 0.7 * best]
    for c in chosen:
        members[c].append(r['i'])

topics = [t for t in topics if members[t['id']]]
os.makedirs(CACHE, exist_ok=True)
json.dump({'ar': [{'id': t['id'], 'title': t['ar'], 'parent_id': None} for t in topics], 'en': [{'id': t['id'], 'title': t['en']} for t in topics]},
          io.open(os.path.join(CACHE, 'categories.json'), 'w', encoding='utf-8'), ensure_ascii=False)
json.dump({t['id']: members[t['id']] for t in topics}, io.open(os.path.join(CACHE, 'cat-ids.json'), 'w', encoding='utf-8'), ensure_ascii=False)
total = len(recs)
for t in topics:
    print(f"{len(members[t['id']]):5d}  {t['ar']}")
misc = len(members['t20'])
print(f'{total} hadith; «متفرقات» {misc} ({misc * 100 // total}%)')
