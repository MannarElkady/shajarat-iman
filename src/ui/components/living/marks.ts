/**
 * One moment of a deed's motion, recorded as a Skia picture. A port of `Picture.marks` on the design page
 * (tools/tree-mock/render.js): the same marks (`frames.ts`), painted the same way.
 */
import { BlendMode, BlurStyle, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, type SkCanvas, type SkPaint, type SkPicture } from 'react-native-skia';

import { dewArt, dropArt, fireflyArt } from '@/features/rewards/living/art';
import type { Prep, Queued } from '@/features/rewards/living/acts';
import { actFrame, type Mark } from '@/features/rewards/living/frames';
import { onLeaf, REST, type LeafPose } from '@/features/rewards/living/guests';
import { ACT, clamp01, flutter, treeShear, WIND, windAngle } from '@/features/rewards/living/motion';
import { NAMES } from '@/features/rewards/living/space';
import type { LivingModel } from '@/features/rewards/living/tree';
import type { Prayer } from '@/features/prayer/types';
import type { Owner } from '@/features/rewards/crown';
import { drawShapes } from '@/features/rewards/paint';
import { randomFor } from '@/features/rewards/rng';
import type { Shape } from '@/features/rewards/shapes';
import { forDawn } from '@/features/rewards/living/dawn';
import { toLamp } from '@/ui/theme';

import { toPicture, W } from './bake';

export type Lean = { owner: Owner; deg: number };

const tints = new Map<string, string>();
/** Pale lights turn amber or teal on the dawn paper. `c` is 'r,g,b'. */
function tint(c: string, dawn: boolean) {
  if (!dawn) return c;
  let out = tints.get(c);
  if (!out) tints.set(c, (out = /(\d+),(\d+),(\d+)/.exec(toLamp(`rgb(${c})`))?.[0] ?? c));
  return out;
}

const rgba = (c: string, a: number) => Skia.Color(`rgba(${c},${Math.max(0, Math.min(1, a))})`);

function fill(): SkPaint {
  const p = Skia.Paint();
  p.setAntiAlias(true);
  return p;
}

/** A soft light: bright heart, faint skirt. */
function dot(canvas: SkCanvas, x: number, y: number, r: number, c: string, a: number, dawn: boolean) {
  if (a <= 0.004 || r <= 0) return;
  const k = tint(c, dawn);
  const p = fill();
  p.setShader(Skia.Shader.MakeRadialGradient({ x, y }, r, [rgba(k, a), rgba(k, a * 0.32), rgba(k, 0)], [0, 0.45, 1], TileMode.Clamp));
  if (!dawn) p.setBlendMode(BlendMode.Plus);
  canvas.drawCircle(x, y, r, p);
}

function zoomBy(canvas: SkCanvas, z: number) {
  canvas.translate(195, 519);
  canvas.scale(z, z);
  canvas.translate(-195, -519);
}
function toTree(canvas: SkCanvas) {
  canvas.translate(195, 519);
  canvas.scale(1.25, 1.25);
  canvas.translate(-195, -376);
}

/** How far past the design's sides a picture reaches: a screen wider than 390 shows no edge. */
const SIDE = 600;

/** Darkens with `p`, the whole width, fading out before the canvas ends at the top and the bottom. */
function veil(canvas: SkCanvas, p: SkPaint) {
  canvas.saveLayer();
  const box = Skia.XYWHRect(-SIDE, -60, W + 2 * SIDE, 850);
  canvas.drawRect(box, p);
  const mask = fill();
  mask.setShader(Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: 790 }, [rgba('0,0,0', 0), rgba('0,0,0', 1), rgba('0,0,0', 1), rgba('0,0,0', 0)], [0, 0.05, 0.62, 1], TileMode.Clamp));
  mask.setBlendMode(BlendMode.DstIn);
  canvas.drawRect(box, mask);
  canvas.restore();
}

/** What a frame needs to know about the tree it is drawn over. */
export function frameOf(model: LivingModel, z: number, dawn: boolean) {
  const owners = new Map(model.owners.map((o) => [o.id, o]));
  const leaves = new Map(model.flutter.map((l) => [l.key, { ...l, seed: randomFor(`flutter:${l.key}`)() }]));
  return { z, dawn, owners, leaves, resting: new Map(model.guests.map((q) => [q.leaf, REST[q.kind]])) };
}
export type Frame = ReturnType<typeof frameOf>;

