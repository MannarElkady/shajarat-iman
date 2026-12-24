/**
 * One moment of the motion as a short list of marks. The design page draws them with canvas 2D and the app with Skia,
 * so both move the same way. Every deed has its own motion: no two are told apart by the caption alone. Pure.
 * Coordinates are the 390 × 790 picture before the zoom, except `art`, which is in tree space.
 */
import type { Prayer } from '@/features/prayer/types';

import type { Owner } from '../crown';
import type { Shape } from '../shapes';
import type { Prep } from './acts';
import { blossomOn, fruitOn, khatmaOn, lanternArt, leafArt, starArt, sunArt, wiltedArt } from './art';
import { REST, type GuestKind } from './guests';
import { along, BEAT, bump, clamp01, seg, slice, spring } from './motion';
import type { Pt } from './space';

export type Mark =
  /** A soft light. `c` is 'r,g,b'. */
  | { k: 'dot'; x: number; y: number; r: number; c: string; a: number; own?: Owner }
  | { k: 'line'; pts: Pt[]; w: number; c: string; a: number; glow: number; own?: Owner }
  /** Painted things: drawn about (x, y), turned by `turn` radians and scaled by `s`. */
  | { k: 'art'; shapes: Shape[]; x: number; y: number; s: number; turn: number; a: number; own?: Owner }
  /** A shaft of light between two points. */
  | { k: 'beam'; from: Pt; to: Pt; w0: number; w1: number; c: string; a: number }
  /** A tall soft band of light, centred on x. */
  | { k: 'band'; x: number; w: number; c: string; a: number }
  /** The sky goes dark. */
  | { k: 'dim'; a: number }
  /** Everything but the place that is growing steps back a little. */
  | { k: 'focus'; x: number; y: number; r: number; a: number }
  | { k: 'name'; prayer: Prayer; a: number }
  /** One loose leaf dips and swells under its guest. */
  | { k: 'leaf'; leaf: string; dip: number; swell: number }
  /** Water or a firefly on that leaf, `dx`, `dy` away from its seat. `hang`: the drop hangs or falls. */
  | { k: 'guest'; kind: GuestKind; leaf: string; u: number; r: number; dx: number; dy: number; s: number; a: number; lit: number; open?: number; face?: number; hang?: boolean }
  /** An extra lean of one branch, in degrees. */
  | { k: 'lean'; owner: Owner; deg: number };

const GOLD = '255,214,130';
const TEAL = '120,240,200';
const ROSE = '255,190,175';
const WHITE = '255,250,230';
const DAWN = '255,206,140';

/** A comet of light on a way: its bright head at `p`, its tail behind. */
function comet(pts: Pt[], p: number, c: string, a: number, own?: Owner): Mark[] {
  if (a <= 0.01 || pts.length < 2) return [];
  const [x, y] = along(pts, p);
  const out: Mark[] = [];
  for (const [back, w, k] of [[0.26, 1.4, 0.35], [0.14, 2.2, 0.6]] as const) {
    const tail = slice(pts, Math.max(0, p - back), p);
    if (tail.length > 1) out.push({ k: 'line', pts: tail, w, c, a: a * k, glow: 5, own });
  }
  out.push({ k: 'dot', x, y, r: 15, c, a: a * 0.75, own }, { k: 'dot', x, y, r: 4, c: WHITE, a, own });
  return out;
}

/** The light goes in along `way`, then along the wood to the spot, and fades there. */
function travel(q: Prep, p: number, a: number, b: number, c: string): Mark[] {
  const t = seg(p, a, b);
  const fade = bump(p, a, a + 0.03, b, b + 0.08);
  const out: Mark[] = [];
  // The wood it has passed keeps a faint light for a while.
  const mid = q.way.length > 1 ? 0.5 : 0;
  const onWood = clamp01((t - mid) / (1 - mid));
  if (onWood > 0) out.push({ k: 'line', pts: slice(q.wood, 0, onWood), w: 2, c, a: 0.55 * (1 - seg(p, b, b + 0.3)), glow: 5, own: q.owner });
  if (t < mid) out.push(...comet(q.way, t / mid, c, fade));
  else out.push(...comet(q.wood, onWood, c, fade, q.owner));
  return out;
}

/** A small ring of glints when something settles. */
function glints(x: number, y: number, p: number, c: string, own?: Owner, n = 6, R = 20): Mark[] {
  const t = clamp01(p);
  if (t <= 0 || t >= 1) return [];
  return Array.from({ length: n }, (_, i): Mark => {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const r = 6 + R * (1 - Math.pow(1 - t, 2));
    return { k: 'dot', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, r: 3.2, c, a: 0.9 * (1 - t), own };
  });
}

