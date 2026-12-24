/** The parts of src/ui/theme.ts the drawing needs, copied without React Native. */
export type Scheme = 'night' | 'light';
let current: Scheme = 'night';
export const getScheme = () => current;
export const setScheme = (s: Scheme) => void (current = s);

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

