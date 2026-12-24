/**
 * Draws a tree model straight onto an off-screen Skia surface and returns a PNG. No React is involved:
 * building thousands of nodes through the reconciler was the slow part of the first version.
 */
import { BlurStyle, ImageFormat, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, type SkCanvas, type SkPaint, type SkPath } from 'react-native-skia';

import { displayScale } from './camera';
import { dewArt, fireflyArt, leafArt } from './living/art';
import { forDawn } from './living/dawn';
import { beadRadius, hostAngle, onLeaf, REST } from './living/guests';
import { TREE } from './living/space';
import type { LivingModel } from './living/tree';
import type { Paint, Shape } from './shapes';
import { getScheme } from '@/ui/theme';

export const DESIGN_WIDTH = 390;
export const TREE_HEIGHT = 790;

function shader(p: Exclude<Paint, string>) {
  const colors = p.colors.map((c) => Skia.Color(c));
  if ('from' in p) return Skia.Shader.MakeLinearGradient({ x: p.from[0], y: p.from[1] }, { x: p.to[0], y: p.to[1] }, colors, null, TileMode.Clamp);
  return Skia.Shader.MakeRadialGradient({ x: p.center[0], y: p.center[1] }, p.radius, colors, null, TileMode.Clamp);
}

function paintFor(color: Paint, stroke: number | null): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  if (typeof color === 'string') paint.setColor(Skia.Color(color));
  else paint.setShader(shader(color));
  if (stroke !== null) {
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(stroke);
    paint.setStrokeCap(StrokeCap.Round);
    paint.setStrokeJoin(StrokeJoin.Round);
  }
  return paint;
}

/** A path Skia cannot read is left out: one bad shape must not cost the whole picture. */
function pathOf(d: string): SkPath | null {
  try {
    return Skia.Path.MakeFromSVGString(d);
  } catch {
    return null;
  }
}

export function drawShapes(canvas: SkCanvas, shapes: Shape[]) {
  for (const s of shapes) {
    const path = pathOf(s.d);
    if (!path) continue;
    const faded = s.opacity !== undefined && s.opacity !== 1;
    if (faded) {
      const layer = Skia.Paint();
      layer.setAlphaf(s.opacity as number);
      canvas.saveLayer(layer);
    }
    if (s.glow) {
      const glow = paintFor(s.glow.color, s.stroke ? (s.width ?? 1) : null);
      glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, s.glow.blur, true));
      canvas.drawPath(path, glow);
    }
    if (s.fill) canvas.drawPath(path, paintFor(s.fill, null));
    if (s.stroke) canvas.drawPath(path, paintFor(s.stroke, s.width ?? 1));
    if (faded) canvas.restore();
  }
}

/** The tree at rest in three pictures, `bake` times the 390 × 790 design size: `back` = the soil and the roots;
 * `tree` = the trunk and crown alone on a clear ground; `air` = the motes of light around the crown. Other screens
 * show them, and Today does while the living tree is being made. */
export type ScenePng = { tree: Uint8Array; back: Uint8Array; air: Uint8Array };

export async function paintScene(model: LivingModel, bake: number): Promise<ScenePng | null> {
  const [back, tree, air] = await Promise.all([paintBack(model, bake), paintTree(model, bake), paintAir(model, bake)]);
  return back && tree && air ? { back, tree, air } : null;
}

/** Null when the phone cannot give a surface (no memory, or no GPU for Skia). */
function surfaceOf(bake: number) {
  try {
    const surface = Skia.Surface.MakeOffscreen(DESIGN_WIDTH * bake, TREE_HEIGHT * bake);
    surface?.getCanvas().scale(bake, bake);
    return surface;
  } catch {
    return null;
  }
}

function png(surface: NonNullable<ReturnType<typeof surfaceOf>>) {
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes(ImageFormat.PNG, 100);
}

/** Draws with the camera's zoom about the ground point; `tree`: the shapes are in tree space. */
function framed(canvas: SkCanvas, model: LivingModel, tree: boolean, draw: () => void) {
  const z = displayScale(model.scale) * (tree ? TREE.unit : 1);
  canvas.save();
  canvas.translate(TREE.cx, TREE.groundY);
  canvas.scale(z, z);
  canvas.translate(-TREE.cx, -(tree ? TREE.base : TREE.groundY));
  draw();
  canvas.restore();
}

/** The still layer: soil and roots. */
async function paintBack(model: LivingModel, bake: number): Promise<Uint8Array | null> {
  const surface = surfaceOf(bake);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  // The soil stays its own size: the camera zooms the tree and its roots.
  const layer = Skia.Paint();
  layer.setAlphaf(model.groundAlpha);
  canvas.saveLayer(layer);
  drawShapes(canvas, model.ground);
  canvas.restore();
  framed(canvas, model, false, () => drawShapes(canvas, model.roots.still));
  return png(surface);
}

/** Trunk, branches, leaves and what rests on them, in the order the living canvas draws them. */
async function paintTree(model: LivingModel, bake: number): Promise<Uint8Array | null> {
  const surface = surfaceOf(bake);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  framed(canvas, model, true, () => {
    drawShapes(canvas, model.trunkBack);
    drawShapes(canvas, model.trunk);
    for (const o of model.owners) drawShapes(canvas, o.back);
    drawShapes(canvas, model.innerLight);
    for (const o of model.owners) drawShapes(canvas, [...o.wood, ...o.front]);
    const resting = new Map(model.guests.map((q) => [q.leaf, REST[q.kind]]));
    for (const l of model.flutter) {
      const pose = resting.get(l.key);
      const [body, half] = leafArt(0, 0, l.size, 0, l);
      canvas.save();
      canvas.translate(l.x, l.y);
      canvas.rotate((hostAngle(l, pose?.dip ?? 0) * 180) / Math.PI, 0, 0);
      if (pose) canvas.scale(pose.swell, pose.swell);
      drawShapes(canvas, [body]);
      canvas.save();
      // The lit half is on the side that faces up.
      if (Math.cos(l.ang) < 0) canvas.scale(1, -1);
      drawShapes(canvas, [half]);
      canvas.restore();
      if (l.line) drawShapes(canvas, [{ d: `M${l.size * 0.1} 0 L${l.size * 0.85} 0`, stroke: l.line.color, width: l.line.width }]);
      canvas.restore();
    }
    for (const o of model.owners) drawShapes(canvas, o.top);
    for (const o of model.owners) drawShapes(canvas, o.crest);
    const leaves = new Map(model.flutter.map((l) => [l.key, l]));
    for (const g of model.guests) {
      const l = leaves.get(g.leaf);
      if (!l) continue;
      let art = g.kind === 'firefly' ? fireflyArt(0, 0, 0, 1, 1) : dewArt(0, 0, beadRadius(l, g.u), 0);
      if (g.kind === 'firefly' && getScheme() === 'light') art = forDawn(art);
      const [x, y] = onLeaf(l, g.u, REST[g.kind]);
      canvas.save();
      canvas.translate(x, y);
      drawShapes(canvas, art);
      canvas.restore();
    }
  });
  return png(surface);
}

async function paintAir(model: LivingModel, bake: number): Promise<Uint8Array | null> {
  const surface = surfaceOf(bake);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  framed(canvas, model, true, () => drawShapes(canvas, model.air));
  return png(surface);
}
