/**
 * The user's own tree, smaller (design §٦٠ «ب», D173): the picture Today already baked (its tree and air layers),
 * cropped to the crown and trunk, its edges fading into the screen. Used by the invitation, awakening and
 * «موسم جديد» screens instead of the old flat drawing. Nothing is drawn again: it reads the files Today made.
 * Before Today has baked anything (a fresh install opened elsewhere), the app's emblem stands in.
 */
import { Canvas, Group, Image, Mask, RadialGradient, Rect, Skia, vec, type SkImage } from '@shopify/react-native-skia';
import { File } from 'expo-file-system';
import { memo, useEffect, useState } from 'react';
import { View } from 'react-native';

import { airOf, lastBaked } from '@/features/rewards/bake';
import { DESIGN_WIDTH, TREE_HEIGHT } from '@/features/rewards/paint';
import { getShown } from '@/features/rewards/seenRepo';
import { AppMark } from '@/ui/illustrations/AppMark';

/** The rows of the 390 × 790 picture shown: the crown with room above it, and the trunk down to the ground (groundY 519). */
const FROM = 110;
const ROWS = 450;

async function decode(uri: string): Promise<SkImage | null> {
  try {
    const bytes = await new File(uri).bytes();
    return Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(bytes));
  } catch {
    return null;
  }
}

export const MiniTree = memo(function MiniTree({ height }: { height: number }) {
  // The picture on Today right now; read once, as these screens open over Today.
  const [uri] = useState(() => getShown()?.uri ?? lastBaked());
  // Skia cannot open a cache file by its path: the layers are read as bytes, then decoded (off the first frame).
  // The tree and the motes of light only: the back layer's ground glow would show the crop as a square.
  const [layers, setLayers] = useState<(SkImage | null)[]>([]);
  useEffect(() => {
    if (!uri) return;
    let live = true;
    void Promise.all([uri, airOf(uri)].map((u) => decode(u))).then((imgs) => live && setLayers(imgs));
    return () => {
      live = false;
    };
  }, [uri]);
  const k = height / ROWS;
  const w = DESIGN_WIDTH * k;
  if (!uri) {
    return (
      <View style={{ width: w, height, alignItems: 'center', justifyContent: 'center' }}>
        <AppMark size={height * 0.62} ground={false} />
      </View>
    );
  }
  const y = -FROM * k;
  const h = TREE_HEIGHT * k;
  return (
    <Canvas style={{ width: w, height }} accessible={false}>
      <Mask
        mode="alpha"
        mask={
          // An ellipse that is clear at every edge: the tree's soft glow never shows the crop as a box.
          <Group transform={[{ scaleY: height / w }]}>
            <Rect x={0} y={0} width={w} height={w}>
              <RadialGradient c={vec(w / 2, w / 2)} r={w / 2} colors={['#000', '#000', '#0000']} positions={[0, 0.72, 1]} />
            </Rect>
          </Group>
        }
      >
        <Group>
          {layers.map((img, i) => (img ? <Image key={i} image={img} x={0} y={y} width={w} height={h} fit="fill" /> : null))}
        </Group>
      </Mask>
    </Canvas>
  );
});
