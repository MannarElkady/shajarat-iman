/**
 * Draws a tree model straight onto an off-screen Skia surface and returns a PNG. No React is involved:
 * building thousands of nodes through the reconciler was the slow part of the first version.
 */
import { BlurStyle, ImageFormat, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, type SkCanvas, type SkPaint } from '@shopify/react-native-skia';

import { displayScale } from './camera';
import type { Paint, Shape } from './shapes';
import { TREE, type TreeModel } from './tree';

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

function drawShapes(canvas: SkCanvas, shapes: Shape[]) {
  for (const s of shapes) {
    const path = Skia.Path.MakeFromSVGString(s.d);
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

/** The scene in three pictures, `bake` times the 390 × 790 design size: `back` = the glow, the soil and the roots, which
 * never move; `tree` = the trunk and crown alone on a clear ground, the only part the steady sway moves; `air` = the
 * motes of light around the crown, over the tree, still like the back (lights in the air do not lean with the branches). */
export type ScenePng = { tree: Uint8Array; back: Uint8Array; air: Uint8Array };

export function paintScene(model: TreeModel, bake: number): ScenePng | null {
  const back = paintBack(model, bake);
  const tree = paintTree(model, bake, model.shapes);
  const air = paintTree(model, bake, model.air);
  return back && tree && air ? { back, tree, air } : null;
}

function surfaceOf(bake: number) {
  const surface = Skia.Surface.MakeOffscreen(DESIGN_WIDTH * bake, TREE_HEIGHT * bake);
  if (!surface) return null;
  surface.getCanvas().scale(bake, bake);
  return surface;
}

function png(surface: NonNullable<ReturnType<typeof surfaceOf>>) {
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes(ImageFormat.PNG, 100);
}

/** The still layer: glow, soil and roots. Ground and roots fade in with the tree; the roots grow with it, about the ground point. */
function paintBack(model: TreeModel, bake: number): Uint8Array | null {
  const surface = surfaceOf(bake);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  const layer = Skia.Paint();
  layer.setAlphaf(model.groundAlpha);
  canvas.saveLayer(layer);
  drawShapes(canvas, model.ground);
  canvas.save();
  canvas.translate(TREE.cx, TREE.groundY);
  canvas.scale(displayScale(model.scale), displayScale(model.scale));
  canvas.translate(-TREE.cx, -TREE.groundY);
  drawShapes(canvas, model.roots);
  canvas.restore();
  canvas.restore();
  return png(surface);
}

/** Shapes in tree space (the tree alone, or the air over it) on a clear ground. */
function paintTree(model: TreeModel, bake: number, shapes: Shape[]): Uint8Array | null {
  const surface = surfaceOf(bake);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  canvas.save();
  canvas.translate(TREE.cx, TREE.groundY);
  canvas.scale(TREE.unit * displayScale(model.scale), TREE.unit * displayScale(model.scale));
  canvas.translate(-TREE.cx, -TREE.base);
  drawShapes(canvas, shapes);
  canvas.restore();
  return png(surface);
}
