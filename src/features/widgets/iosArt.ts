/**
 * The pictures of the iPhone widgets, painted by the app with Skia into the folder it shares with them. The same
 * drawings as the Android widgets (`WidgetArt.kt`); words too, so that they are in IBM Plex like everywhere else.
 */
import { File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';
import { Image } from 'react-native';
import {
  ImageFormat,
  PaintStyle,
  PathOp,
  Skia,
  StrokeCap,
  StrokeJoin,
  TextAlign,
  TextDirection,
  TileMode,
  type SkCanvas,
  type SkPaint,
  type SkPath,
  type SkTypefaceFontProvider,
} from 'react-native-skia';

import type { Art, Leaf, Weight } from './iosModel';

/** Pictures are painted at this many pixels per point. */
const RES = 3;
/** Change when a drawing changes: a picture already saved under its name is not painted again. */
const VERSION = 3;

const FONTS: Record<Weight, number> = {
  regular: require('../../../modules/prayer-overlay/android/src/main/res/font/plex_regular.ttf'),
  semibold: require('../../../modules/prayer-overlay/android/src/main/res/font/plex_semibold.ttf'),
  bold: require('../../../modules/prayer-overlay/android/src/main/res/font/plex_bold.ttf'),
};

let fonts: Promise<SkTypefaceFontProvider> | null = null;

function loadFonts() {
  fonts ??= (async () => {
    const provider = Skia.TypefaceFontProvider.Make();
    for (const [weight, asset] of Object.entries(FONTS)) {
      const data = await Skia.Data.fromURI(Image.resolveAssetSource(asset)!.uri);
      provider.registerFont(Skia.Typeface.MakeFromData(data), weight);
    }
    return provider;
  })();
  return fonts;
}

export type Painted = { w: number; h: number };

const color = (c: string) => Skia.Color(c);

function fill(c: string, alpha = 1): SkPaint {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  p.setColor(color(c));
  if (alpha !== 1) p.setAlphaf(alpha);
  return p;
}

function stroke(c: string, width: number): SkPaint {
  const p = fill(c);
  p.setStyle(PaintStyle.Stroke);
  p.setStrokeWidth(width);
  p.setStrokeCap(StrokeCap.Round);
  p.setStrokeJoin(StrokeJoin.Round);
  return p;
}

const path = (d: string): SkPath => Skia.Path.MakeFromSVGString(d)!;
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

/** `#RRGGBB` with an alpha from 0 to 1. */
const withAlpha = (c: string, a: number) => `${c}${Math.round(a * 255).toString(16).padStart(2, '0')}`;

function vertical(y0: number, y1: number, colors: string[], stops: number[] | null = null) {
  return Skia.Shader.MakeLinearGradient({ x: 0, y: y0 }, { x: 0, y: y1 }, colors.map(color), stops, TileMode.Clamp);
}

function radial(x: number, y: number, r: number, colors: string[], stops: number[] | null = null) {
  return Skia.Shader.MakeRadialGradient({ x, y }, r, colors.map(color), stops, TileMode.Clamp);
}

function glow(cv: SkCanvas, x: number, y: number, r: number, c: string, alpha: number) {
  const p = fill(c);
  p.setShader(radial(x, y, r, [withAlpha(c, alpha / 255), withAlpha(c, 0)]));
  cv.drawCircle(x, y, r, p);
}

/** A crescent: a disc with a bite cut out. */
function crescent(x: number, y: number, r: number, bx: number, by: number, br: number) {
  return Skia.Path.MakeFromOp(path(circle(x, y, r)), path(circle(bx, by, br)), PathOp.Difference)!;
}

/** The five leaf places of the app icon on its 108 grid, one per prayer: x, y, turn, size. */
const SLOTS = [[61, 49, -15, 0.67], [66, 42, -50, 0.9], [55, 34, -95, 0.84], [42, 46, -120, 0.9], [47, 52, -160, 0.67]];
const FIRE = [[38, 34, 0.9], [71, 30, 0.8], [64, 66, 0.7], [41, 64, 0.7], [48, 26, 0.6], [24, 50, 0.6], [85, 56, 0.6]];

function drawEmblem(cv: SkCanvas, k: number, states: Leaf[], magic: boolean, light: boolean) {
  const pick = (dark: string, day: string) => (light ? day : dark);
  cv.save();
  cv.scale(k, k);
  cv.translate(-20, -8);
  const gold = vertical(12, 80, [pick('#FBE3A6', '#D9AE5A'), pick('#F0CF85', '#C99B48'), pick('#C99B48', '#8A6418')], [0, 0.55, 1]);
  if (magic) glow(cv, 54, 50, 30, pick('#78DCAA', '#3E8A66'), light ? 30 : 55);
  const frame = stroke('#F0CF85', 3);
  frame.setShader(gold);
  cv.drawPath(path('M31 80L31 50Q31 31 54 21Q77 31 77 50L77 80'), frame);
  cv.drawLine(27, 80, 81, 80, frame);

  cv.save();
  cv.translate(4.32, 7.08);
  cv.scale(0.92, 0.92);
  const wood = pick('#9C7749', '#7A5A36');
  cv.drawPath(path('M54 76C53 66 53 58 54 48'), stroke(wood, 4));
  cv.drawPath(path('M54 60C48 56 44 52 42 46M54 56C60 52 64 48 66 42M54 50C52 44 53 39 55 34M40 78C48 75 60 75 68 78'), stroke(wood, 2.2));
  const leaf = path('M0 0C3 -7 11 -9 17 -7C13 0 6 3 0 0Z');
  const vein = path('M0 0C6 -3 11 -5 17 -7');
  SLOTS.forEach(([x, y, turn, size], i) => {
    const st = states[i] ?? 'up';
    const a = (turn * Math.PI) / 180;
    const gx = x + 9 * size * Math.cos(a) + 4 * size * Math.sin(a);
    const gy = y + 9 * size * Math.sin(a) - 4 * size * Math.cos(a);
    if (st === 'on') glow(cv, gx, gy, 10, pick('#8FD3AE', '#3E8A66'), light ? 70 : 150);
    if (st === 'now') glow(cv, gx, gy, 12, pick('#F7DE9A', '#C99B48'), light ? 130 : 220);
    cv.save();
    cv.translate(x, y);
    cv.rotate(turn, 0, 0);
    cv.scale(size, size);
    cv.drawPath(leaf, fill(st === 'on' ? pick('#8FD3AE', '#3E8A66') : st === 'now' ? pick('#F0CF85', '#C99B48') : st === 'qada' ? pick('#8C7A55', '#C2A877') : pick('#3A5A4C', '#C9D3CB')));
    cv.drawPath(vein, stroke(st === 'on' ? pick('#E2BD6B', '#B8862F') : st === 'now' ? '#FFF6D6' : pick('#56796A', '#A9B8AE'), 0.9));
    cv.restore();
  });
  cv.restore();

  cv.drawPath(crescent(54, 15.5, 3, 55.7, 14.4, 2.4), fill(pick('#F0CF85', '#C99B48')));
  if (magic) {
    const fire = pick('#F7DE9A', '#C99B48');
    for (const [x, y, r] of FIRE) {
      glow(cv, x, y, r * 3.4, fire, 120);
      cv.drawCircle(x, y, r, fill(fire));
    }
  }
  cv.restore();
}

/** A prayer's mark on an 18×18 grid centred on (0, 0): a lit leaf, a gold bud, or a quiet drop. */
function drawMark(cv: SkCanvas, state: Leaf, lit: string, quiet: string) {
  if (state === 'on') {
    glow(cv, 0, 0, 9, '#8FD3AE', 130);
    cv.drawPath(path('M-6 3C-3 -5 5 -7 8 -6C6 1 0 5 -6 3Z'), fill(lit));
  } else if (state === 'now') {
    glow(cv, 0, 0, 9, '#F0CF85', 170);
    cv.drawOval(Skia.XYWHRect(-3.8, -5.4, 7.6, 10.8), fill('#F0CF85'));
    cv.drawOval(Skia.XYWHRect(-2.1, -3.4, 2.3, 3.6), fill('#FFF6D6'));
  } else {
    cv.drawPath(path('M0 6C-5 1 -4 -4 0 -7C4 -4 5 1 0 6Z'), fill(state === 'qada' ? '#E8CF98' : quiet));
  }
}

/** The branch across the widget with today's five prayers on it. */
function drawBranch(cv: SkCanvas, w: number, states: Leaf[], rtl: boolean, light: boolean) {
  const sx = w / 300;
  const x = (v: number) => v * sx;
  const y = (v: number) => v * 1.35 + 13;
  const d = `M${x(2)} ${y(24)}C${x(60)} ${y(13)} ${x(110)} ${y(30)} ${x(160)} ${y(20)}C${x(210)} ${y(10)} ${x(250)} ${y(9)} ${x(298)} ${y(17)}`;
  const wood = stroke('#6B4A2A', 7);
  wood.setShader(Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: w, y: 0 }, (light ? ['#5C3F22', '#8A6436', '#5C3F22'] : ['#6B4A2A', '#B58750', '#6B4A2A']).map(color), null, TileMode.Clamp));
  cv.drawPath(path(d), wood);
  // The height of the two curves at a place across.
  const yAt = (px: number) => {
    const curves = [[[2, 24], [60, 13], [110, 30], [160, 20]], [[160, 20], [210, 10], [250, 9], [298, 17]]];
    let best = Infinity;
    let found = y(20);
    for (const [p0, p1, p2, p3] of curves) {
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const u = 1 - t;
        const at = (n: number) => u * u * u * p0[n] + 3 * u * u * t * p1[n] + 3 * u * t * t * p2[n] + t * t * t * p3[n];
        const gap = Math.abs(x(at(0)) - px);
        if (gap < best) {
          best = gap;
          found = y(at(1));
        }
      }
    }
    return found;
  };
  states.forEach((state, i) => {
    const cx = (w * ((rtl ? 4 - i : i) + 0.5)) / 5;
    const size = state === 'on' || state === 'now' ? 32 : 22;
    cv.save();
    cv.translate(cx, yAt(cx) - size * 0.46);
    cv.scale(size / 18, size / 18);
    drawMark(cv, state, light ? '#2F7D57' : '#BDF0D4', light ? '#9AA89F' : '#6E7F74');
    cv.restore();
  });
}