/** Turns the canvas with branch `id`, as that branch stands at `t` seconds. */
function withBranch(canvas: SkCanvas, f: Frame, id: Owner | undefined, t: number, lean: Lean | null) {
  const o = id ? f.owners.get(id) : undefined;
  if (!id || !o) return;
  const [px, py] = toPicture(f.z, ...o.pivot);
  const amount = id.startsWith('s') ? WIND.STORY : o.awake ? WIND.AWAKE : WIND.ASLEEP;
  canvas.rotate(windAngle(t, o.tip[0], amount) + (lean && lean.owner === id ? lean.deg : 0), px, py);
}

/** The whole tree's lean about the ground. */
function shear(canvas: SkCanvas, t: number) {
  canvas.translate(0, 519);
  canvas.skew(Math.tan((treeShear(t) * Math.PI) / 180), 0);
  canvas.translate(0, -519);
}

const polyline = (pts: [number, number][]) => Skia.Path.MakeFromSVGString(pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' '));

/** Draws `art` (tree space) at its own strength. */
function faded(canvas: SkCanvas, art: Shape[], a: number) {
  if (a >= 0.999) return drawShapes(canvas, art);
  const layer = Skia.Paint();
  layer.setAlphaf(Math.max(0, a));
  canvas.saveLayer(layer);
  drawShapes(canvas, art);
  canvas.restore();
}

function guest(canvas: SkCanvas, f: Frame, m: Extract<Mark, { k: 'guest' }>, t: number, lean: Lean | null, pose: LeafPose | undefined) {
  const l = f.leaves.get(m.leaf);
  if (!l || m.a <= 0.01 || m.s <= 0.01) return;
  shear(canvas, t);
  withBranch(canvas, f, l.owner, t, lean);
  zoomBy(canvas, f.z);
  toTree(canvas);
  const [x, y] = onLeaf(l, m.u, pose ?? REST[m.kind], (flutter(t, l.seed) * Math.PI) / 180);
  let art = m.kind === 'firefly' ? fireflyArt(0, 0, m.open ?? 0, m.lit, m.face ?? 1) : m.hang ? dropArt(0, -m.r * 0.4, m.r * 0.85) : dewArt(0, 0, m.r, m.lit);
  if (f.dawn && m.kind === 'firefly') art = forDawn(art);
  canvas.translate(x + m.dx, y + m.dy);
  canvas.scale(m.s, m.s);
  faded(canvas, art, m.a);
}

function draw(canvas: SkCanvas, f: Frame, m: Mark, t: number, lean: Lean | null, poses: Map<string, LeafPose>) {
  if (m.k === 'name' || m.k === 'lean' || m.k === 'leaf') return;
  if (m.k === 'guest') return guest(canvas, f, m, t, lean, poses.get(m.leaf));
  const { dawn } = f;
  if (m.k === 'focus') {
    const [x, y] = [195 + (m.x - 195) * f.z, 519 + (m.y - 519) * f.z];
    const c = dawn ? '92,84,60' : '3,10,12';
    const R = m.r + 110;
    const p = fill();
    p.setShader(Skia.Shader.MakeRadialGradient({ x, y }, R, [rgba(c, 0), rgba(c, 0), rgba(c, dawn ? m.a * 0.6 : m.a)], [0, (m.r * 0.6) / R, 1], TileMode.Clamp));
    veil(canvas, p);
    return;
  }
  if (m.k === 'dim') {
    const p = fill();
    p.setShader(Skia.Shader.MakeLinearGradient({ x: 0, y: 380 }, { x: 0, y: 560 }, [rgba('2,8,14', m.a), rgba('2,8,14', 0)], null, TileMode.Clamp));
    veil(canvas, p);
    return;
  }
  if ('own' in m && m.own) {
    shear(canvas, t);
    withBranch(canvas, f, m.own, t, lean);
  }
  zoomBy(canvas, f.z);
  if (m.k === 'dot') dot(canvas, m.x, m.y, m.r, m.c, m.a, dawn);
  else if (m.k === 'line') {
    if (m.pts.length < 2) return;
    const path = polyline(m.pts);
    const c = m.glow ? tint(m.c, dawn) : m.c;
    const stroke = (width: number, a: number) => {
      const p = fill();
      p.setStyle(PaintStyle.Stroke);
      p.setStrokeWidth(width);
      p.setStrokeCap(StrokeCap.Round);
      p.setStrokeJoin(StrokeJoin.Round);
      p.setColor(rgba(c, a));
      if (m.glow && !dawn) p.setBlendMode(BlendMode.Plus);
      canvas.drawPath(path, p);
    };
    if (m.glow) {
      stroke(m.w + m.glow * 1.6, m.a * 0.22);
      stroke(m.w + m.glow * 0.7, m.a * 0.3);
    }
    stroke(m.w, m.a);
  } else if (m.k === 'art') {
    toTree(canvas);
    canvas.translate(m.x, m.y);
    canvas.rotate((m.turn * 180) / Math.PI, 0, 0);
    canvas.scale(m.s, m.s);
    faded(canvas, dawn ? forDawn(m.shapes) : m.shapes, m.a);
  } else if (m.k === 'beam') {
    const dx = m.to[0] - m.from[0];
    const dy = m.to[1] - m.from[1];
    const d = Math.hypot(dx, dy) || 1;
    const c = tint(m.c, dawn);
    const n = (w: number) => [(-dy / d) * w, (dx / d) * w];
    const [a, b] = [n(m.w0 / 2), n(m.w1 / 2)];
    const path = polyline([
      [m.from[0] + a[0], m.from[1] + a[1]],
      [m.to[0] + b[0], m.to[1] + b[1]],
      [m.to[0] - b[0], m.to[1] - b[1]],
      [m.from[0] - a[0], m.from[1] - a[1]],
    ]);
    const p = fill();
    p.setShader(Skia.Shader.MakeLinearGradient({ x: m.from[0], y: m.from[1] }, { x: m.to[0], y: m.to[1] }, [rgba(c, 0), rgba(c, m.a), rgba(c, 0)], [0, 0.7, 1], TileMode.Clamp));
    p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 5, true));
    canvas.drawPath(path, p);
  } else if (m.k === 'band') {
    const c = tint(m.c, dawn);
    const box = Skia.XYWHRect(-SIDE, -100, W + 2 * SIDE, 700);
    const layer = Skia.Paint();
    if (!dawn) layer.setBlendMode(BlendMode.Plus);
    canvas.saveLayer(layer);
    const across = fill();
    across.setShader(Skia.Shader.MakeLinearGradient({ x: m.x - m.w / 2, y: 0 }, { x: m.x + m.w / 2, y: 40 }, [rgba(c, 0), rgba(c, m.a), rgba(c, 0)], null, TileMode.Clamp));
    canvas.drawRect(box, across);
    // It fades out above the ground.
    const down = fill();
    down.setShader(
      Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: 510 }, [rgba('0,0,0', 0), rgba('0,0,0', 1), rgba('0,0,0', 1), rgba('0,0,0', 0)], [0, 0.3, 0.75, 1], TileMode.Clamp),
    );
    down.setBlendMode(BlendMode.DstIn);
    canvas.drawRect(box, down);
    canvas.restore();
  }
}

