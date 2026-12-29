/**
 * A drawing made of the living tree's parts (`rewards/living/pictures.ts`), painted by Skia. In light mode its lights
 * turn deep, as on the tree. A very tall drawing is cut into pieces: one canvas may not be larger than the screen's GPU takes.
 */
import { useMemo, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Canvas, Group, Picture, Skia, type SkPicture } from 'react-native-skia';

import { forDawn } from '@/features/rewards/living/dawn';
import { drawShapes } from '@/features/rewards/paint';
import type { Shape } from '@/features/rewards/shapes';
import { getScheme } from '@/ui/theme';

const PIECE = 640;

type Props = {
  shapes: Shape[];
  /** The box the shapes are drawn in. */
  box: [number, number];
  /** The size on screen; a missing width is the room there is. */
  width?: number;
  height: number;
  /** Cover the room and cut what does not fit (`slice`), or show it all (`meet`). */
  fit?: 'meet' | 'slice';
  /** Where it sits across: 0 left, 0.5 middle, 1 right. A `slice` keeps the top. */
  alignX?: number;
  mirror?: boolean;
  style?: StyleProp<ViewStyle>;
  /** The drawing has its own day colours: the dawn rule is not applied to it. */
  raw?: boolean;
  /** Room kept before the drawing inside its box, so its light is not cut. */
  origin?: [number, number];
};

export function ShapeArt({ shapes, box, width, height, fit = 'meet', alignX = 0.5, mirror = false, style, raw = false, origin }: Props) {
  const [measured, setMeasured] = useState(0);
  const w = width ?? measured;
  const light = !raw && getScheme() === 'light';
  const picture = useMemo<SkPicture>(() => {
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(-box[0], -box[1], box[0] * 3, box[1] * 3));
    drawShapes(canvas, light ? forDawn(shapes) : shapes);
    return recorder.finishRecordingAsPicture();
  }, [shapes, light, box]);

  const k = (fit === 'slice' ? Math.max : Math.min)(w / box[0], height / box[1]);
  const x = (w - box[0] * k) * alignX;
  const y = fit === 'slice' ? 0 : (height - box[1] * k) / 2;
  const pieces = Math.max(1, Math.ceil(height / PIECE));
  return (
    <View
      style={[{ width: width ?? '100%', height }, mirror && styles.mirror, style]}
      onLayout={width === undefined ? (e) => setMeasured(e.nativeEvent.layout.width) : undefined}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {w > 0
        ? Array.from({ length: pieces }, (_, i) => (
            <Canvas key={i} style={{ position: 'absolute', left: 0, top: i * PIECE, width: w, height: Math.min(PIECE, height - i * PIECE) }}>
              <Group transform={[{ translateY: y - i * PIECE }, { translateX: x }, { scale: k }, { translateX: origin?.[0] ?? 0 }, { translateY: origin?.[1] ?? 0 }]}>
                <Picture picture={picture} />
              </Group>
            </Canvas>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({ mirror: { transform: [{ scaleX: -1 }] } });