const SKIES: Record<string, string[]> = {
  fajr: ['#2A3A6A', '#7A5A86', '#D98A6E'],
  dhuhr: ['#5DA7DB', '#8CC4E6', '#BFE3F2'],
  jumuah: ['#5DA7DB', '#8CC4E6', '#BFE3F2'],
  asr: ['#E9A65B', '#F3C98A', '#F7DDB0'],
  maghrib: ['#3B2A5A', '#B5577A', '#F0A868'],
  night: ['#0B1030', '#18204A', '#2A2F5A'],
};

/** The sky of this hour, the sun or moon on its way, and a hill with the emblem on the end side. */
function drawSky(cv: SkCanvas, w: number, h: number, phase: string, progress: number, states: Leaf[], rtl: boolean) {
  const night = !(phase in SKIES) || phase === 'isha' || phase === 'night';
  const sky = SKIES[phase] ?? SKIES.night;
  const p = fill(sky[0]);
  p.setShader(vertical(0, h, sky, [0, 0.55, 1]));
  cv.drawRect(Skia.XYWHRect(0, 0, w, h), p);
  if (night) {
    const stars = [[0.08, 0.22], [0.2, 0.7], [0.29, 0.12], [0.72, 0.18], [0.8, 0.66], [0.9, 0.3], [0.44, 0.84], [0.6, 0.08], [0.55, 0.4]];
    for (const [fx, fy] of stars) cv.drawCircle(w * fx, h * fy, 1.1, fill('#E6EBFF', 0.8));
  }
  const x0 = (w * 20) / 300;
  const x2 = (w * 280) / 300;
  const y0 = h * 0.92;
  const x1 = w * 0.5;
  const y1 = -h * 0.2;
  // The sun rises on the start side and sets on the end side.
  const t = Math.min(0.96, Math.max(0.04, rtl ? 1 - progress : progress));
  const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * x1 + t * t * x2;
  const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * y1 + t * t * y0;
  const r = 15;
  const halo = night ? '#FFF1C8' : '#FFECB4';
  const around = fill(halo);
  around.setShader(radial(bx, by, r * 2.8, [withAlpha(halo, 0.8), withAlpha(halo, 0)]));
  cv.drawCircle(bx, by, r * 2.8, around);
  const body = fill('#FFF6D6');
  body.setShader(radial(bx, by, r, ['#FFF6D6', night ? '#F3E4B0' : '#F7D27A']));
  if (night) cv.drawPath(crescent(bx, by, r, bx + r * 0.45, by - r * 0.3, r * 0.85), body);
  else cv.drawCircle(bx, by, r, body);
  // The hill and the emblem: on the left in Arabic, on the right in English. The emblem itself is never mirrored.
  const eh = Math.min(74, h * 0.47);
  const ew = (eh * 68) / 78;
  const hillX = rtl ? -w * 0.1 : w * 0.4;
  cv.drawOval(Skia.XYWHRect(hillX, h - 43, w * 0.7, 94), fill(night ? '#1F3B2E' : '#2E4A3A'));
  cv.save();
  cv.translate(rtl ? 19 : w - 19 - ew, h - eh - 46);
  drawEmblem(cv, ew / 68, states, true, false);
  cv.restore();
}

