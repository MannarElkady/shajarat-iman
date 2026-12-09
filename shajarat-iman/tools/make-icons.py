"""
App icon sources (D104: icon N1, «الشجرة في المحراب» — the tree of icon A inside a mihrab arch with a crescent; D95's icon A is kept below as `mark_a`). Writes one HTML page per PNG into
tools/icon-src/, each sized exactly; render them with headless Edge (transparent background):

  python -X utf8 -I tools/make-icons.py
  msedge --headless --disable-gpu --default-background-color=00000000 \
         --window-size=W,H --screenshot=<out.png> file:///<page.html>

The PNG list (name, size, layer) is printed by this script.
"""
import io
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'icon-src')
os.makedirs(OUT, exist_ok=True)

BG = ('<defs><radialGradient id="g" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#1F4D3B"/>'
      '<stop offset=".55" stop-color="#0B231C"/><stop offset="1" stop-color="#061114"/></radialGradient></defs>'
      '<rect width="108" height="108" fill="url(#g)"/>')


def leaf(x, y, r, s, fill, vein):
    return (f'<g transform="translate({x} {y}) rotate({r}) scale({s})"><path d="M0 0C3-7 11-9 17-7 13 0 6 3 0 0z" fill="{fill}"/>'
            f'<path d="M0 0C6-3 11-5 17-7" stroke="{vein}" stroke-width=".9" fill="none"/></g>')


def mark_a(mono=False):
    """(Old icon A, D95) The tree inside the gold prayer ring, in the 108×108 adaptive-icon grid (inside the 66 safe zone)."""
    c = '#fff' if mono else None
    trunk = c or '#8A6A43'; gold = c or '#F0CF85'; l = c or '#8FD3AE'; l2 = c or '#5FB08A'; v = c or '#E2BD6B'
    body = (f'<circle cx="54" cy="52" r="27" fill="none" stroke="{gold}" stroke-width="2.2"/>'
            f'<path d="M54 76C53 66 53 58 54 48" stroke="{trunk}" stroke-width="4" stroke-linecap="round" fill="none"/>'
            f'<path d="M54 60C48 56 44 52 42 46M54 56C60 52 64 48 66 42M54 50C52 44 53 39 55 34" stroke="{trunk}" stroke-width="2.2" stroke-linecap="round" fill="none"/>'
            + leaf(42, 46, -120, .8, l, v) + leaf(66, 42, -50, .8, l, v) + leaf(55, 34, -95, .75, l2, v)
            + leaf(47, 52, -160, .6, l2, v) + leaf(61, 49, -15, .6, l, v)
            + f'<circle cx="54" cy="25" r="2.4" fill="{gold}"/>'
            f'<path d="M40 78C48 75 60 75 68 78" stroke="{trunk}" stroke-width="2" stroke-linecap="round" fill="none"/>')
    return f'<g transform="translate(54 54) scale(1.12) translate(-54 -54)">{body}</g>'


GOLD = ('<defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBE3A6"/>'
        '<stop offset=".55" stop-color="#F0CF85"/><stop offset="1" stop-color="#C99B48"/></linearGradient></defs>')


def crescent(x, y, r, fill):
    return (f'<path d="M{x} {y-r} A{r} {r} 0 1 0 {x+r*0.92} {y+r*0.38} A{r*0.78} {r*0.78} 0 1 1 {x} {y-r}z" fill="{fill}"/>')


def mark(mono=False):
    """Icon N1 (D104): the tree of icon A inside a mihrab arch, a crescent at the apex, in the 108×108 grid."""
    c = '#fff' if mono else None
    g = c or 'url(#gold)'
    trunk = c or '#8A6A43'; l = c or '#8FD3AE'; l2 = c or '#5FB08A'; v = c or '#E2BD6B'
    tree = (f'<path d="M54 76C53 66 53 58 54 48" stroke="{trunk}" stroke-width="4" stroke-linecap="round" fill="none"/>'
            f'<path d="M54 60C48 56 44 52 42 46M54 56C60 52 64 48 66 42M54 50C52 44 53 39 55 34" stroke="{trunk}" stroke-width="2.2" stroke-linecap="round" fill="none"/>'
            + leaf(42, 46, -120, .8, l, v) + leaf(66, 42, -50, .8, l, v) + leaf(55, 34, -95, .75, l2, v)
            + leaf(47, 52, -160, .6, l2, v) + leaf(61, 49, -15, .6, l, v)
            + f'<path d="M40 78C48 75 60 75 68 78" stroke="{trunk}" stroke-width="2" stroke-linecap="round" fill="none"/>')
    arch = (f'<path d="M31 80V50Q31 31 54 21Q77 31 77 50V80" fill="none" stroke="{g}" stroke-width="3" stroke-linejoin="round"/>'
            f'<path d="M27 80H81" stroke="{g}" stroke-width="3" stroke-linecap="round"/>')
    body = arch + f'<g transform="translate(54 54) scale(0.9) translate(-54 -54) translate(0 2)">{tree}</g>' + crescent(54, 15.5, 3, g)
    # Content spans x 27–81, y 12–80: centred (+8) and scaled 0.9 so it stays inside the 66×66 safe zone.
    return ('' if mono else GOLD) + f'<g transform="translate(54 54) scale(0.9) translate(-54 -54) translate(0 8)">{body}</g>'


