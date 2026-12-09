import { useState } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { makeStyles, lc } from '@/ui/theme';

const H = 34;
const wave = (x: number) => 17 + 5 * Math.sin(x / 26);

/** Sampled path of the wave from 0 to `to` (px). */
function pathTo(to: number) {
  let d = '';
  for (let x = 0; x <= to; x += 4) d += `${x === 0 ? 'M' : 'L'}${x.toFixed(1)} ${wave(x).toFixed(1)} `;
  return d + `L${to.toFixed(1)} ${wave(to).toFixed(1)}`;
}

/**
 * M3: the vine over the surah. A thin branch in the tree's own style: bare where nothing is recorded,
 * green and leafy as far as the recorded ayat reach, a gold bud at its tip. It grows from the start
 * side (right in Arabic). No numbers inside the drawing; the caption is the screen's.
 */
export function SurahVine({ fraction }: { fraction: number }) {
  const [w, setW] = useState(0);
  const f = Math.max(0, Math.min(1, fraction));
  const grown = w * f;
  const leaves = Math.min(14, Math.floor(grown / 22));
  return (
    <View style={styles.box} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {w > 0 ? (
        <Svg width={w} height={H} style={I18nManager.isRTL ? styles.flip : undefined}>
          <Path d={pathTo(w)} stroke={lc('rgba(120,140,130,0.4)')} strokeWidth={3} fill="none" strokeLinecap="round" />
          {grown > 2 ? <Path d={pathTo(grown)} stroke={lc('#8FD3AE')} strokeWidth={3.5} fill="none" strokeLinecap="round" /> : null}
          <G fill={lc('#8FD3AE')}>
            {Array.from({ length: leaves }, (_, i) => {
              const x = 10 + ((grown - 14) * i) / Math.max(1, leaves - 1);
              const up = i % 2 === 0;
              return (
                <Ellipse key={i} cx={x} cy={wave(x) + (up ? -5 : 5)} rx={5.5} ry={2.6} transform={`rotate(${up ? -30 : 25} ${x} ${wave(x) + (up ? -5 : 5)})`} />
              );
            })}
          </G>
          <Circle cx={Math.max(5, grown)} cy={wave(Math.max(5, grown))} r={f >= 1 ? 5 : 4} fill={lc('#F0CF85')} />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    box: { height: H },
    flip: { transform: [{ scaleX: -1 }] },
  }),
);
