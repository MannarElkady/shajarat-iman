"""
Builds the bundled hadith index (M13b) from the one-time HadeethEnc download (tools/fetch-hadeethenc.py):

  python -X utf8 -I tools/build-hadeethenc-index.py [cache-dir]

Reads <cache>/raw.jsonl (the kept «متفق عليه» records), titles.json and categories.json; writes content/hadith/heen/index.json
= {categories:[{id,ar,en,parent}], items:[{id,ar,en,cats}]} — only categories that hold (or lead to) kept hadith — and prints a report.
"""
import io
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tools', 'hadeethenc-cache')
OUT = os.path.join(ROOT, 'content', 'hadith', 'heen', 'index.json') if len(sys.argv) <= 2 else sys.argv[2]


def load(name):
    return json.load(io.open(os.path.join(CACHE, name), encoding='utf-8'))


titles = load('titles.json')
cats = load('categories.json')
records = [json.loads(line) for line in io.open(os.path.join(CACHE, 'raw.jsonl'), encoding='utf-8') if line.strip()]
if not records:
    sys.exit('raw.jsonl is empty: run tools/fetch-hadeethenc.py first')

by_id = {c['id']: c for c in cats['ar']}
en_title = {c['id']: c['title'] for c in cats.get('en', [])}
parent = {c['id']: c.get('parent_id') for c in cats['ar']}

items = []
used = set()
for r in records:
    i = str(r['id'])
    t = titles.get(i, {})
    c = [str(x) for x in (r.get('categories') or t.get('cats') or [])]
    c = [x for x in c if x in by_id]
    if 'متفق عليه' not in (r.get('attribution') or ''):
        continue  # belt and braces: the downloader already dropped the others
    items.append({'id': i, 'ar': (r.get('title') or t.get('ar') or '').strip(), 'en': (t.get('en') or '').strip(), 'cats': c})
    for x in c:  # the category and every ancestor stay
        while x and x not in used:
            used.add(x)
            x = parent.get(x)

categories = [
    {'id': c['id'], 'ar': c['title'].strip(), 'en': (en_title.get(c['id']) or '').strip(), 'parent': c.get('parent_id')}
    for c in cats['ar']
    if c['id'] in used
]
items.sort(key=lambda x: int(x['id']))
no_cat = [i['id'] for i in items if not i['cats']]
os.makedirs(os.path.dirname(OUT), exist_ok=True)
io.open(OUT, 'w', encoding='utf-8').write(json.dumps({'categories': categories, 'items': items}, ensure_ascii=False, separators=(',', ':')))
print(f'{len(items)} hadith, {len(categories)} categories (of {len(cats["ar"])}), {len(no_cat)} without a known category: {no_cat[:10]}')
print('size', os.path.getsize(OUT), 'bytes')