const ARCHES = [['#2B3D6B', '#E7A07A'], ['#3F86BD', '#8CC4E0'], ['#C98F42', '#E9C47F'], ['#6B3C68', '#E07A5F'], ['#151A3A', '#2C3266']];
const DIM = [['#394156', '#B99A89'], ['#607F97', '#8EA7B3'], ['#A18765', '#BAAA8C'], ['#564154', '#B3867A'], ['#1E202E', '#383B52']];

/** A mihrab arch of the day: its own sky, a gold edge when its prayer is now. */
function drawArch(cv: SkCanvas, w: number, h: number, index: number, look: 'on' | 'cur' | 'dim') {
  const edge = look === 'cur' ? 2 : 1;
  const [a, b, c, d] = [edge / 2, edge / 2, w - edge / 2, h - edge / 2];
  const top = Math.min(30, w / 2 - edge);
  const shape = path(`M${a} ${b + top}Q${a} ${b} ${a + top} ${b}L${c - top} ${b}Q${c} ${b} ${c} ${b + top}L${c} ${d - 10}Q${c} ${d} ${c - 10} ${d}L${a + 10} ${d}Q${a} ${d} ${a} ${d - 10}Z`);
  const colors = (look === 'dim' ? DIM : ARCHES)[index];
  const p = fill(colors[0]);
  p.setShader(vertical(0, h, colors));
  cv.drawPath(shape, p);
  cv.drawPath(shape, stroke(look === 'cur' ? '#F0CF85' : withAlpha('#FFFFFF', look === 'dim' ? 0.1 : 0.15), edge));
}