# Light variant of icon N1 (D127): warm paper ground, deep-gold arch and crescent, deeper-green tree.
BG_LIGHT = ('<defs><radialGradient id="gl" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#FFFDF7"/>'
            '<stop offset=".7" stop-color="#F4F1E8"/><stop offset="1" stop-color="#E6E3D4"/></radialGradient></defs>'
            '<rect width="108" height="108" fill="url(#gl)"/>')
GOLD_LIGHT = ('<defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C99B48"/>'
              '<stop offset="1" stop-color="#8A6418"/></linearGradient></defs>')


def mark_light():
    """Icon N1 for light surfaces: same drawing as `mark()`, two palettes swapped (deeper greens, brown trunk, gold-brown arch)."""
    trunk = '#6B4F2F'; l = '#3E8A66'; l2 = '#2E6B4F'; v = '#B8862F'; g = 'url(#gold)'
    tree = (f'<path d="M54 76C53 66 53 58 54 48" stroke="{trunk}" stroke-width="4" stroke-linecap="round" fill="none"/>'
            f'<path d="M54 60C48 56 44 52 42 46M54 56C60 52 64 48 66 42M54 50C52 44 53 39 55 34" stroke="{trunk}" stroke-width="2.2" stroke-linecap="round" fill="none"/>'
            + leaf(42, 46, -120, .8, l, v) + leaf(66, 42, -50, .8, l, v) + leaf(55, 34, -95, .75, l2, v)
            + leaf(47, 52, -160, .6, l2, v) + leaf(61, 49, -15, .6, l, v)
            + f'<path d="M40 78C48 75 60 75 68 78" stroke="{trunk}" stroke-width="2" stroke-linecap="round" fill="none"/>')
    arch = (f'<path d="M31 80V50Q31 31 54 21Q77 31 77 50V80" fill="none" stroke="{g}" stroke-width="3" stroke-linejoin="round"/>'
            f'<path d="M27 80H81" stroke="{g}" stroke-width="3" stroke-linecap="round"/>')
    body = arch + f'<g transform="translate(54 54) scale(0.9) translate(-54 -54) translate(0 2)">{tree}</g>' + crescent(54, 15.5, 3, g)
    return GOLD_LIGHT + f'<g transform="translate(54 54) scale(0.9) translate(-54 -54) translate(0 8)">{body}</g>'


def page(name, size, inner, view='0 0 108 108'):
    html = (f'<!doctype html><html><head><style>html,body{{margin:0;padding:0;background:transparent;overflow:hidden}}'
            f'svg{{display:block}}</style></head><body><svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="{view}">{inner}</svg></body></html>')
    io.open(os.path.join(OUT, name + '.html'), 'w', encoding='utf-8').write(html)
    print(name, size)


# Full icon (legacy launcher, store 512): background + mark.
page('icon', 1024, BG + mark())
page('store-icon-512', 512, BG + mark())
page('favicon', 48, BG + mark())
# Adaptive layers (432 = 108 dp × 4).
page('android-icon-background', 432, BG)
page('android-icon-foreground', 432, mark())
page('android-icon-monochrome', 432, mark(mono=True))
# Splash: the mark only, cropped to the ring so it fills the splash circle.
page('splash-icon', 1024, mark(), view='20 18 68 68')

# Home-screen widgets (D98): the mark on its rounded night tile, small.
page('widget-mark', 144, '<defs><clipPath id="r"><rect width="108" height="108" rx="26"/></clipPath></defs><g clip-path="url(#r)">' + BG + mark() + '</g>')

# Light variants (D127): the launcher icon the app switches to when its appearance is Light, and the light splash mark.
page('icon-light', 1024, BG_LIGHT + mark_light())
page('android-icon-background-light', 432, BG_LIGHT)
page('android-icon-foreground-light', 432, mark_light())
page('launcher-light-192', 192, BG_LIGHT + mark_light())
page('splash-icon-light', 1024, mark_light(), view='20 18 68 68')
