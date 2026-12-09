/** SVG path strings for the tree, drawn by Skia. Pure. */
export type Pt = [number, number];
export type Curve = [Pt, Pt, Pt];

export type Paint = string | { from: Pt; to: Pt; colors: string[] } | { center: Pt; radius: number; colors: string[] };

export type Shape = {
  d: string;
  fill?: Paint;
  stroke?: Paint;
  width?: number;
  glow?: { color: string; blur: number };
  opacity?: number;
};

const f = (n: number) => n.toFixed(1);

/** A point and direction on a quadratic curve. */
export function at([p0, p1, p2]: Curve, t: number) {
  const m = 1 - t;
  const x = m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0];
  const y = m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1];
  const dx = 2 * m * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const dy = 2 * m * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  return { x, y, ang: Math.atan2(dy, dx) };
}

/** The first `u` (0–1) of a curve. */
export function partCurve([p0, p1, p2]: Curve, u: number): Curve {
  const mid = (a: Pt, b: Pt): Pt => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const a = mid(p0, p1);
  return [p0, a, mid(a, mid(p1, p2))];
}

/** Points along a curve, for strands and veins. */
export function samples(c: Curve, steps = 28) {
  return Array.from({ length: steps + 1 }, (_, i) => at(c, i / steps));
}

export function line(points: { x: number; y: number }[]): string {
  return points.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`).join(' ');
}

/** A filled limb whose width goes from w0 to w1. */
export function taper(c: Curve, w0: number, w1: number, steps = 20): string {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = at(c, t);
    const w = (w0 + (w1 - w0) * t) / 2;
    const nx = -Math.sin(p.ang);
    const ny = Math.cos(p.ang);
    left.push([p.x + nx * w, p.y + ny * w]);
    right.push([p.x - nx * w, p.y - ny * w]);
  }
  return [...left, ...right.reverse()].map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join(' ') + ' Z';
}

/** Rotate a local point by `ang` and move it to (x, y). */
function place(x: number, y: number, ang: number) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return (px: number, py: number) => `${f(x + px * c - py * s)} ${f(y + px * s + py * c)}`;
}

export function leafPath(x: number, y: number, len: number, ang: number): string {
  const p = place(x, y, ang);
  return `M${p(0, 0)} Q${p(len * 0.5, -len * 0.36)} ${p(len, 0)} Q${p(len * 0.5, len * 0.36)} ${p(0, 0)} Z`;
}

export function veinPath(x: number, y: number, len: number, ang: number): string {
  const p = place(x, y, ang);
  return `M${p(len * 0.1, 0)} L${p(len * 0.85, 0)}`;
}

export function budPath(x: number, y: number, len: number, ang: number): string {
  const p = place(x, y, ang);
  return `M${p(0, 0)} C${p(len * 0.3, -len * 0.5)} ${p(len * 0.9, -len * 0.3)} ${p(len, 0)} C${p(len * 0.9, len * 0.3)} ${p(len * 0.3, len * 0.5)} ${p(0, 0)} Z`;
}

export function ellipsePath(cx: number, cy: number, rx: number, ry: number, rot = 0): string {
  const p = place(cx, cy, rot);
  const kx = rx * 0.5523;
  const ky = ry * 0.5523;
  return (
    `M${p(rx, 0)} C${p(rx, ky)} ${p(kx, ry)} ${p(0, ry)} C${p(-kx, ry)} ${p(-rx, ky)} ${p(-rx, 0)} ` +
    `C${p(-rx, -ky)} ${p(-kx, -ry)} ${p(0, -ry)} C${p(kx, -ry)} ${p(rx, -ky)} ${p(rx, 0)} Z`
  );
}

export const circlePath = (x: number, y: number, r: number) => ellipsePath(x, y, r, r);

/** Five petals around (x, y). */
export function petalsPath(x: number, y: number, s: number): string {
  return [0, 1, 2, 3, 4]
    .map((i) => {
      const a = i * 1.2566;
      return ellipsePath(x + Math.sin(a) * 5.5 * s, y - Math.cos(a) * 5.5 * s, 3.6 * s, 5.6 * s, a);
    })
    .join(' ');
}

/** An arc from the top, clockwise, covering `share` (0–1) of a circle. */
export function arcPath(x: number, y: number, r: number, share: number): string {
  const steps = Math.max(2, Math.round(40 * share));
  return line(
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = -Math.PI / 2 + (Math.PI * 2 * share * i) / steps;
      return { x: x + r * Math.cos(a), y: y + r * Math.sin(a) };
    }),
  );
}

/** A four-point sparkle. */
export function sparklePath(x: number, y: number, s: number): string {
  const f1 = (n: number) => n.toFixed(1);
  return `M${f1(x)} ${f1(y - s)} Q${f1(x)} ${f1(y)} ${f1(x + s)} ${f1(y)} Q${f1(x)} ${f1(y)} ${f1(x)} ${f1(y + s)} Q${f1(x)} ${f1(y)} ${f1(x - s)} ${f1(y)} Q${f1(x)} ${f1(y)} ${f1(x)} ${f1(y - s)} Z`;
}

/** Blend two #rrggbb colours (t = 0 → a, 1 → b) into an rgb() string. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a);
  const y = p(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
}
