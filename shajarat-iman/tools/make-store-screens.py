"""
Play Store images (release 14): 8 phone screenshots 1080x1920 + the feature graphic 1024x500, each with an
Arabic headline and an English subline. Pages go to tools/icon-src/store-*.html; render them with
`bash tools/render-store.sh` (headless Edge) into docs/store/.

Inputs: real emulator captures in docs/store/raw/*.png (1080x2400, clean status bar) and the six widget previews in
modules/prayer-overlay/.../drawable-nodpi/widget_preview_*.png. Captions are feature names only.
  python -X utf8 -I tools/make-store-screens.py
"""
import io
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, 'icon-src')
RAW = os.path.join(ROOT, 'docs', 'store', 'raw')
PREV = os.path.join(ROOT, 'modules', 'prayer-overlay', 'android', 'src', 'main', 'res', 'drawable-nodpi')
FONTS = os.path.join(ROOT, 'node_modules', '@expo-google-fonts', 'ibm-plex-sans-arabic')


def url(p):
    return 'file:///' + p.replace('\\', '/')


# (file, Arabic headline, English subline, kind)
SHOTS = [
    ('today', 'شجرتك تنمو مع كل صلاة', 'Your tree grows with every prayer', 'phone'),
    ('card_home', 'بطاقة الأذان فوق أي تطبيق', 'The adhan card, over any app', 'phone'),
    ('widgets', 'ودجات لشاشتك الرئيسية', 'Widgets for your home screen', 'widgets'),
    ('story', 'القصة مع آياتها وتفسيرها', 'Each story with its ayat and tafsir', 'phone'),
    ('mushaf', 'المصحف بقراءة هادئة', 'The Mushaf, read calmly', 'phone'),
    ('hadith', 'حديث اليوم وأدعية لكل حال', "Today's hadith and duas for every occasion", 'phone'),
    ('more', 'الأذكار والقبلة والتقويم', 'Azkar, Qibla and the calendar', 'phone'),
    ('settings', 'صمت الصلاة والسفر والنسخة الاحتياطية', 'Prayer silence, travel mode and backup', 'trio'),
]

CSS = f'''
@font-face{{font-family:Plex;font-weight:400;src:url("{url(os.path.join(FONTS, '400Regular', 'IBMPlexSansArabic_400Regular.ttf'))}")}}
@font-face{{font-family:Plex;font-weight:500;src:url("{url(os.path.join(FONTS, '500Medium', 'IBMPlexSansArabic_500Medium.ttf'))}")}}
@font-face{{font-family:Plex;font-weight:700;src:url("{url(os.path.join(FONTS, '700Bold', 'IBMPlexSansArabic_700Bold.ttf'))}")}}
html,body{{margin:0;padding:0;overflow:hidden;font-family:Plex,sans-serif}}
.s{{position:relative;width:1080px;height:1920px;overflow:hidden;
  background:radial-gradient(90% 60% at 50% 18%,#1F4D3B 0%,#0F2E24 45%,#061114 100%)}}
.s:before{{content:"";position:absolute;inset:0;background:radial-gradient(1.5px 1.5px at 12% 8%,#F0CF85aa,transparent),
  radial-gradient(1.5px 1.5px at 86% 14%,#F0CF85aa,transparent),radial-gradient(2px 2px at 70% 5%,#fff8,transparent),
  radial-gradient(1.5px 1.5px at 30% 20%,#fff6,transparent),radial-gradient(1.5px 1.5px at 94% 30%,#F0CF8588,transparent)}}
.cap{{position:absolute;top:92px;left:60px;right:60px;text-align:center}}
.ar{{direction:rtl;font-weight:700;font-size:84px;line-height:1.25;color:#F6F3EA;margin:0}}
.en{{direction:ltr;font-weight:500;font-size:40px;line-height:1.3;color:#F0CF85;margin:18px 0 0}}
.phone{{position:absolute;top:400px;left:90px;width:900px;height:1700px;border-radius:70px 70px 0 0;overflow:hidden;
  border:4px solid rgba(240,207,133,.55);border-bottom:0;box-shadow:0 0 90px rgba(240,207,133,.20),0 30px 80px rgba(0,0,0,.5);background:#061114}}
.phone img{{display:block;width:892px;height:auto}}
.w{{position:absolute;display:block;filter:drop-shadow(0 10px 24px rgba(0,0,0,.45))}}
'''


