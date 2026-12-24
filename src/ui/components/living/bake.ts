/** The living tree's still pictures and sprite sheets, painted once per tree and then only moved. */
import { BlendMode, Skia, type SkCanvas, type SkImage, type SkRect } from 'react-native-skia';

import { displayScale } from '@/features/rewards/camera';
import { drawShapes } from '@/features/rewards/paint';
import { leafArt } from '@/features/rewards/living/art';
import type { Flutter, LivingModel } from '@/features/rewards/living/tree';
import type { Shape } from '@/features/rewards/shapes';

export const W = 390;
export const H = 790;
/** Pictures are painted at this multiple of the 390 × 790 design. */
export const RES = 2;

/** A picture and where it goes, in design units. */
export type Layer = { image: SkImage; x: number; y: number; width: number; height: number };

/** Tree space → the zoomed picture. */
export const toPicture = (z: number, x: number, y: number): [number, number] => [195 + (x - 195) * 1.25 * z, 519 + (y - 376) * 1.25 * z];

function surface(width: number, height: number) {
  const s = Skia.Surface.MakeOffscreen(Math.max(1, Math.ceil(width)), Math.max(1, Math.ceil(height)));
  if (!s) throw new Error('no surface');
  return s;
}

/** The box around the shapes, in their own units, with room for strokes and glows. */
function boundsOf(shapes: Shape[]) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of shapes) {
    const r = Skia.Path.MakeFromSVGString(s.d).getBounds();
    const pad = (s.width ?? 0) / 2 + (s.glow ? s.glow.blur * 3 : 1);
    x0 = Math.min(x0, r.x - pad);
    y0 = Math.min(y0, r.y - pad);
    x1 = Math.max(x1, r.x + r.width + pad);
    y1 = Math.max(y1, r.y + r.height + pad);
  }
  return { x0, y0, x1, y1 };
}

/** One still layer, cropped to what it holds. `tree`: the shapes are in tree space, else in the design's. */
export function bakeLayer(shapes: Shape[], z: number, tree = true, margin = 40): Layer | null {
  if (!shapes.length) return null;
  const b = boundsOf(shapes);
  const at = (x: number, y: number): [number, number] => (tree ? toPicture(z, x, y) : [195 + (x - 195) * z, 519 + (y - 519) * z]);
  const [ax, ay] = at(b.x0, b.y0);
  const [bx, by] = at(b.x1, b.y1);
  const x = Math.max(-margin, Math.floor(ax));
  const y = Math.max(-40, Math.floor(ay));
  const width = Math.min(W + margin, Math.ceil(bx)) - x;
  const height = Math.min(H + 40, Math.ceil(by)) - y;
  if (!(width > 0 && height > 0)) return null;
  const s = surface(width * RES, height * RES);
  const c = s.getCanvas();
  c.scale(RES, RES);
  c.translate(-x, -y);
  c.translate(195, 519);
  c.scale(tree ? 1.25 * z : z, tree ? 1.25 * z : z);
  c.translate(-195, tree ? -376 : -519);
  drawShapes(c, shapes);
  s.flush();
  return { image: s.makeImageSnapshot(), x, y, width, height };
}

/** A drawing around its own origin (tree units), e.g. a dew drop: placed by moving it. */
export function bakeArt(shapes: Shape[], z: number): Layer {
  const b = boundsOf(shapes);
  const k = 1.25 * z;
  const s = surface((b.x1 - b.x0) * k * RES, (b.y1 - b.y0) * k * RES);
  const c = s.getCanvas();
  c.scale(k * RES, k * RES);
  c.translate(-b.x0, -b.y0);
  drawShapes(c, shapes);
  s.flush();
  return { image: s.makeImageSnapshot(), x: b.x0 * k, y: b.y0 * k, width: (b.x1 - b.x0) * k, height: (b.y1 - b.y0) * k };
}

/** Sprites side by side in one picture, for an Atlas. `anchor`: the sprite's own origin, in its pixels. */
export type Sheet = { image: SkImage; rects: SkRect[]; anchors: [number, number][] };

type Cell = { width: number; height: number; anchor: [number, number]; draw: (c: SkCanvas) => void };

function sheetOf(cells: Cell[]): Sheet {
  const PER_ROW = 8;
  const cw = Math.ceil(Math.max(...cells.map((q) => q.width))) + 2;
  const ch = Math.ceil(Math.max(...cells.map((q) => q.height))) + 2;
  const s = surface(cw * PER_ROW, ch * Math.ceil(cells.length / PER_ROW));
  const c = s.getCanvas();
  const rects = cells.map((q, i) => {
    const [x, y] = [(i % PER_ROW) * cw + 1, Math.floor(i / PER_ROW) * ch + 1];
    c.save();
    c.translate(x, y);
    q.draw(c);
    c.restore();
    return Skia.XYWHRect(x, y, q.width, q.height);
  });
  s.flush();
  return { image: s.makeImageSnapshot(), rects, anchors: cells.map((q) => q.anchor) };
}

