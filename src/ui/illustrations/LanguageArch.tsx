/**
 * The language screen's art (design §٥٩ «ب», D173): a tall, thin gold mihrab arch with a few stars, and the app's emblem
 * (tree and crescent, `AppMark` without its tile) inside it. `scale` shrinks it on short screens.
 * Only the colours differ by theme (the gold and leaf greens of the light icon, gold stars).
 */
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { AppMark } from '@/ui/illustrations/AppMark';
import { getScheme, starColor } from '@/ui/theme';

const W = 250;
const H = 330;
const STARS: [number, number, number][] = [
  [70, 120, 1.4],
  [182, 96, 1.1],
  [200, 190, 1.3],
  [48, 220, 1],
  [160, 60, 0.9],
];

export function LanguageArch({ scale = 1 }: { scale?: number }) {
  const light = getScheme() === 'light';
  const gold = light ? ['#C99B48', '#A9802F', '#8A6418'] : ['#FBE3A6', '#F0CF85', '#C99B48'];
  const inner = light ? '#3E8A66' : '#8FD3AE';
  const star = starColor();
  const mark = 180 * scale;
  return (
    <View style={{ width: W * scale, height: H * scale }} accessible={false}>
      <Svg width={W * scale} height={H * scale} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="langArch" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={gold[0]} />
            <Stop offset="0.6" stopColor={gold[1]} stopOpacity={0.8} />
            <Stop offset="1" stopColor={gold[2]} stopOpacity={0.15} />
          </LinearGradient>
          <RadialGradient id="langInner" cx="50%" cy="60%" r="60%">
            <Stop offset="0" stopColor={inner} stopOpacity={light ? 0.1 : 0.14} />
            <Stop offset="1" stopColor={inner} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path d="M14 330V150Q14 58 125 10Q236 58 236 150V330Z" fill="url(#langInner)" />
        <Path d="M14 330V150Q14 58 125 10Q236 58 236 150V330" fill="none" stroke="url(#langArch)" strokeWidth={1.6} />
        {STARS.map(([x, y, r]) => (
          <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={star} />
        ))}
      </Svg>
      <View style={{ position: 'absolute', top: 96 * scale, left: (W * scale - mark) / 2 }}>
        <AppMark size={mark} ground={false} />
      </View>
    </View>
  );
}