/** A gold light around a prayer's name (the name itself, over this picture, hides its middle). */
function halo(canvas: SkCanvas, prayer: Prayer, a: number, dawn: boolean) {
  const [x, y] = NAMES[prayer];
  const pill = Skia.RRectXY(Skia.XYWHRect(x - 51, y - 24, 102, 48), 24, 24);
  for (const [width, strength, blur] of [[8, 0.75, 8], [2, 1, 0]] as const) {
    const p = fill();
    p.setStyle(PaintStyle.Stroke);
    p.setStrokeWidth(width);
    p.setColor(rgba(tint('240,207,133', dawn), a * strength));
    if (blur) p.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, blur, true));
    canvas.drawRRect(pill, p);
  }
}

export type Moment = { marks: Mark[]; lean: Lean | null; poses: Map<string, LeafPose>; names: Partial<Record<Prayer, number>> };

/** The frame `ms` into a play: every mark of every deed running then. */
export function momentAt(preps: [Queued, Prep][], frame: Frame, ms: number): Moment {
  const moment: Moment = { marks: [], lean: null, poses: new Map(), names: {} };
  for (const [q, prep] of preps) {
    const p = (ms - q.startMs) / ACT.MS;
    // The wilted leaf waits for its turn; everything else is not there yet.
    if (p < 0 && q.kind !== 'golden') continue;
    for (const m of actFrame(prep, clamp01(p))) {
      if (m.k === 'lean') moment.lean = m;
      else if (m.k === 'name') moment.names[m.prayer] = Math.max(moment.names[m.prayer] ?? 0, m.a);
      else if (m.k === 'leaf') {
        const rest = frame.resting.get(m.leaf);
        if (!rest || m.swell > rest.swell) moment.poses.set(m.leaf, m);
      } else moment.marks.push(m);
    }
  }
  return moment;
}

/** The marks of one frame, `t` seconds on the wind's clock. */
export function recordMarks(f: Frame, { marks, lean, poses, names }: Moment, t: number): SkPicture {
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(Skia.XYWHRect(-SIDE, -60, W + 2 * SIDE, 900));
  for (const [p, a] of Object.entries(names)) halo(canvas, p as Prayer, a, f.dawn);
  for (const m of marks) {
    canvas.save();
    draw(canvas, f, m, t, lean, poses);
    canvas.restore();
  }
  return recorder.finishRecordingAsPicture();
}