/** The widget's night (or paper) with its few stars. */
/** The one-colour tree of the lock screen, drawn in 48 × 48 as on the design page. */
function drawMono(cv: SkCanvas, filled: number) {
  const line = stroke('#FFFFFF', 1.6);
  line.setStrokeCap(StrokeCap.Round);
  cv.drawPath(Skia.Path.MakeFromSVGString('M24 44V20M24 34c-5-1-9-4-10-8M24 31c5-1 9-4 10-8M20 44h8')!, line);
  const leaf = Skia.Path.MakeFromSVGString('M0 0C3-6 10-6 14 0C10 6 3 6 0 0Z')!;
  [[14, 26, -150], [34, 23, -30], [24, 20, -90], [18, 30, -120], [30, 27, -60]].forEach(([x, y, turn], i) => {
    cv.save();
    cv.translate(x, y);
    cv.rotate(turn, 0, 0);
    if (i < filled) cv.drawPath(leaf, fill('#FFFFFF'));
    cv.drawPath(leaf, line);
    cv.restore();
  });
}

function drawNight(cv: SkCanvas, w: number, h: number, light: boolean) {
  const [a, b, c] = light ? ['#FFFBF0', '#F6EEDB', '#EADFC4'] : ['#1D4636', '#0E2620', '#081512'];
  const p = fill(a);
  p.setShader(radial(w * 0.7, 0, 260, [a, b, c], [0, 0.5, 1]));
  cv.drawRect(Skia.XYWHRect(0, 0, w, h), p);
  if (light) return;
  for (const [x, y, r] of [[19, 11, 1], [64.5, 22.5, 0.5], [133, 9, 1], [190.5, 30.5, 0.5], [241, 13, 1], [40.5, 58.5, 0.5]]) cv.drawCircle(x, y, r, fill('#FFF3CC', 0.7));
}

function surfaceOf(w: number, h: number) {
  const surface = Skia.Surface.MakeOffscreen(Math.ceil(w * RES), Math.ceil(h * RES));
  if (!surface) throw new Error('no surface');
  surface.getCanvas().scale(RES, RES);
  return surface;
}

