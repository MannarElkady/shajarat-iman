"""
Writes the home-screen widget layouts, drawables, colours and picker entries (design §44) into
modules/prayer-overlay/android/src/main/res/. RemoteViews finds views by id, so the five-column rows are generated here.
  python -X utf8 -I tools/make-widget-layouts.py
The picker previews are real screenshots in res/drawable-nodpi/widget_preview_*.png (not generated here).
Widgets: «الفانوس» 4×1 · «شجرة اليوم» 4×2 · «شجرتي» 2×2 (1×1, 2×1, lock screen) · «أقواس اليوم» 4×2 ·
«غصن اليوم» 4×2 · «سماء اليوم» 4×1. A widget placed on one row before keeps working: the code hides the extra lines.
"""
import colorsys
import io
import os

RES = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'modules', 'prayer-overlay', 'android', 'src', 'main', 'res')
A = 'xmlns:android="http://schemas.android.com/apk/res/android"'
HEAD = '<?xml version="1.0" encoding="utf-8"?>\n'


def w(sub, name, s):
    path = os.path.join(RES, sub, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    io.open(path, 'w', encoding='utf-8', newline='\n').write(HEAD + s.strip() + '\n')
    print('wrote', sub + '/' + name)


# ---------- colours: values/ is the light parchment, values-night/ the night garden ----------
# name: (light, dark)
COLORS = {
    'wt_bg0': ('#FFFFFBF0', '#FF1D4636'), 'wt_bg1': ('#FFF6EEDB', '#FF0E2620'), 'wt_bg2': ('#FFEADFC4', '#FF081512'),
    'wt_ink': ('#FF1E3A2F', '#FFF6F3EA'), 'wt_soft': ('#FF5E6F66', '#FFC3CEC8'), 'wt_faint': ('#FF8A978F', '#FF8F9C95'),
    'wt_gold': ('#FF8A6418', '#FFF0CF85'), 'wt_leaf': ('#FF2F7D57', '#FF8FD3AE'), 'wt_border': ('#73C29A45', '#47F0CF85'),
    'wt_star': ('#00000000', '#B3FFF3CC'), 'wt_pill_a': ('#FFF7DE9A', '#FFF7DE9A'), 'wt_pill_b': ('#FFDDAF55', '#FFDDAF55'),
    'wt_pill_ink': ('#FF14201B', '#FF14201B'),
}
for i, sub in enumerate(('values', 'values-night')):
    w(sub, 'widget_colors.xml', '<resources>\n' + ''.join(f'  <color name="{k}">{v[i]}</color>\n' for k, v in COLORS.items()) + '</resources>')

# The corners follow the phone's own widget radius where it has one.
w('values', 'widget_dimens.xml', '<resources>\n  <dimen name="widget_radius">24dp</dimen>\n</resources>')
w('values-v31', 'widget_dimens.xml', '<resources>\n  <dimen name="widget_radius">@android:dimen/system_app_widget_background_radius</dimen>\n</resources>')

# ---------- drawables ----------
STARS = [(18, 10, 2), (64, 22, 1), (132, 8, 2), (190, 30, 1), (240, 12, 2), (40, 58, 1)]
stars = ''.join(f'  <item android:left="{x}dp" android:top="{y}dp" android:width="{s}dp" android:height="{s}dp" android:gravity="top|left">'
                f'<shape android:shape="oval"><solid android:color="@color/wt_star" /></shape></item>\n' for x, y, s in STARS)
w('drawable', 'widget_night.xml', f'''<layer-list {A}>
  <item>
    <shape android:shape="rectangle">
      <gradient android:type="radial" android:gradientRadius="260dp" android:centerX="0.7" android:centerY="0" android:startColor="@color/wt_bg0" android:centerColor="@color/wt_bg1" android:endColor="@color/wt_bg2" />
      <corners android:radius="@dimen/widget_radius" />
      <stroke android:width="1dp" android:color="@color/wt_border" />
    </shape>
  </item>
{stars}</layer-list>''')
w('drawable', 'widget_pill.xml', f'''<shape {A} android:shape="rectangle">
  <gradient android:angle="270" android:startColor="@color/wt_pill_a" android:endColor="@color/wt_pill_b" />
  <corners android:radius="18dp" />
</shape>''')

# The five mihrab arches, each in the colour of its sky: plain, dimmed (not yet) and ringed with gold (now).
SKY = [('#2B3D6B', '#E7A07A'), ('#3F86BD', '#8CC4E0'), ('#C98F42', '#E9C47F'), ('#6B3C68', '#E07A5F'), ('#151A3A', '#2C3266')]


def dim(hx):
    r, g, b = (int(hx[k:k + 2], 16) / 255 for k in (1, 3, 5))
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    return '#' + ''.join(f'{round(c * 255):02X}' for c in colorsys.hsv_to_rgb(h, s * .55, v * .8))


for i, (a, b) in enumerate(SKY):
    for suffix, top, bottom, stroke in (('', a, b, '<stroke android:width="1dp" android:color="#26FFFFFF" />'),
                                        ('_dim', dim(a), dim(b), '<stroke android:width="1dp" android:color="#1AFFFFFF" />'),
                                        ('_cur', a, b, '<stroke android:width="2dp" android:color="#FFF0CF85" />')):
        w('drawable', f'widget_arch{i}{suffix}.xml', f'''<shape {A} android:shape="rectangle">
  <gradient android:angle="270" android:startColor="{top}" android:endColor="{bottom}" />
  <corners android:topLeftRadius="40dp" android:topRightRadius="40dp" android:bottomLeftRadius="10dp" android:bottomRightRadius="10dp" />
  {stroke}
</shape>''')


# ---------- layouts ----------
# Sizes are the §44 mockup's px × 1.35 (the mockup phone is 300 px wide, the real one 411 dp).
# RemoteViews cannot use the app's font in a TextView (the launcher inflates it), so every word is an ImageView that
# Widgets.kt fills with the word drawn in IBM Plex, white; `android:tint` colours it and follows light/night by itself.
def word(vid, color=None, extra=''):
    tint = f'android:tint="{color}" ' if color else ''
    return (f'<ImageView android:id="@+id/{vid}" android:layout_width="wrap_content" android:layout_height="wrap_content" '
            f'android:adjustViewBounds="true" android:scaleType="fitCenter" {tint}{extra}/>')


def cd(size, color, extra=''):
    return (f'<Chronometer android:id="@+id/w_cd" android:layout_width="wrap_content" android:layout_height="wrap_content" '
            f'android:textColor="{color}" android:textSize="{size}sp" android:fontFamily="sans-serif" android:textStyle="bold" android:includeFontPadding="false" {extra}/>')


def img(vid, width, height, extra=''):
    """A picture drawn at its design size: shrunk when there is less room, never enlarged."""
    return (f'<ImageView android:id="@+id/{vid}" android:layout_width="{width}" android:layout_height="{height}" '
            f'android:scaleType="centerInside" android:importantForAccessibility="no" {extra}/>')


def row(inner, extra='', vid=None, width='match_parent', height='wrap_content', gravity='center_vertical'):
    i = f'android:id="@+id/{vid}" ' if vid else ''
    return (f'<LinearLayout {i}android:layout_width="{width}" android:layout_height="{height}" android:orientation="horizontal" '
            f'android:gravity="{gravity}" {extra}>\n{inner}\n</LinearLayout>')


def col(inner, extra='', vid=None, width='wrap_content', height='wrap_content'):
    i = f'android:id="@+id/{vid}" ' if vid else ''
    return f'<LinearLayout {i}android:layout_width="{width}" android:layout_height="{height}" android:orientation="vertical" {extra}>\n{inner}\n</LinearLayout>'


def grow(inner=''):
    """A box that takes the room left in a row (RemoteViews has no plain View)."""
    return f'<FrameLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1">{inner}</FrameLayout>'


SPACE = '<FrameLayout android:layout_width="match_parent" android:layout_height="0dp" android:layout_weight="1" />\n'
INK, SOFT, GOLD, PILL_INK = '@color/wt_ink', '@color/wt_soft', '@color/wt_gold', '@color/wt_pill_ink'
SHADOW = 'android:shadowColor="#99000000" android:shadowRadius="6" android:shadowDy="1"'
EMPTY = (f'<TextView android:id="@+id/w_empty" android:layout_width="match_parent" android:layout_height="match_parent" android:gravity="center" '
         f'android:visibility="gone" android:textColor="{SOFT}" android:textSize="13sp" android:fontFamily="@font/plex_regular" android:text="@string/widget_loading" />')


def layout(name, note, body, background='android:background="@drawable/widget_night"', under=''):
    w('layout', name, f'''<!-- {note} -->
<FrameLayout {A} android:id="@+id/w_root" android:layout_width="match_parent" android:layout_height="match_parent" {background}>
{under}
{body}
{EMPTY}
</FrameLayout>''')


def pill(inner, extra=''):
    return (f'<LinearLayout android:id="@+id/w_pill" android:layout_width="wrap_content" android:layout_height="wrap_content" android:background="@drawable/widget_pill" '
            f'android:gravity="center" android:paddingStart="16dp" android:paddingEnd="16dp" android:paddingTop="5dp" android:paddingBottom="6dp" {extra}>\n{inner}\n</LinearLayout>')


BODY = 'android:id="@+id/w_body"'

layout('widget_lantern.xml', '«الفانوس» (4×1): the emblem, the next prayer, the countdown in a gold pill.', row(
    img('w_art', '62dp', '72dp')
    + col(word('w_name', INK) + word('w_time', SOFT), 'android:layout_weight="1" android:layout_marginStart="8dp"', width='0dp')
    + pill(word('w_after', PILL_INK) + cd(20, PILL_INK), 'android:orientation="vertical" android:layout_marginStart="6dp"'),
    'android:paddingStart="10dp" android:paddingEnd="12dp"', vid='w_body', height='match_parent'))

labels = row(''.join(f'<FrameLayout android:layout_width="0dp" android:layout_height="wrap_content" android:layout_weight="1">'
                     + word(f'l{i}', extra='android:layout_gravity="center"') + '</FrameLayout>' for i in range(5)), vid='w_labels', width='170dp')
layout('widget_daytree.xml', '«شجرة اليوم» (4×2): the words on the start side, the large emblem and the five names on the other.', row(
    col(word('w_header', GOLD)
        + word('w_name', INK, 'android:layout_marginTop="6dp"')
        + word('w_time', SOFT)
        + pill(word('w_after', PILL_INK, 'android:layout_marginEnd="6dp"') + cd(18, PILL_INK), 'android:orientation="horizontal" android:layout_marginTop="8dp"')
        + word('w_target', GOLD, 'android:layout_marginTop="6dp"'),
        'android:layout_weight="1" android:gravity="center_vertical"', width='0dp', height='match_parent')
    + col(img('w_art', '170dp', '0dp', 'android:layout_weight="1"') + labels, 'android:gravity="center_horizontal"', height='match_parent'),
    'android:paddingStart="16dp" android:paddingEnd="6dp" android:paddingTop="6dp" android:paddingBottom="8dp"', vid='w_body', height='match_parent'))

layout('widget_mytree.xml', '«شجرتي» (2×2): the emblem in the middle, the prayer above, the countdown below.',
       f'''<FrameLayout {BODY} android:layout_width="match_parent" android:layout_height="match_parent">
  {img('w_art', 'match_parent', 'match_parent', 'android:paddingTop="24dp" android:paddingBottom="28dp" android:paddingStart="8dp" android:paddingEnd="8dp"')}
  {col(word('w_name', INK) + word('w_time', SOFT), 'android:layout_marginStart="14dp" android:layout_marginTop="9dp"')}
  {row(word('w_after', SOFT, 'android:layout_marginEnd="5dp"') + cd(18, GOLD), 'android:layout_gravity="bottom|center_horizontal" android:layout_marginBottom="8dp"', width='wrap_content')}
</FrameLayout>''')
layout('widget_mytree_tiny.xml', '«شجرتي» (1×1): the emblem alone.',
       f'''<FrameLayout {BODY} android:layout_width="match_parent" android:layout_height="match_parent">
  {img('w_art', 'match_parent', 'match_parent', 'android:padding="5dp"')}
</FrameLayout>''')
layout('widget_mytree_wide.xml', '«شجرتي» (2×1): the emblem, the prayer and the countdown.', row(
    img('w_art', '53dp', '61dp')
    + col(word('w_name', INK) + row(word('w_after', GOLD, 'android:layout_marginEnd="4dp"') + cd(12, GOLD), width='wrap_content'),
          'android:layout_weight="1" android:layout_marginStart="8dp"', width='0dp'),
    'android:paddingStart="10dp" android:paddingEnd="10dp"', vid='w_body', height='match_parent'))
# The lock screen: one colour on a faint panel (design page «البطاقات والوضع الأفقي»).
w('drawable', 'widget_lock_panel.xml', f'''<shape {A} android:shape="rectangle">
  <solid android:color="#1CFFFFFF" />
  <corners android:radius="20dp" />
</shape>''')
w('drawable', 'ic_widget_clock.xml', f'''<vector {A} android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
  <path android:pathData="M12,3a9,9 0,1 1,0 18a9,9 0,1 1,0 -18M12,7v5l3,2" android:strokeColor="#FFFFFF" android:strokeWidth="1.6" android:strokeLineCap="round" android:strokeLineJoin="round" />
</vector>''')
LOCK = 'android:background="@drawable/widget_lock_panel"'
layout('widget_lock_line.xml', "The lock screen's one line: a clock, the next prayer and how long until it.", row(
    '<ImageView android:layout_width="24dp" android:layout_height="24dp" android:src="@drawable/ic_widget_clock" android:importantForAccessibility="no" />'
    + col(word('w_name', '#FFFFFF') + word('w_time', '#FFFFFF'), 'android:layout_weight="1" android:layout_marginStart="10dp"', width='0dp'),
    'android:paddingStart="14dp" android:paddingEnd="14dp"', vid='w_body', height='match_parent'), background=LOCK)

arches = ''.join(f'''<FrameLayout android:id="@+id/a{i}" android:layout_width="0dp" android:layout_height="match_parent" android:layout_weight="1" android:layout_marginStart="3dp" android:layout_marginEnd="3dp">
  {col(img(f'a{i}_mark', '30dp', '30dp', 'android:layout_marginTop="26dp"') + SPACE
       + word(f'a{i}_name') + word(f'a{i}_time'),
       'android:gravity="center_horizontal" android:paddingBottom="8dp"', width='match_parent', height='match_parent')}
</FrameLayout>''' for i in range(5))
header = row(img('w_mark', '23dp', '27dp', 'android:layout_marginEnd="6dp"')
             + grow(word('w_header', SOFT)) + word('w_target', GOLD, 'android:layout_marginStart="8dp"'), vid='w_head')
layout('widget_arches.xml', '«أقواس اليوم» (4×2): five mihrab arches, each in its sky.',
       col(header + row(arches, 'android:layout_weight="1" android:layout_marginTop="6dp"', height='0dp'),
           'android:paddingStart="9dp" android:paddingEnd="9dp" android:paddingTop="7dp" android:paddingBottom="9dp"', vid='w_body', width='match_parent', height='match_parent'))

names = row(''.join(col(word(f'b{i}_name') + word(f'b{i}_time', SOFT), 'android:layout_weight="1" android:gravity="center_horizontal"', width='0dp') for i in range(5)))
foot = row(word('w_name', GOLD, 'android:layout_marginEnd="6dp"') + word('w_after', SOFT, 'android:layout_marginEnd="5dp"') + cd(15, GOLD), vid='w_foot', gravity='end|center_vertical')
layout('widget_branch.xml', '«غصن اليوم» (4×2): the glowing branch with the five prayers, their names, and the next one.',
       col(row(grow(word('w_header', SOFT)) + word('w_target', GOLD, 'android:layout_marginStart="8dp"'), vid='w_head')
           + '<ImageView android:id="@+id/w_art" android:layout_width="match_parent" android:layout_height="wrap_content" android:layout_marginTop="6dp" android:adjustViewBounds="true" android:scaleType="fitCenter" android:importantForAccessibility="no" />\n'
           + names + SPACE + foot,
           'android:paddingStart="12dp" android:paddingEnd="12dp" android:paddingTop="8dp" android:paddingBottom="8dp"', vid='w_body', width='match_parent', height='match_parent'))

# The emblem is painted into the sky picture, on the end side; the words keep clear of it.
layout('widget_skynow.xml', '«سماء اليوم» (4×1): the sky of this hour, the sun on its arc, the emblem on a hill; the name above, the countdown below.',
       f'''<FrameLayout {BODY} android:layout_width="match_parent" android:layout_height="match_parent">
  {col(word('w_name') + word('w_time'), 'android:layout_gravity="top|start" android:gravity="start" android:layout_marginStart="18dp" android:layout_marginTop="11dp"')}
  {row(word('w_after', extra='android:layout_marginEnd="5dp"') + cd(21, '#FFFFE7A8'), 'android:layout_gravity="bottom|start" android:layout_marginStart="18dp" android:layout_marginBottom="11dp"', width='wrap_content')}
</FrameLayout>''',
       background='', under='<ImageView android:id="@+id/w_art" android:layout_width="match_parent" android:layout_height="match_parent" android:scaleType="fitXY" android:importantForAccessibility="no" />')

# ---------- picker entries ----------
# file: (layout, preview, description, cellsW, cellsH, minW, minH, minResizeW, minResizeH, category)
INFOS = {
    'widget_lantern_info': ('widget_lantern', 'lantern', 'widget_lantern_desc', 4, 1, 250, 60, 180, 60, 'home_screen|keyguard'),
    'widget_next_info': ('widget_daytree', 'daytree', 'widget_daytree_desc', 4, 2, 250, 130, 180, 60, 'home_screen'),
    'widget_mytree_info': ('widget_mytree', 'mytree', 'widget_mytree_desc', 2, 2, 110, 110, 40, 40, 'home_screen'),
    'widget_daysky_info': ('widget_arches', 'arches', 'widget_arches_desc', 4, 2, 250, 130, 180, 60, 'home_screen'),
    'widget_day_info': ('widget_branch', 'branch', 'widget_branch_desc', 4, 2, 250, 130, 180, 60, 'home_screen'),
    'widget_line_info': ('widget_skynow', 'skynow', 'widget_skynow_desc', 4, 1, 250, 60, 180, 60, 'home_screen|keyguard'),
}
for name, (lay, prev, desc, cw, ch, mw, mh, rw, rh, cat) in INFOS.items():
    w('xml', name + '.xml', f'''<appwidget-provider {A}
  android:minWidth="{mw}dp"
  android:minHeight="{mh}dp"
  android:minResizeWidth="{rw}dp"
  android:minResizeHeight="{rh}dp"
  android:targetCellWidth="{cw}"
  android:targetCellHeight="{ch}"
  android:resizeMode="horizontal|vertical"
  android:updatePeriodMillis="21600000"
  android:initialLayout="@layout/{lay}"
  android:previewImage="@drawable/widget_preview_{prev}"
  android:description="@string/{desc}"
  android:widgetCategory="{cat}" />''')

# ---------- Samsung's lock screen (One UI 9): kept word for word ----------
w('values', 'samsung_widget_attrs.xml', r'''<!-- Samsung's lock-screen widget marks (One UI 9). Not documented by Samsung: see the plan of 2026-12-25. -->
<resources>
  <attr name="targetHost" format="integer" />
  <attr name="widgetSize" format="integer" />
  <attr name="widgetStyle" format="integer" />
  <attr name="initialLayoutTiny" format="reference" />
  <attr name="initialLayoutSmall" format="reference" />
  <attr name="previewLayoutTiny" format="reference" />
  <attr name="previewLayoutSmall" format="reference" />
</resources>''')
w('layout', 'widget_sam_line.xml', r'''<!-- Samsung's lock screen, 2x1: white, no panel (the phone colours it like the clock). -->
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android" android:id="@+id/w_root" android:layout_width="match_parent" android:layout_height="match_parent">
<LinearLayout android:id="@+id/w_body" android:layout_width="match_parent" android:layout_height="match_parent" android:orientation="horizontal" android:gravity="center">
  <ImageView android:layout_width="20dp" android:layout_height="20dp" android:src="@drawable/ic_widget_clock" android:importantForAccessibility="no" />
  <LinearLayout android:layout_width="wrap_content" android:layout_height="wrap_content" android:orientation="vertical" android:layout_marginStart="8dp">
    <ImageView android:id="@+id/w_name" android:layout_width="wrap_content" android:layout_height="wrap_content" android:adjustViewBounds="true" android:scaleType="fitCenter" android:tint="#FFFFFF" />
    <ImageView android:id="@+id/w_time" android:layout_width="wrap_content" android:layout_height="wrap_content" android:adjustViewBounds="true" android:scaleType="fitCenter" android:tint="#FFFFFF" />
  </LinearLayout>
</LinearLayout>
<TextView android:id="@+id/w_empty" android:layout_width="match_parent" android:layout_height="match_parent" android:gravity="center" android:visibility="gone" android:textColor="#FFFFFF" android:textSize="11sp" android:fontFamily="@font/plex_regular" android:text="@string/widget_loading" />
</FrameLayout>''')
w('layout', 'widget_sam_line_preview.xml', r'''<!-- The 2x1 widget as the picker shows it. -->
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android" android:id="@+id/w_root" android:layout_width="match_parent" android:layout_height="match_parent">
<LinearLayout android:id="@+id/w_body" android:layout_width="match_parent" android:layout_height="match_parent" android:orientation="horizontal" android:gravity="center">
  <ImageView android:layout_width="20dp" android:layout_height="20dp" android:src="@drawable/ic_widget_clock" android:importantForAccessibility="no" />
  <LinearLayout android:layout_width="wrap_content" android:layout_height="wrap_content" android:orientation="vertical" android:layout_marginStart="8dp">
    <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:maxLines="1" android:textColor="#FFFFFF" android:textSize="15sp" android:fontFamily="@font/plex_bold" android:text="@string/widget_sample_next" />
    <TextView android:layout_width="wrap_content" android:layout_height="wrap_content" android:maxLines="1" android:textColor="#FFFFFF" android:textSize="11sp" android:fontFamily="@font/plex_regular" android:text="@string/widget_sample_in" />
  </LinearLayout>
</LinearLayout>
<TextView android:id="@+id/w_empty" android:layout_width="match_parent" android:layout_height="match_parent" android:gravity="center" android:visibility="gone" android:textColor="#FFFFFF" android:textSize="11sp" android:fontFamily="@font/plex_regular" android:text="@string/widget_loading" />
</FrameLayout>''')
w('xml', 'widget_sam_line_info.xml', r'''<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android" xmlns:app="http://schemas.android.com/apk/res-auto"
  android:minWidth="110dp"
  android:minHeight="50dp"
  android:targetCellWidth="2"
  android:targetCellHeight="1"
  android:updatePeriodMillis="1800000"
  android:initialLayout="@layout/widget_sam_line"
  android:previewLayout="@layout/widget_sam_line_preview"
  android:description="@string/widget_lockline_desc"
  android:widgetCategory="0x2000"
  app:previewLayoutSmall="@layout/widget_sam_line_preview"
  app:targetHost="6"
  app:widgetSize="2"
  app:widgetStyle="2" />''')
w('xml', 'widget_sam_line_oneui.xml', r'''<samsung-appwidget-info xmlns:app="http://schemas.android.com/apk/res-auto"
  app:initialLayoutSmall="@layout/widget_sam_line"
  app:previewLayoutSmall="@layout/widget_sam_line_preview"
  app:targetHost="6"
  app:widgetSize="2" />''')
