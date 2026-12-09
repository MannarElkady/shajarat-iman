import { useId } from 'react';
import Svg, { Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { getScheme } from '@/ui/theme';

/** One leaf of the mark (same shape as tools/make-icons.py). */
function Leaf({ x, y, r, s, fill, vein }: { x: number; y: number; r: number; s: number; fill: string; vein: string }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <Path d="M0 0C3-7 11-9 17-7 13 0 6 3 0 0z" fill={fill} />
      <Path d="M0 0C6-3 11-5 17-7" stroke={vein} strokeWidth={0.9} fill="none" />
    </G>
  );
}

// The two palettes of tools/make-icons.py: `mark()` + BG (night) and `mark_light()` + BG_LIGHT (D127).
const NIGHT = {
  ground: ['#1F4D3B', '#0B231C', '#061114'],
  gold: ['#FBE3A6', '#F0CF85', '#C99B48'],
  trunk: '#8A6A43',
  leaf: '#8FD3AE',
  leaf2: '#5FB08A',
  vein: '#E2BD6B',
};
const LIGHT = {
  ground: ['#FFFDF7', '#F4F1E8', '#E6E3D4'],
  gold: ['#C99B48', '#A9802F', '#8A6418'],
  trunk: '#6B4F2F',
  leaf: '#3E8A66',
  leaf2: '#2E6B4F',
  vein: '#B8862F',
};

/** The app icon N1 (D104): the tree inside a mihrab arch with a crescent, on the night (or dawn) ground. */
export function AppMark({ size = 120, ground = true }: { size?: number; ground?: boolean }) {
  const id = useId().replace(/:/g, '');
  const p = getScheme() === 'light' ? LIGHT : NIGHT;
  const gold = `url(#am_gold${id})`;
  return (
    <Svg width={size} height={size} viewBox="0 0 108 108" accessible={false}>
      <Defs>
        <RadialGradient id={`am_g${id}`} cx="50%" cy="42%" r={p === LIGHT ? '70%' : '62%'}>
          <Stop offset="0" stopColor={p.ground[0]} />
          <Stop offset={p === LIGHT ? '0.7' : '0.55'} stopColor={p.ground[1]} />
          <Stop offset="1" stopColor={p.ground[2]} />
        </RadialGradient>
        <LinearGradient id={`am_gold${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={p.gold[0]} />
          <Stop offset="0.55" stopColor={p.gold[1]} />
          <Stop offset="1" stopColor={p.gold[2]} />
        </LinearGradient>
      </Defs>
      {ground ? <Rect width={108} height={108} rx={26} fill={`url(#am_g${id})`} /> : null}
      <G transform="translate(54 54) scale(0.9) translate(-54 -54) translate(0 8)">
        <Path d="M31 80V50Q31 31 54 21Q77 31 77 50V80" fill="none" stroke={gold} strokeWidth={3} strokeLinejoin="round" />
        {/* make-icons.py also draws a base line M27 80H81, but browsers drop a gradient stroke on a flat line, so the real icon has none. */}
        <G transform="translate(54 54) scale(0.9) translate(-54 -54) translate(0 2)">
          <Path d="M54 76C53 66 53 58 54 48" stroke={p.trunk} strokeWidth={4} strokeLinecap="round" fill="none" />
          <Path
            d="M54 60C48 56 44 52 42 46M54 56C60 52 64 48 66 42M54 50C52 44 53 39 55 34"
            stroke={p.trunk}
            strokeWidth={2.2}
            strokeLinecap="round"
            fill="none"
          />
          <Leaf x={42} y={46} r={-120} s={0.8} fill={p.leaf} vein={p.vein} />
          <Leaf x={66} y={42} r={-50} s={0.8} fill={p.leaf} vein={p.vein} />
          <Leaf x={55} y={34} r={-95} s={0.75} fill={p.leaf2} vein={p.vein} />
          <Leaf x={47} y={52} r={-160} s={0.6} fill={p.leaf2} vein={p.vein} />
          <Leaf x={61} y={49} r={-15} s={0.6} fill={p.leaf} vein={p.vein} />
          <Path d="M40 78C48 75 60 75 68 78" stroke={p.trunk} strokeWidth={2} strokeLinecap="round" fill="none" />
        </G>
        {/* Crescent at the apex: crescent(54, 15.5, 3) in make-icons.py. */}
        <Path d="M54 12.5A3 3 0 1 0 56.76 16.64A2.34 2.34 0 1 1 54 12.5z" fill={gold} />
      </G>
    </Svg>
  );
}

export { Leaf as MarkLeaf };
