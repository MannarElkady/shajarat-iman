"""
Downloads the HadeethEnc.com dataset (Arabic) for M13 part B. Run it from a network that can reach hadeethenc.com
(the company proxy blocks it): e.g. connect this PC to a phone hotspot, then

  python -X utf8 tools/fetch-hadeethenc.py

It is polite (one request at a time, small pause), resumable (re-run to continue) and writes
tools/hadeethenc-cache/raw.jsonl — one unmodified API record per line (HadeethEnc's terms: credit the source,
do not change the content). Owner decision (2026-12-04): ONLY hadith whose attribution says «متفق عليه» (agreed upon by
al-Bukhari and Muslim) are kept; every other record is dropped as soon as it is read (its id goes to skipped.json so it is not
fetched again). Nothing in this file is sent anywhere except the GET requests below.

Also saved: categories.json (ar + en), titles.json (ar + en title and category ids per hadith), samples/ (the first API answers).

API (https://hadeethenc.com/api/v1): categories/list/?language=ar, hadeeths/list/?language=ar&category_id=<id>&page=<n>&per_page=<n>,
hadeeths/multiple/?language=ar&ids=<id,id,…> (20 per call), hadeeths/one/?language=ar&id=<id>.
"""
import io
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', 'hadeethenc-cache')
RAW = os.path.join(CACHE, 'raw.jsonl')
SKIPPED = os.path.join(CACHE, 'skipped.json')
KEEP = 'متفق عليه'
IDS = os.path.join(CACHE, 'ids.json')
BASE = 'https://hadeethenc.com/api/v1/'
os.makedirs(CACHE, exist_ok=True)


def get(path, **params):
    url = BASE + path + '?' + urllib.parse.urlencode(params)
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'shajarat-iman-build/1.0', 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=40) as r:
                body = r.read().decode('utf-8')
            if body.lstrip().startswith('<'):
                sys.exit('Got an HTML page (a proxy/filter block?) instead of JSON. Use a network that can reach hadeethenc.com.')
            return json.loads(body)
        except (urllib.error.URLError, TimeoutError, ValueError) as e:
            wait = 2 ** attempt
            print(f'  retry {attempt + 1} after {wait}s: {e}')
            time.sleep(wait)
    sys.exit(f'failed: {url}')


# 1) categories and every hadith id (titles in Arabic and English), through the category lists
CATS = os.path.join(CACHE, 'categories.json')
TITLES = os.path.join(CACHE, 'titles.json')
SAMPLES = os.path.join(CACHE, 'samples')
os.makedirs(SAMPLES, exist_ok=True)
if os.path.exists(IDS) and os.path.exists(CATS) and os.path.exists(TITLES):
    ids = json.load(io.open(IDS, encoding='utf-8'))
else:
    cats = {lang: get('categories/list/', language=lang) for lang in ('ar', 'en')}
    json.dump(cats, io.open(CATS, 'w', encoding='utf-8'), ensure_ascii=False)
    io.open(os.path.join(SAMPLES, 'categories-ar.json'), 'w', encoding='utf-8').write(json.dumps(cats['ar'][:3], ensure_ascii=False, indent=1))
    print(f"{len(cats['ar'])} categories")
    titles = {}
    cat_of = {}
    for c in cats['ar']:
        for lang in ('ar', 'en'):
            page = 1
            while True:
                d = get('hadeeths/list/', language=lang, category_id=c['id'], page=page, per_page=100)
                if page == 1 and lang == 'ar' and c is cats['ar'][0]:
                    io.open(os.path.join(SAMPLES, 'list-page.json'), 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=1)[:4000])
                for h in d.get('data', []):
                    titles.setdefault(str(h['id']), {})[lang] = h.get('title', '')
                    if lang == 'ar':
                        cat_of.setdefault(str(h['id']), []).append(str(c['id']))
                meta = d.get('meta', {})
                if page >= int(meta.get('last_page', 1)):
                    break
                page += 1
                time.sleep(0.15)
            time.sleep(0.15)
        print(f"  category {c['id']}: ids so far {len(titles)}")
    for i, t in titles.items():
        t['cats'] = cat_of.get(i, [])
    json.dump(titles, io.open(TITLES, 'w', encoding='utf-8'), ensure_ascii=False)
    ids = sorted(titles, key=int)
    json.dump(ids, io.open(IDS, 'w', encoding='utf-8'))
print(f'{len(ids)} hadith ids')

# 2) every record (resumable)
done = set()
skipped = set(json.load(io.open(SKIPPED, encoding='utf-8'))) if os.path.exists(SKIPPED) else set()
if os.path.exists(RAW):
    for line in io.open(RAW, encoding='utf-8'):
        try:
            done.add(str(json.loads(line)['id']))
        except ValueError:
            pass
todo = [i for i in ids if i not in done and i not in skipped]
print(f'{len(done)} kept, {len(skipped)} dropped, {len(todo)} to go')
BATCH = 20  # hadeeths/multiple/?ids=1,2,3 returns the full records of up to this many ids in one call
with io.open(RAW, 'a', encoding='utf-8') as out:
    for start in range(0, len(todo), BATCH):
        chunk = todo[start:start + BATCH]
        recs = get('hadeeths/multiple/', language='ar', ids=','.join(chunk))
        if isinstance(recs, dict):  # a single record
            recs = [recs]
        seen = set()
        for rec in recs:
            i = str(rec.get('id'))
            seen.add(i)
            if start == 0 and len(seen) <= 3:
                io.open(os.path.join(SAMPLES, f'one-{i}.json'), 'w', encoding='utf-8').write(json.dumps(rec, ensure_ascii=False, indent=1))
            if KEEP in (rec.get('attribution') or ''):
                out.write(json.dumps(rec, ensure_ascii=False) + chr(10))
                out.flush()
            else:
                skipped.add(i)
        for i in chunk:  # an id the API did not return is not retried forever
            if i not in seen:
                skipped.add(i)
        if (start // BATCH) % 10 == 0:
            json.dump(sorted(skipped, key=int), io.open(SKIPPED, 'w', encoding='utf-8'))
            print(f'  {min(start + BATCH, len(todo))}/{len(todo)}')
        time.sleep(0.2)
json.dump(sorted(skipped, key=int), io.open(SKIPPED, 'w', encoding='utf-8'))
print('done:', RAW)
