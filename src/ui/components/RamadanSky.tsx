import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop } from 'react-native-svg';

import { lc } from '@/ui/theme';

const FAN = [
  [40, 4],
  [118, 12],
  [195, 2],
  [272, 12],
  [350, 4],
] as const;

function Lantern({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(0.8)`}>
      <Line x1={0} y1={0} x2={0} y2={8} stroke={lc('#C9A25E')} strokeWidth={0.8} />
      <Circle cx={0} cy={17} r={9} fill={lc('#FFE7A8')} opacity={0.25} />
      <Path d="M-5 8h10l-2 3h-6z" fill={lc('#F0CF85')} />
      <Path d="M-5 11h10v10l-5 5-5-5z" fill={lc('#F4C860')} opacity={0.85} />
      <Path d="M-3 13h6v7l-3 3-3-3z" fill={lc('#FFF3D1')} />
      <Path d="M-2 26h4l-2 4z" fill={lc('#F0CF85')} />
    </G>
  );
}

/** Ramadan (D-Ramadan): a garland of lanterns across the top and a crescent in the sky. Decoration only. */
export function RamadanSky({ width, top = 0 }: { width: number; top?: number }) {
  return (
    <Svg width={width} height={64} viewBox="0 0 390 64" preserveAspectRatio="xMidYMin slice" style={[styles.box, { top }]} pointerEvents="none">
      <Defs>
        <RadialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={lc('#FFE7A8')} stopOpacity={0.5} />
          <Stop offset="1" stopColor={lc('#FFE7A8')} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Path d="M0 4 Q98 18 195 4 T390 4" stroke={lc('#C9A25E')} strokeWidth={1} fill="none" />
      {FAN.map(([x, y]) => (
        <Lantern key={x} x={x} y={y} />
      ))}
      <Circle cx={156} cy={40} r={14} fill="url(#moonGlow)" />
      <Path d="M160 33a8 8 0 1 0 0 14 6 6 0 0 1 0-14z" fill={lc('#FFE7A8')} />
    </Svg>
  );
}

const styles = StyleSheet.create({ box: { position: 'absolute', top: 0, left: 0 } });
