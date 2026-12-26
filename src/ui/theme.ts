/**
 * Style D "Magical Tree" tokens (D48) — values from plans/06-ui-ux-design.md "Step 3 decisions"
 * and the mockups at https://claude.ai/artifact/DEnHuh2WZWS1RA7fcpf4Cf.
 * Dark-first; a light twin is still to be designed.
 */
const darkColors = {
  groundTop: '#061114',
  groundMid: '#0A1817',
  groundBottom: '#0D1511',

  text: '#EDEBE3',
  textStrong: '#F6F3EA',
  textMuted: '#C3CEC8',
  textSubtle: '#B3BFB8',
  textFaint: '#9AA8A1',

  leafDeep: '#3E8A66',
  leaf: '#5FB08A',
  leafLight: '#8FD3AE',
  leafGlow: '#9BE3B8',

  gold: '#F0CF85',
  goldDeep: '#D9A94E',
  goldLight: '#F4D892',
  onGold: '#14201B',

  blossom: '#F7C8B8',
  fruit: '#F2B65A',
  qada: '#C7A86A',
  qadaText: '#EADBB6',

  glass: 'rgba(18,34,28,0.72)',
  glassStrong: 'rgba(46,74,63,0.9)',
  glassSoft: 'rgba(13,21,17,0.6)',
  borderGold: 'rgba(226,189,107,0.25)',
  borderMuted: 'rgba(169,181,174,0.25)',
  hairline: 'rgba(169,181,174,0.12)',
  star: '#E6F0EB',

  // «ما ينتظرك»: the drawer's solid ground, and the same colour faded out (over its branch).
  drawer: '#10201B',
  drawerClear: 'rgba(16,32,27,0)',
} as const;

// ---------------------------------------------------------------------------------------------
// Light mode «حديقة الفجر» (M5). The night palette above stays the source of truth: every colour is
// written once, in night values. In light mode each colour is converted by `toLight` (same hue
// family, flipped lightness, dark green ink for text, deep gold-brown for gold) when a style is
// created (`makeStyles`) or read (`colors`, `lc`). The root layout remounts on a scheme change.
// ---------------------------------------------------------------------------------------------
export type Scheme = 'night' | 'light';
let current: Scheme = 'night';
const listeners = new Set<(s: Scheme) => void>();

export const getScheme = () => current;
export function setScheme(next: Scheme) {
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l(next));
}
export const onSchemeChange = (l: (s: Scheme) => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const PAPER = [244, 241, 232] as const;

function parseColor(c: string): [number, number, number, number] | null {
  const t = c.trim().toLowerCase();
  if (t === 'transparent') return null;
  let m = /^#([0-9a-f]{3,8})$/.exec(t);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4)
      h = h
        .split('')
        .map((x) => x + x)
        .join('');
    if (h.length !== 6 && h.length !== 8) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
  }
  m = /^rgba?\(([^)]+)\)$/.exec(t);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    if (p.length >= 3 && p.every((x) => !Number.isNaN(x))) return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  return null;
}

function toHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const e = mx - mn;
    s = l > 0.5 ? e / (2 - mx - mn) : e / (mx + mn);
    h = mx === r ? (g - b) / e + (g < b ? 6 : 0) : mx === g ? (b - r) / e + 2 : (r - g) / e + 4;
    h /= 6;
  }
  return [h, s, l];
}

