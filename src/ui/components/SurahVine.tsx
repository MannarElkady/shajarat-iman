import { useMemo, useState } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';

import { vine } from '@/features/rewards/living/pictures';
import { ShapeArt } from '@/ui/components/art/ShapeArt';

const H = 40;

/**
 * M3: the vine over the surah. A thin branch of the tree: bare where nothing is recorded, green and leafy as far as
 * the recorded ayat reach, a gold bud at its tip and a blossom at the end. It grows from the start side (right in
 * Arabic). No numbers inside the drawing; the caption is the screen's.
 */
export function SurahVine({ fraction }: { fraction: number }) {
  const [w, setW] = useState(0);
  const shapes = useMemo(() => (w ? vine(w, fraction) : null), [w, fraction]);
  const box = useMemo<[number, number]>(() => [w, H], [w]);
  return (
    <View style={styles.box} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {shapes ? <ShapeArt shapes={shapes} box={box} width={w} height={H} mirror={I18nManager.isRTL} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ box: { height: H } });
