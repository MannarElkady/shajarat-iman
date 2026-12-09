"""
Downloads only the TOPIC CATEGORIES of HadeethEnc.com (the CSV downloads have none) — a small job (a few hundred requests):

  python -X utf8 tools/fetch-hadeethenc-categories.py

Run it from a network that can reach hadeethenc.com (the company proxy blocks it): e.g. connect this PC to a phone hotspot.
Writes tools/hadeethenc-cache/categories.json ({ar:[…], en:[…]} from categories/list) and cat-ids.json ({categoryId: [hadith ids]}).
Then run tools/build-hadeethenc-bundle.py again: it keeps only the categories that hold agreed-upon hadith. Only GET requests, one at a time.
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


cats = {lang: get('categories/list/', language=lang) for lang in ('ar', 'en')}
json.dump(cats, io.open(os.path.join(CACHE, 'categories.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print(f"{len(cats['ar'])} categories")
members = {}
for n, c in enumerate(cats['ar'], 1):
    ids, page = [], 1
    while True:
        d = get('hadeeths/list/', language='ar', category_id=c['id'], page=page, per_page=100)
        ids += [str(h['id']) for h in d.get('data', [])]
        if page >= int(d.get('meta', {}).get('last_page', 1)):
            break
        page += 1
        time.sleep(0.15)
    members[str(c['id'])] = ids
    if n % 10 == 0:
        print(f'  {n}/{len(cats["ar"])}')
    time.sleep(0.15)
json.dump(members, io.open(os.path.join(CACHE, 'cat-ids.json'), 'w', encoding='utf-8'))
print('done:', sum(len(v) for v in members.values()), 'category memberships')
