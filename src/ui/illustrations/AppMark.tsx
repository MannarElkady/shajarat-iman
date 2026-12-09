import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { lc } from '@/ui/theme';

/** One leaf of the mark (same shape as tools/make-icons.py). */
function Leaf({ x, y, r, s, fill, vein }: { x: number; y: number; r: number; s: number; fill: string; vein: string }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <Path d="M0 0C3-7 11-9 17-7 13 0 6 3 0 0z" fill={fill} />
      <Path d="M0 0C6-3 11-5 17-7" stroke={vein} strokeWidth={0.9} fill="none" />
    </G>
  );
}

/** The app icon (D95, icon A): the tree inside the gold prayer ring, on the night ground. */
export function AppMark({ size = 120, ground = true }: { size?: number; ground?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 108 108" accessible={false}>
      {ground ? (
        <>
          <Defs>
            <RadialGradient id="am_g" cx="50%" cy="42%" r="62%">
              <Stop offset="0" stopColor={lc('#1F4D3B')} />
              <Stop offset="0.55" stopColor={lc('#0B231C')} />
              <Stop offset="1" stopColor={lc('#061114')} />
            </RadialGradient>
          </Defs>
          <Rect width={108} height={108} rx={26} fill="url(#am_g)" />
        </>
      ) : null}
      <G transform="translate(54 54) scale(1.12) translate(-54 -54)">
        <Circle cx={54} cy={52} r={27} fill="none" stroke={lc('#F0CF85')} strokeWidth={2.2} />
        <Path d="M54 76C53 66 53 58 54 48" stroke={lc('#8A6A43')} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path
          d="M54 60C48 56 44 52 42 46M54 56C60 52 64 48 66 42M54 50C52 44 53 39 55 34"
          stroke={lc('#8A6A43')}
          strokeWidth={2.2}
          strokeLinecap="round"
          fill="none"
        />
        <Leaf x={42} y={46} r={-120} s={0.8} fill={lc('#8FD3AE')} vein={lc('#E2BD6B')} />
        <Leaf x={66} y={42} r={-50} s={0.8} fill={lc('#8FD3AE')} vein={lc('#E2BD6B')} />
        <Leaf x={55} y={34} r={-95} s={0.75} fill={lc('#5FB08A')} vein={lc('#E2BD6B')} />
        <Leaf x={47} y={52} r={-160} s={0.6} fill={lc('#5FB08A')} vein={lc('#E2BD6B')} />
        <Leaf x={61} y={49} r={-15} s={0.6} fill={lc('#8FD3AE')} vein={lc('#E2BD6B')} />
        <Circle cx={54} cy={25} r={2.4} fill={lc('#F0CF85')} />
        <Path d="M40 78C48 75 60 75 68 78" stroke={lc('#8A6A43')} strokeWidth={2} strokeLinecap="round" fill="none" />
      </G>
    </Svg>
  );
}

export { Leaf as MarkLeaf };