/** Draws one picture and returns it as base64 PNG with its size in points. */
async function paint(art: Art, light: boolean): Promise<{ png: string; w: number; h: number }> {
  let w = 0;
  let h = 0;
  let draw: (cv: SkCanvas) => void;
  if (art.kind === 'words') {
    // White letters: the widget tints them. The soft shadow is for words over the arches and the sky.
    const builder = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Left, textDirection: /[\u0600-\u06FF]/.test(art.text) ? TextDirection.RTL : TextDirection.LTR }, await loadFonts()).pushStyle({
      color: color('#FFFFFF'),
      fontFamilies: [art.weight],
      fontSize: art.size,
      shadows: art.shadow ? [{ color: color('#00000099'), offset: { x: 0, y: 1 }, blurRadius: 3 }] : undefined,
    });
    const text = builder.addText(art.text).build();
    text.layout(1000);
    const pad = art.shadow ? 3 : 1;
    w = Math.ceil(text.getLongestLine()) + pad * 2;
    // The same room above and below the baseline as Android's words, so both phones set them alike.
    const up = art.size * 0.98;
    h = Math.ceil(up + art.size * 0.42 + pad);
    // A right-to-left line ends at the right edge of the layout: lay it out again at its own width.
    text.layout(w - pad * 2 + 1);
    draw = (cv) => text.paint(cv, pad, up - text.getLineMetrics()[0].baseline);
  } else if (art.kind === 'emblem') {
    w = art.width;
    h = (art.width * 78) / 68;
    draw = (cv) => drawEmblem(cv, w / 68, art.states, art.magic, light);
  } else if (art.kind === 'mono') {
    w = h = 56;
    draw = (cv) => {
      cv.scale(56 / 48, 56 / 48);
      drawMono(cv, art.filled);
    };
  } else if (art.kind === 'mark') {
    w = h = 30;
    draw = (cv) => {
      cv.scale(w / 18, w / 18);
      cv.translate(9, 9);
      drawMark(cv, art.state, '#BDF0D4', '#FFFFFFCC');
    };
  } else if (art.kind === 'branch') {
    w = art.width;
    h = 56;
    draw = (cv) => drawBranch(cv, w, art.states, art.rtl, light);
  } else if (art.kind === 'sky') {
    w = 338;
    h = 158;
    draw = (cv) => drawSky(cv, w, h, art.phase, art.progress, art.states, art.rtl);
  } else if (art.kind === 'arch') {
    w = 60;
    h = 112;
    draw = (cv) => drawArch(cv, w, h, art.index, art.look);
  } else {
    w = 338;
    h = 158;
    draw = (cv) => drawNight(cv, w, h, light);
  }
  const surface = surfaceOf(w, h);
  draw(surface.getCanvas());
  surface.flush();
  return { png: await surface.makeImageSnapshot().encodeToBase64(ImageFormat.PNG, 100), w, h };
}

/** Pictures that differ between the light and the dark look. */
export const themed = (art: Art) => art.kind === 'emblem' || art.kind === 'branch' || art.kind === 'night';

/** A short name for a picture: the same drawing is saved once. */
export function fileName(art: Art, light: boolean) {
  const s = JSON.stringify(art);
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < s.length; i++) {
    a = (a * 33) ^ s.charCodeAt(i);
    b = (b * 31) ^ s.charCodeAt(i);
  }
  return `w${VERSION}-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${light ? '-l' : ''}.png`;
}

/** Each picture's size is kept in a file beside the pictures, so a saved one is not painted again after a restart. */
type Sizes = Record<string, [number, number]>;
let sizes: Sizes | null = null;
const index = () => new File(widgetsDirectory, 'sizes.json');

async function readSizes(): Promise<Sizes> {
  try {
    return index().exists ? JSON.parse(await index().text()) : {};
  } catch {
    return {};
  }
}

/** Writes the sizes of the pictures still in use. */
export function saveSizes(used: Set<string>) {
  if (!sizes) return;
  sizes = Object.fromEntries(Object.entries(sizes).filter(([name]) => used.has(name)));
  index().write(JSON.stringify(sizes));
}

export async function painted(art: Art, light: boolean): Promise<Painted> {
  const name = fileName(art, light);
  const file = new File(widgetsDirectory, name);
  sizes ??= await readSizes();
  let size = sizes[name];
  if (!size || !file.exists) {
    const drawn = await paint(art, light);
    size = sizes[name] = [drawn.w, drawn.h];
    file.write(drawn.png, { encoding: 'base64' });
  }
  return { w: size[0], h: size[1] };
}