/** The leaf sprites are drawn for a leaf this long (tree units). */
export const LEAF_REF = 16;

/** One sprite for every look the loose leaves have; `of[i]` is leaf `i`'s. */
export function leafSheet(leaves: Flutter[], z: number): { sheet: Sheet; of: number[]; px: number } {
  /** Sprite pixels for one tree unit. */
  const px = 1.25 * z * RES;
  const keys: string[] = [];
  const cells: Cell[] = [];
  const of = leaves.map((l) => {
    // The lit half is on the side that faces up, which depends on where the leaf points.
    const flip = Math.cos(l.ang) < 0;
    const key = `${l.color}|${l.form}|${flip}|${l.line?.color ?? ''}`;
    let i = keys.indexOf(key);
    if (i < 0) {
      i = keys.push(key) - 1;
      const [body, half] = leafArt(0, 0, LEAF_REF, 0, l);
      const mid: Shape[] = l.line ? [{ d: `M${LEAF_REF * 0.1} 0 L${LEAF_REF * 0.85} 0`, stroke: l.line.color, width: l.line.width }] : [];
      cells.push({
        width: (LEAF_REF + 2) * px,
        height: (LEAF_REF + 2) * px,
        anchor: [px, (LEAF_REF / 2 + 1) * px],
        draw: (c) => {
          c.scale(px, px);
          c.translate(1, LEAF_REF / 2 + 1);
          drawShapes(c, [body]);
          c.save();
          if (flip) c.scale(1, -1);
          drawShapes(c, [half]);
          c.restore();
          drawShapes(c, mid);
        },
      });
    }
    return i;
  });
  return { sheet: sheetOf(cells), of, px };
}

/** The soft lights that are always there, and the falling petal. */
export const LIGHT = { SIZE: 64, gold: 0, teal: 1, core: 2, mint: 3, warm: 4, petal: 5 } as const;

export function lightSheet(): Sheet {
  const half = LIGHT.SIZE / 2;
  const dot = (rgb: string): Cell => ({
    width: LIGHT.SIZE,
    height: LIGHT.SIZE,
    anchor: [half, half],
    draw: (c) => {
      const p = Skia.Paint();
      p.setShader(Skia.Shader.MakeRadialGradient({ x: half, y: half }, half, [Skia.Color(`rgba(${rgb},1)`), Skia.Color(`rgba(${rgb},0)`)], null, 0));
      p.setBlendMode(BlendMode.SrcOver);
      c.drawCircle(half, half, half, p);
    },
  });
  return sheetOf([
    dot('255,214,130'),
    dot('120,240,200'),
    dot('255,250,230'),
    dot('190,255,220'),
    dot('255,231,168'),
    {
      width: LIGHT.SIZE,
      height: LIGHT.SIZE,
      anchor: [half, half],
      draw: (c) => {
        const p = Skia.Paint();
        p.setAntiAlias(true);
        p.setColor(Skia.Color('rgb(247,200,184)'));
        c.drawOval(Skia.XYWHRect(0, half - half * 0.52, LIGHT.SIZE, LIGHT.SIZE * 0.52), p);
      },
    },
  ]);
}

export type Scene = ReturnType<typeof bakeScene>;

/** Gives a tree's pictures back to the phone once nothing shows them. */
export function disposeScene(s: Scene) {
  const layers = [s.ground, s.roots, s.trunkBack, s.trunk, s.inner, s.air, ...s.owners.flatMap((o) => [o.back, o.body, o.top, o.crest])];
  for (const l of layers) l?.image.dispose();
}

/** Every still picture of one tree. */
export function bakeScene(model: LivingModel) {
  const z = displayScale(model.scale);
  return {
    z,
    // The soil and its glow stay their own size: the camera zooms the tree, not the ground.
    // It reaches further to the sides than the rest: a tablet's screen is wider than the design.
    ground: bakeLayer(model.ground, 1, false, 120),
    roots: bakeLayer(model.roots.still, z, false),
    trunkBack: bakeLayer(model.trunkBack, z),
    trunk: bakeLayer(model.trunk, z),
    inner: bakeLayer(model.innerLight, z),
    air: bakeLayer(model.air, z),
    owners: model.owners.map((o) => ({ o, pivot: toPicture(z, ...o.pivot), back: bakeLayer(o.back, z), body: bakeLayer([...o.wood, ...o.front], z), top: bakeLayer(o.top, z), crest: bakeLayer(o.crest, z) })),
  };
}
