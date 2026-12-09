import { useEffect, useState } from 'react';
import { Animated } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { lc } from '@/ui/theme';

const PETALS = [0, 72, 144, 216, 288];
const LEAF = 'M0,0 C6,-8 18,-9 26,0 C18,9 6,8 0,0 Z';

function Flower({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <G x={x} y={y}>
      <Circle r={22 * s} fill="url(#blGlow)" />
      <G>
        {PETALS.map((a) => (
          <G key={a} rotation={a}>
            <Ellipse cx={0} cy={-9 * s} rx={6 * s} ry={9 * s} fill="url(#blPetal)" />
          </G>
        ))}
      </G>
      <Circle r={3.8 * s} fill={lc('#F0CF85')} />
    </G>
  );
}

/**
 * The closing branch of the story view (D-Story, D-StoryPart): one big blossom for a one-part
 * story, or one blossom per finished part on the same branch, with a bud while parts remain.
 */
export function BlossomArt({ blooms, bud }: { blooms: number; bud: boolean }) {
  const [grow] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(grow, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, [grow]);
  const single = blooms === 1 && !bud;
  const step = blooms > 5 ? 34 : 56;
  return (
    <Animated.View
      style={{
        opacity: grow,
        transform: [
          {
            scale: grow.interpolate({
              inputRange: [0, 1],
              outputRange: [0.85, 1],
            }),
          },
        ],
      }}
    >
      <Svg width={320} height={150} viewBox="0 0 340 150">
        <Defs>
          <RadialGradient id="blPetal" cx="50%" cy="30%" r="70%">
            <Stop offset="0" stopColor={lc('#FFEDE4')} />
            <Stop offset="1" stopColor={lc('#E9A48F')} />
          </RadialGradient>
          <RadialGradient id="blGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={lc('#F7C8B8')} stopOpacity={0.55} />
            <Stop offset="1" stopColor={lc('#F7C8B8')} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path d="M0,130 C70,122 120,104 170,90 C200,80 240,74 300,56" stroke={lc('#7A6546')} strokeWidth={5} fill="none" strokeLinecap="round" />
        <G fill={lc('#3E8A66')}>
          <G x={50} y={126} rotation={-160}>
            <Path d={LEAF} />
          </G>
          <G x={104} y={110} rotation={150}>
            <Path d={LEAF} />
          </G>
        </G>
        <G x={76} y={118} rotation={-110}>
          <Path d={LEAF} fill={lc('#7CC9A0')} />
        </G>
        {single ? (
          <Flower x={172} y={80} s={1.8} />
        ) : (
          Array.from({ length: blooms }, (_, i) => <Flower key={i} x={80 + i * step} y={106 - i * step * 0.24} s={blooms > 5 ? 0.9 : 1.15} />)
        )}
        {bud ? (
          <G x={Math.min(310, 80 + blooms * step)} y={Math.max(52, 106 - blooms * step * 0.24)}>
            <Path d="M0,-8 C5,-4 5,4 0,8 C-5,4 -5,-4 0,-8 Z" fill={lc('#9BE3B8')} opacity={0.7} />
          </G>
        ) : null}
        <Circle cx={250} cy={30} r={2} fill={lc('#FFE7A8')} />
        <Circle cx={120} cy={40} r={1.6} fill={lc('#FFE7A8')} />
        <Circle cx={290} cy={110} r={1.4} fill={lc('#FFE7A8')} />
      </Svg>
    </Animated.View>
  );
}