def page(name, body, w=1080, h=1920):
    html = f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{body}</body></html>'
    io.open(os.path.join(OUT, f'store-{name}.html'), 'w', encoding='utf-8').write(html)
    print('page', name, w, h)


def caption(ar, en):
    return f'<div class="cap"><p class="ar">{ar}</p><p class="en">{en}</p></div>'


def widgets_body():
    def img(n, x, y, w, h):
        return f'<img class="w" src="{url(os.path.join(PREV, f"widget_preview_{n}.png"))}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">'
    # Row A: daytree + mytree (same height); row B: arches + branch; row C: lantern; row D: skynow. Inner width 960, margin 60.
    out = [img('daytree', 60, 410, 627, 389), img('mytree', 721, 410, 299, 389)]
    out += [img('arches', 60, 833, 463, 287), img('branch', 557, 833, 463, 287)]
    out += [img('lantern', 60, 1154, 960, 275), img('skynow', 60, 1463, 960, 277)]
    return ''.join(out)


for name, ar, en, kind in SHOTS:
    if kind == 'phone':
        body = f'<div class="s">{caption(ar, en)}<div class="phone"><img src="{url(os.path.join(RAW, name + ".png"))}"></div></div>'
    elif kind == 'trio':
        def ph(f, x, w, top):
            return (f'<div class="phone" style="left:{x}px;top:{top}px;width:{w}px;height:auto;border-radius:56px;border-bottom:4px solid rgba(240,207,133,.55)">'
                    f'<img src="{url(os.path.join(RAW, f + ".png"))}" style="width:{w - 8}px"></div>')
        body = f'<div class="s">{caption(ar, en)}' + ph('mute', 30, 500, 470) + ph('settings', 550, 500, 470) + '</div>'
    else:
        body = f'<div class="s">{caption(ar, en)}{widgets_body()}</div>'
    page(f'{SHOTS.index((name, ar, en, kind)) + 1:02d}-{name}', body)

# Feature graphic 1024x500: the Today capture on one side, name + features on the other (bilingual).
feat = f'''<div style="position:relative;width:1024px;height:500px;overflow:hidden;background:radial-gradient(80% 120% at 72% 40%,#1F4D3B,#0B231C 55%,#061114)">
<div style="position:absolute;left:60px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center;gap:6px">
 <p style="direction:rtl;margin:0;font-weight:700;font-size:78px;line-height:1.15;color:#F6F3EA;text-align:left">شجرة الإيمان</p>
 <p style="margin:0;font-weight:500;font-size:36px;color:#F0CF85">Shajarat al-Iman</p>
 <p style="direction:rtl;margin:14px 0 0;font-size:25px;color:#C9D8CF;text-align:left">مواقيت الصلاة · القرآن · الأذكار · الحديث</p>
 <p style="margin:0;font-size:21px;color:#C9D8CF">Prayer times · Quran · Azkar · Hadith</p>
</div>
<div style="position:absolute;right:70px;top:40px;width:230px;height:460px;border-radius:30px 30px 0 0;overflow:hidden;border:3px solid rgba(240,207,133,.5);border-bottom:0;box-shadow:0 0 50px rgba(240,207,133,.2)">
 <img src="{url(os.path.join(RAW, 'today.png'))}" style="display:block;width:224px;height:auto"></div>
<div style="position:absolute;right:250px;top:90px;width:230px;height:410px;border-radius:30px 30px 0 0;overflow:hidden;border:3px solid rgba(240,207,133,.3);border-bottom:0;opacity:.9">
 <img src="{url(os.path.join(RAW, 'journey.png'))}" style="display:block;width:224px;height:auto"></div>
</div>'''
io.open(os.path.join(OUT, 'store-feature.html'), 'w', encoding='utf-8').write(
    f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>{feat}</body></html>')
print('page feature')