function fromHsl(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

const memo = new Map<string, string>();
/** Outputs of `toLight`: converting one again (a token read through `colors`, then styled) must not flip it back. */
const lightOut = new Set<string>();

/** The light twin of one night colour (alpha is kept). Pure. */
export function toLight(color: string): string {
  if (lightOut.has(color)) return color;
  const hit = memo.get(color);
  if (hit) return hit;
  const rgba = parseColor(color);
  let out = color;
  if (rgba) {
    const [r, g, b, a] = rgba;
    const [h, s, l] = toHsl(r, g, b);
    const deg = h * 360;
    let o: readonly number[];
    if (l < 0.16)
      o = PAPER; // night ground and dark glass → dawn paper
    else if (deg >= 28 && deg <= 58 && s > 0.35 && l > 0.45)
      o = fromHsl(36 / 360, 0.75, Math.max(0.2, 0.6 - l * 0.5)); // gold → deep gold-brown
    else if (s < 0.22 || l < 0.28)
      o = fromHsl(0.42, 0.12, Math.max(0.1, 0.98 - l * 1.05)); // white/grey → dark green ink
    else o = fromHsl(h, Math.min(1, s * 0.95), l > 0.6 ? Math.max(0.26, l - 0.46) : l * 0.8); // leaves, flowers: same hue, deeper
    const [R, G, B] = o.map((v) => Math.max(0, Math.min(255, Math.round(v))));
    out = a >= 1 ? `#${[R, G, B].map((v) => v.toString(16).padStart(2, '0')).join('')}` : `rgba(${R},${G},${B},${Math.round(a * 1000) / 1000})`;
  }
  memo.set(color, out);
  if (out !== color) lightOut.add(out);
  return out;
}

/** A night colour as the current scheme shows it. Use for literals outside `makeStyles`. */
export const lc = (color: string) => (current === 'light' ? toLight(color) : color);

/** A colour that keeps its value in both schemes (e.g. light text on the green «prayed» pill). */
export const fixed = (c: string) => {
  // A distinct string (alpha FE = 99.6 %) so only this use is exempt, not every use of the same colour.
  const f = /^#[0-9a-fA-F]{6}$/.test(c) ? `${c}FE` : c;
  lightOut.add(f);
  return f;
};

/**
 * The dawn twin of one night *light* (a glow, a mote, a lit vein, a lantern): pale lights vanish on the dawn paper,
 * so a pale warm light turns deep amber and a pale mint one deep teal; `k` scales its alpha (a little stronger by default,
 * softer for the wide glows). A dark glow
 * (a contact shadow) turns a soft brown. Other colours are kept. Pure; for the tree's lights only (not `toLight`,
 * which would turn a light into dark ink).
 */
export function toLamp(color: string, k = 1.15): string {
  const rgba = parseColor(color);
  if (!rgba) return color;
  const [r, g, b, a] = rgba;
  const [h, s, l] = toHsl(r, g, b);
  const deg = h * 360;
  let o: readonly number[] | null = null;
  let alpha = Math.min(1, a * k);
  if (l < 0.12) {
    o = [120, 92, 52];
    alpha = a * 0.4;
  } else if (l >= 0.6 && s >= 0.4 && deg >= 25 && deg <= 62) o = fromHsl(38 / 360, 0.85, 0.5);
  else if (l >= 0.6 && s >= 0.4 && deg >= 135 && deg <= 200) o = fromHsl(160 / 360, 0.65, 0.4);
  if (!o) return color;
  const [R, G, B] = o.map((v) => Math.max(0, Math.min(255, Math.round(v))));
  return `rgba(${R},${G},${B},${Math.round(alpha * 1000) / 1000})`;
}

/** The stars' colour: pale at night; on the dawn paper a pale star vanishes, so they are warm gold (owner: show them in light mode too). */
export const starColor = () => (current === 'light' ? '#B8862F' : darkColors.star);

/** A night light as the current scheme shows it (see `toLamp`). */
export const lamp = (color: string) => (current === 'light' ? toLamp(color) : color);

/** A tuple of night colours (gradients). */
export const lcs = <T extends readonly string[]>(a: T): T => a.map(lc) as unknown as T;

type Palette = typeof darkColors;
/** The named tokens, read through the current scheme (reads are cheap and memoized). */
export const colors: Palette = new Proxy(darkColors, {
  get: (t, k: string) => lc((t as Record<string, string>)[k]),
});

export const gradients = {
  get ground() {
    // Light: the dawn sky of «حديقة الفجر», warm cream at the top, soft green-white below.
    if (current === 'light') return ['#F6EAD2', '#F4F1E8', '#E7EFE6'] as const;
    return [colors.groundTop, colors.groundMid, colors.groundBottom] as const;
  },
  get gold() {
    return [colors.goldLight, colors.goldDeep] as const;
  },
};

const COLOR_KEY = /color$/i;

function mapStyle<T>(style: T): T {
  if (!style || typeof style !== 'object') return style;
  const out: Record<string, unknown> = {
    ...(style as Record<string, unknown>),
  };
  for (const k of Object.keys(out)) {
    const v = out[k];
    if (typeof v === 'string' && COLOR_KEY.test(k)) out[k] = toLight(v);
    else if (v && typeof v === 'object' && !Array.isArray(v) && k !== 'transform') out[k] = mapStyle(v);
  }
  return out as T;
}

/**
 * `const styles = makeStyles(() => StyleSheet.create({...}))`: the factory runs once per scheme; in
 * light mode every colour property is converted. Replaces module-level `StyleSheet.create`.
 */
export function makeStyles<T extends Record<string, unknown>>(factory: () => T): T {
  const cache: Partial<Record<Scheme, T>> = {};
  const get = () => {
    const s = current;
    if (!cache[s]) {
      const base = factory();
      cache[s] = s === 'light' ? (Object.fromEntries(Object.entries(base).map(([k, v]) => [k, mapStyle(v)])) as T) : base;
    }
    return cache[s] as T;
  };
  return new Proxy({} as T, {
    get: (_, k: string) => get()[k],
    ownKeys: () => Reflect.ownKeys(get()),
    getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
  });
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = { sm: 12, md: 18, lg: 22, pill: 999 } as const;

/** Minimum touch target (06 §1 rule 8). */
export const touch = 48;

export const fonts = {
  regular: 'IBMPlexSansArabic_400Regular',
  medium: 'IBMPlexSansArabic_500Medium',
  semibold: 'IBMPlexSansArabic_600SemiBold',
  bold: 'IBMPlexSansArabic_700Bold',
  /** The Quran text only (Amiri Quran, OFL). */
  quran: 'AmiriQuran_400Regular',
} as const;

/**
 * English text scale (D139): IBM Plex Sans Arabic's Latin letters sit ~20 % taller than its Arabic and English words
 * run ~⅓ longer, so English text is set smaller (AppText applies it; Arabic stays as designed). Widgets use `widget`.
 */
export const EN_SCALE = { size: 0.92, line: 0.9, widget: 0.85 } as const;

/** Type scale (06: Title 24 · Body 17 · Small 14, never below 14 for reading text). */
export const type = {
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 36 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 28 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 27 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 27 },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20 },
} as const;
