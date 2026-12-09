"""
Play feature graphic pages (1024×500, ar + en) → tools/icon-src/feature-{lang}.html.
Render each with headless Edge at --window-size=1024,500 into docs/store/feature-{lang}.png.
Uses the app mark from make-icons.py and the Today screenshot in docs/store/screens/{lang}/1-today.png.
"""
import io
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
src = io.open(os.path.join(HERE, 'make-icons.py'), encoding='utf-8').read()
# make-icons.py has a dash in its name, so its definitions are loaded with exec.
ns = {'__file__': os.path.join(HERE, 'make-icons.py'), '__name__': 'icons'}
# Run only the definitions (BG, leaf, mark), not the page writes.
exec(src.split('# Full icon')[0], ns)
BG, mark = ns['BG'], ns['mark']

TEXT = {
    'ar': ('شجرة الإيمان', 'قليلٌ دائم… ينمو كل يوم', 'مواقيت الصلاة والأذان · قصص القرآن · بلا إعلانات', 'rtl'),
    'en': ('Shajarat al-Iman', 'Small and steady, growing every day', 'Prayer times & athan · Quran stories · No ads', 'ltr'),
}
for lang, (name, tag, sub, d) in TEXT.items():
    shot = 'file:///' + os.path.join(ROOT, 'docs', 'store', 'screens', lang, '1-today.png').replace('\\', '/')
    html = f'''<!doctype html><html dir="{d}"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap">
<style>html,body{{margin:0;width:1024px;height:500px;overflow:hidden;font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif}}
.fg{{width:1024px;height:500px;display:flex;align-items:center;justify-content:space-between;padding:0 70px;box-sizing:border-box;
background:radial-gradient(80% 120% at {"70%" if d == "rtl" else "30%"} 40%,#1F4D3B,#0B231C 55%,#061114)}}
.t{{display:flex;flex-direction:column;gap:10px;max-width:560px}} h1{{margin:0;font-size:58px;line-height:1.15;color:#F6F3EA}}
.tag{{color:#F0CF85;font-size:27px;margin:0}} .sub{{color:#C9D8CF;font-size:18px;margin:0}}
.ph{{height:440px;border-radius:26px;overflow:hidden;border:3px solid rgba(240,207,133,.4);box-shadow:0 0 50px rgba(240,207,133,.18)}} .ph img{{height:100%;display:block}}</style></head>
<body><div class="fg"><div class="t"><svg width="96" height="96" viewBox="0 0 108 108"><clipPath id="c"><rect width="108" height="108" rx="26"/></clipPath><g clip-path="url(#c)">{BG}{mark()}</g></svg>
<h1>{name}</h1><p class="tag">{tag}</p><p class="sub">{sub}</p></div><div class="ph"><img src="{shot}"></div></div></body></html>'''
    io.open(os.path.join(HERE, 'icon-src', f'feature-{lang}.html'), 'w', encoding='utf-8').write(html)
    print('feature', lang)