const art = (shapes: Shape[], q: Prep, s = 1, turn = 0, a = 1, dx = 0, dy = 0): Mark => ({ k: 'art', shapes, x: q.look.x + dx, y: q.look.y + dy, s, turn, a, own: q.owner });

/** Where its stalk leaves the wood, seen from the thing itself. */
const stemOf = (look: Prep['look']): Pt => (look.hang ? [look.hang[0] - look.x, look.hang[1] - look.y] : [0, -8]);

export function actFrame(q: Prep, p: number): Mark[] {
  const { look } = q;
  const [x, y] = q.spot;
  const grow = clamp01((p - BEAT.TRAVEL) / (BEAT.GROW - BEAT.TRAVEL));
  const settle = (p - BEAT.GROW) / (1 - BEAT.GROW);
  const own = q.owner;
  const out: Mark[] = [];
  if (q.kind !== 'dew' && q.kind !== 'firefly' && q.kind !== 'starLeaf') out.push({ k: 'focus', x, y, r: q.khatma ? 150 : 46, a: 0.42 * bump(p, 0.02, 0.2, 0.84, 1) });

  switch (q.kind) {
    case 'leaf': {
      if (q.prayer) out.push({ k: 'name', prayer: q.prayer, a: bump(p, 0, BEAT.INTRO, 0.3, 0.5) });
      out.push(...travel(q, p, BEAT.INTRO * 0.6, BEAT.TRAVEL, GOLD));
      if (grow > 0) {
        out.push({ k: 'dot', x, y, r: 34, c: '170,255,200', a: 0.5 * bump(p, 0.5, 0.62, 0.8, 1), own });
        // It unfurls: from a closed bud lying along the twig to an open leaf.
        out.push(art(leafArt(0, 0, look.size, look.ang, look), q, spring(grow), (1 - seg(grow, 0, 1)) * -0.9));
      }
      out.push(...glints(x, y, settle, '190,255,215', own));
      return out;
    }
    case 'golden': {
      // The wilted leaf is there from the start: it lifts and turns green, then gold runs along its vein.
      const life = seg(p, 0.1, 0.5);
      const vein = seg(p, 0.52, 0.85);
      const lift = Math.sin(Math.PI * life) * -5;
      if (q.prayer) out.push({ k: 'name', prayer: q.prayer, a: bump(p, 0, BEAT.INTRO, 0.3, 0.5) });
      out.push({ k: 'dot', x, y, r: 30, c: life < 1 ? '170,255,200' : GOLD, a: 0.45 * bump(p, 0.1, 0.4, 0.85, 1), own });
      const green = look.color ?? '#8FD3AE';
      out.push(art(life < 1 ? wiltedArt(0, 0, look.size, look.ang, life, green) : leafArt(0, 0, look.size, look.ang, { ...look, vein: vein > 0, veinTo: vein }), q, 1, 0, 1, 0, lift));
      if (vein > 0 && vein < 1) {
        const at = look.size * (0.1 + 0.75 * vein) * 1.25;
        out.push({ k: 'dot', x: x + Math.cos(look.ang) * at, y: y + Math.sin(look.ang) * at, r: 9, c: GOLD, a: 0.95, own });
      }
      out.push(...glints(x, y, settle, GOLD, own));
      return out;
    }
    case 'leaflet': {
      const t = clamp01((p - 0.2) / 0.5);
      out.push({ k: 'dot', x, y, r: 30, c: '190,255,215', a: 0.7 * bump(p, 0.1, 0.28, 0.6, 0.95), own });
      if (t > 0) out.push(art(leafArt(0, 0, look.size, look.ang, { color: look.color, form: look.form }), q, spring(t), Math.sin(t * 9) * 0.35 * (1 - t)));
      out.push(...glints(x, y, (p - 0.45) / 0.35, '190,255,215', own, 5, 16));
      return out;
    }
    case 'sunBlossom': {
      const slide = seg(p, 0, 0.45);
      const from: Pt = [370, 30];
      out.push({ k: 'beam', from, to: [from[0] + (x - from[0]) * slide, from[1] + (y - from[1]) * slide], w0: 8, w1: 54, c: DAWN, a: 0.5 * bump(p, 0, 0.2, 0.75, 1) });
      out.push({ k: 'dot', x, y, r: 44, c: DAWN, a: 0.6 * bump(p, 0.4, 0.55, 0.8, 1), own });
      const t = clamp01((p - 0.42) / 0.43);
      if (t > 0) out.push(art(sunArt(0, 0), q, spring(t), (1 - seg(t, 0, 1)) * -1.6));
      return out;
    }
    case 'starLeaf': {
      out.push({ k: 'dim', a: 0.35 * bump(p, 0, 0.15, 0.7, 1) });
      const t = seg(p, 0.08, 0.55);
      const from: Pt = [Math.max(20, x - 170), Math.max(10, y - 150)];
      const way: Pt[] = Array.from({ length: 21 }, (_, i): Pt => {
        const k = i / 20;
        return [from[0] + (x - from[0]) * k, from[1] + (y - from[1]) * k * k];
      });
      out.push(...comet(way, t, '207,232,255', bump(p, 0.05, 0.12, 0.55, 0.62)));
      const g = clamp01((p - 0.52) / 0.33);
      out.push({ k: 'dot', x, y, r: 36, c: '207,232,255', a: 0.65 * bump(p, 0.5, 0.58, 0.7, 1) });
      if (g > 0) out.push({ k: 'art', shapes: starArt(0, 0), x: look.x, y: look.y, s: spring(g), turn: (1 - seg(g, 0, 1)) * 2, a: 1 });
      return out;
    }
    case 'lantern': {
      // Lowered on its thread from the twig, two swings, then it is lit.
      const down = seg(p, 0.08, 0.45);
      const swing = p < 0.45 ? 0 : Math.sin(((p - 0.45) / 0.4) * Math.PI * 4) * 0.42 * (1 - seg(p, 0.45, 0.88));
      const lit = seg(p, 0.6, 0.85);
      const tie = look.y - 9;
      const drop = 34 * bump(p, 0.08, 0.45, 0.5, 0.8);
      const len = 9 + drop;
      const px = Math.sin(-swing) * len;
      const py = Math.cos(swing) * len;
      const a: Pt = [x, 519 + (tie - 376) * 1.25];
      if (down > 0 && drop > 0.5) out.push({ k: 'line', pts: [a, [a[0] + px * 1.25, a[1] + (py - 9) * 1.25]], w: 1, c: '201,162,94', a: 1, glow: 0, own });
      out.push({ k: 'dot', x: x + px * 1.25, y: a[1] + py * 1.25, r: 40, c: '255,231,168', a: 0.6 * bump(p, 0.6, 0.8, 0.88, 1), own });
      if (p > 0.08) out.push({ k: 'art', shapes: lanternArt(0, 0, lit), x: look.x + px, y: tie + py, s: seg(p, 0.08, 0.2), turn: swing * 0.6, a: 1, own });
      return out;
    }
    case 'blossom': {
      const root = q.roots[0];
      out.push({ k: 'dot', x: q.way[0]?.[0] ?? x, y: q.way[0]?.[1] ?? y, r: 26, c: TEAL, a: 0.8 * bump(p, 0, 0.08, 0.14, 0.26) });
      if (root) {
        const t = seg(p, 0.06, 0.3);
        if (t > 0) out.push({ k: 'line', pts: slice(root, 0, t), w: 2.6, c: '190,140,120', a: 1, glow: 0 }, { k: 'line', pts: slice(root, 0, t), w: 1.4, c: TEAL, a: 0.9 * (1 - seg(p, 0.7, 1)), glow: 5 });
        const tip = along(root, t);
        if (t > 0) out.push({ k: 'dot', x: tip[0], y: tip[1], r: 4 + 6 * bump(p, 0.1, 0.3, 0.5, 0.9), c: ROSE, a: 0.9 });
      }
      out.push(...travel(q, p, 0.16, 0.55, p < 0.35 ? TEAL : ROSE));
      // The stalk leaves the wood, a bud swells at its end, then the petals open.
      const t = clamp01((p - 0.5) / 0.38);
      out.push({ k: 'dot', x, y, r: 40, c: ROSE, a: 0.5 * bump(p, 0.52, 0.68, 0.85, 1), own });
      if (t > 0) out.push(art(blossomOn(0, 0, look.size, stemOf(look), seg(t, 0, 0.5), t >= 1 ? 1 : clamp01(spring(clamp01((t - 0.45) / 0.55)))), q));
      out.push(...glints(x, y, settle, ROSE, own, 5));
      return out;
    }
    case 'readDay': {
      q.many.forEach((d, i) => {
        const t = seg(p, 0.04 + i * 0.05, 0.42 + i * 0.05);
        const a = bump(p, 0.04 + i * 0.05, 0.08 + i * 0.05, 0.4 + i * 0.05, 0.5 + i * 0.05);
        out.push({ k: 'dot', x: d.from[0] + (d.to[0] - d.from[0]) * t, y: d.from[1] + (d.to[1] - d.from[1]) * t * t, r: 11, c: TEAL, a: 0.9 * a });
        out.push({ k: 'dot', x: d.from[0] + (d.to[0] - d.from[0]) * t, y: d.from[1] + (d.to[1] - d.from[1]) * t * t, r: 3, c: WHITE, a });
      });
      const t = seg(p, 0.42, 0.85);
      for (const h of q.roots)
        if (t > 0) out.push({ k: 'line', pts: slice(h, 0, t), w: 1, c: '196,176,140', a: 0.8, glow: 0 }, { k: 'line', pts: slice(h, 0, t), w: 2, c: TEAL, a: 1 - seg(p, 0.8, 1), glow: 7 });
      out.push({ k: 'dot', x, y, r: 34, c: TEAL, a: 0.45 * bump(p, 0.35, 0.55, 0.8, 1) });
      return out;
    }
    case 'juz': {
      // Light leaves the Quran card for one piece of the root, which fills with gold from end to end. Then every piece
      // already read glows with it once.
      const [piece, ...others] = q.roots;
      const [cx, cy] = q.way[0];
      out.push({ k: 'dot', x: cx, y: cy, r: 28, c: GOLD, a: 0.8 * bump(p, 0, 0.08, 0.14, 0.26) });
      out.push(...comet(q.way, seg(p, 0.05, 0.36), GOLD, bump(p, 0.05, 0.1, 0.34, 0.42)));
      const t = seg(p, 0.34, 0.62);
      if (t > 0) {
        const rest = seg(p, 0.85, 1);
        out.push({ k: 'line', pts: slice(piece, 0, t), w: 3.6 - 1.2 * rest, c: GOLD, a: 1, glow: 11 - 5 * rest });
        const [hx, hy] = along(piece, t);
        out.push({ k: 'dot', x: hx, y: hy, r: 17, c: GOLD, a: bump(p, 0.34, 0.4, 0.6, 0.7) }, { k: 'dot', x: hx, y: hy, r: 4.5, c: WHITE, a: bump(p, 0.34, 0.4, 0.6, 0.7) });
      }
      const echo = bump(p, 0.62, 0.74, 0.76, 0.95);
      if (echo > 0.01) for (const o of others) out.push({ k: 'line', pts: o, w: 2.6, c: GOLD, a: 0.6 * echo, glow: 8 });
      out.push({ k: 'dot', x, y, r: 44, c: GOLD, a: 0.5 * bump(p, 0.4, 0.62, 0.7, 1) });
      out.push(...glints(x, y, (p - 0.62) / 0.26, GOLD, undefined, 7, 24));
      return out;
    }
    case 'fruit': {
      let a = 0.5;
      if (q.khatma) {
        // 1.2 s: the thirty pieces light one after another.
        q.roots.forEach((piece, i) => {
          const t = seg(p, 0.02 + (i / 30) * 0.38, 0.06 + (i / 30) * 0.38);
          if (t > 0 && piece.length > 1) out.push({ k: 'line', pts: slice(piece, 0, t), w: 3, c: GOLD, a: 1 - 0.7 * seg(p, 0.75, 1), glow: 8 });
        });
        out.push(...travel(q, p, 0.4, 0.62, GOLD));
        a = 0.58;
      } else a = 0.2;
      const t = clamp01((p - a) / (0.88 - a));
      if (!q.khatma && own) out.push({ k: 'lean', owner: own, deg: (x >= 195 ? 1 : -1) * 3.2 * Math.sin(Math.PI * clamp01((p - a) / (1 - a))) });
      out.push({ k: 'dot', x, y, r: q.khatma ? 48 : 34, c: GOLD, a: 0.5 * bump(p, a, a + 0.15, 0.85, 1), own });
      // The stem grows down from the twig, a small green fruit swells at its end, then it ripens.
      if (t > 0) out.push(art((q.khatma ? khatmaOn : fruitOn)(0, 0, look.size, stemOf(look), seg(t, 0, 0.8), seg(t, 0.6, 1)), q));
      out.push(...glints(x, y, settle, GOLD, own, q.khatma ? 10 : 6, q.khatma ? 28 : 20));
      return out;
    }
    case 'dew': {
      // Dawn crosses the crown from the right to the left (1.2 s). Behind it water gathers on the leaves: each bead
      // swells, its leaf dips. Then six of them roll to the tip, hang, and fall; the leaf springs back. One stays.
      const pass = seg(p, 0, 0.42);
      out.push({ k: 'band', x: 430 - 480 * pass, w: 190, c: DAWN, a: 0.42 * bump(p, 0, 0.06, 0.36, 0.44) });
      const last = q.visits.length - 1;
      q.visits.forEach((d, i) => {
        const t0 = 0.12 + i * 0.05;
        if (p < t0) return;
        const g = seg(p, t0, t0 + 0.2);
        const sway = Math.sin((p - t0) * 60) * 3 * g * Math.max(0, 1 - (p - t0) / 0.4);
        const glint = bump(p, t0 + 0.16, t0 + 0.21, t0 + 0.23, t0 + 0.32);
        if (i === last) {
          out.push({ k: 'leaf', leaf: d.leaf, dip: REST.dew.dip * g + (p >= 1 ? 0 : sway), swell: 1 + (REST.dew.swell - 1) * g });
          out.push({ k: 'guest', kind: 'dew', leaf: d.leaf, u: d.u, r: d.r, dx: 0, dy: 0, s: g, a: 1, lit: glint });
          return;
        }
        const r0 = 0.6 + i * 0.028;
        const roll = Math.pow(clamp01((p - r0) / 0.12), 2);
        const fall = clamp01((p - r0 - 0.15) / 0.11);
        const back = clamp01((p - r0 - 0.15) / 0.13);
        // Heavier the nearer it is to the tip; let go, the leaf swings up and comes to rest.
        const dip = fall > 0 ? 15 * Math.cos(back * 9) * Math.pow(1 - back, 2) : REST.dew.dip * g + sway + (15 - REST.dew.dip) * roll;
        const wet = 1 + (REST.dew.swell - 1) * g * (1 - seg(p, r0 + 0.15, r0 + 0.27));
        out.push({ k: 'leaf', leaf: d.leaf, dip, swell: wet });
        if (fall < 1) out.push({ k: 'guest', kind: 'dew', leaf: d.leaf, u: d.u + (1 - d.u) * roll, r: d.r, dx: 0, dy: 95 * fall * fall, s: g, a: 1 - Math.pow(fall, 3), lit: glint, hang: roll > 0.93 });
      });
      return out;
    }
    case 'firefly': {
      // Fireflies leave the grass, wander up, each lands on a leaf and folds its wings. Six fly on; one stays.
      const last = q.visits.length - 1;
      q.visits.forEach((d, i) => {
        const t0 = 0.01 + i * 0.04;
        if (p < t0) return;
        const t = seg(p, t0, t0 + 0.5);
        const away = i === last ? 0 : seg(p, 0.76 + i * 0.012, 1);
        const landed = clamp01((p - t0 - 0.5) / 0.12);
        const side = d.bend >= 0 ? 1 : -1;
        const path = (k: number): Pt => [(d.from[0] - d.at[0]) * (1 - k) + d.bend * Math.sin(Math.PI * k) + Math.sin(k * 11 + i) * 9 * (1 - k), (d.from[1] - d.at[1]) * (1 - k) + Math.sin(k * 15 + i * 2) * 5 * (1 - k)];
        const [dx, dy] = away > 0 ? [side * (60 * away + Math.sin(away * 7) * 6), -80 * away * (0.4 + 0.6 * away)] : t < 1 ? path(t) : [0, 0];
        const face = away > 0 ? side : t < 1 ? (path(Math.min(1, t + 0.02))[0] >= path(t)[0] ? 1 : -1) : path(1)[0] >= path(0.96)[0] ? 1 : -1;
        const flying = away > 0 ? Math.min(1, away * 8) : 1 - landed;
        const press = landed > 0 ? 1 - Math.pow(1 - landed, 2) * Math.cos(landed * 9) : 0;
        const hold = press * (1 - Math.min(1, away * 5));
        out.push({ k: 'leaf', leaf: d.leaf, dip: REST.firefly.dip * hold, swell: 1 + (REST.firefly.swell - 1) * seg(p, t0 + 0.4, t0 + 0.56) * (1 - away) });
        out.push({
          k: 'guest', kind: 'firefly', leaf: d.leaf, u: d.u, r: 0, dx, dy, s: 1, a: seg(p, t0, t0 + 0.06) * (1 - seg(away, 0.55, 1)),
          open: flying * (0.6 + 0.4 * Math.sin(p * 170 + i)), lit: 1, face: i === last && t >= 1 ? 1 : face,
        });
      });
      return out;
    }
  }
}
