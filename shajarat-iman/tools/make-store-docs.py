"""
Writes the store documents from their single sources (run after editing them):
  content/privacy.json      -> docs/privacy-policy.ar.md, docs/privacy-policy.en.md
  docs/store/listing.json   -> docs/store-listing.md
  python -X utf8 -I tools/make-store-docs.py
"""
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load(path):
    return json.load(io.open(os.path.join(ROOT, path), encoding='utf-8'))


def write(path, text):
    io.open(os.path.join(ROOT, path), 'w', encoding='utf-8', newline='\n').write(text)
    print('wrote', path)


privacy = load('content/privacy.json')
for lang in ('ar', 'en'):
    d = privacy[lang]
    out = [f"# {d['title']} — {'شجرة الإيمان' if lang == 'ar' else 'Shajarat al-Iman'}", '', f"_{d['updated']}_", '']
    for s in d['sections']:
        out += [f"## {s['h']}", '']
        out += [p + '\n' for p in s['p']]
    if not privacy.get('reviewed'):
        out += ['<!-- Draft: to be checked by Legal / the Data Privacy Officer before publishing (D96). -->', '']
    write(f'docs/privacy-policy.{lang}.md', '\n'.join(out))

listing = load('docs/store/listing.json')
out = ['# Google Play listing — شجرة الإيمان / Shajarat al-Iman', '', f"Category: **{listing['category']}** · Tags: {', '.join(listing['tags'])}", '']
for lang, name in (('ar', 'العربية (ar)'), ('en', 'English (en-US)')):
    d = listing[lang]
    out += [f'## {name}', '',
            f"**Title** ({len(d['title'])}/30): {d['title']}", '',
            f"**Short description** ({len(d['short'])}/80): {d['short']}", '',
            f"**Full description** ({len(d['full'])}/4000):", '', d['full'], '',
            '**Screenshots:**', ''] + [f'{i + 1}. {s}' for i, s in enumerate(d['screenshots'])] + ['']
out += ['> Public text: review before publishing.', '']
write('docs/store-listing.md', '\n'.join(out))
