import { memo, useId } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

/** One leaf of the emblem: prayed (green), now (gold), not yet (dim). */
export type LeafState = 'on' | 'now' | 'up';

// The app icon's five leaf places on its 108 grid, one per prayer, right to left: Fajr … Isha.
const SLOTS: [x: number, y: number, turn: number, size: number][] = [
  [61, 49, -15, 0.67],
  [66, 42, -50, 0.9],
  [55, 34, -95, 0.84],
  [42, 46, -120, 0.9],
  [47, 52, -160, 0.67],
];
const ARCH = 'M31 80V50Q31 31 54 21Q77 31 77 50V80';
const FIRE: [number, number, number][] = [[38, 34, 0.9], [71, 30, 0.8], [64, 66, 0.7], [41, 64, 0.7], [48, 26, 0.6], [24, 50, 0.6], [85, 56, 0.6]];

/** Centre of a leaf, where its glow sits. */
function centre([x, y, turn, s]: (typeof SLOTS)[number]) {
  const a = (turn * Math.PI) / 180;
  return { cx: x + 9 * s * Math.cos(a) + 4 * s * Math.sin(a), cy: y + 9 * s * Math.sin(a) - 4 * s * Math.cos(a) };
}

/**
 * The tree as a symbol (design §٤٤): the app icon, mihrab arch, crescent and tree, whose five leaves are the prayers.
 * A static drawing, redrawn only when the leaves change.
 */
export const TreeEmblem = memo(function TreeEmblem({ size, states, magic = true }: { size: number; states: LeafState[]; magic?: boolean }) {
  const id = useId().replace(/:/g, '');
  const gold = `url(#g${id})`;
  const wood = `url(#w${id})`;
  return (
    <Svg width={size} height={(size * 78) / 68} viewBox="20 8 68 78">
      <Defs>
        <LinearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FBE3A6" />
          <Stop offset="0.55" stopColor="#F0CF85" />
          <Stop offset="1" stopColor="#C99B48" />
        </LinearGradient>
        <LinearGradient id={`w${id}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#8A6A43" />
          <Stop offset="0.5" stopColor="#B08550" />
          <Stop offset="1" stopColor="#8A6A43" />
        </LinearGradient>
        <RadialGradient id={`i${id}`} cx="50%" cy="45%" r="55%">
          <Stop offset="0" stopColor="#78DCAA" stopOpacity="0.18" />
          <Stop offset="1" stopColor="#78DCAA" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`on${id}`}>
          <Stop offset="0" stopColor="#8FD3AE" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#8FD3AE" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id={`now${id}`}>
          <Stop offset="0" stopColor="#F7DE9A" stopOpacity="0.85" />
          <Stop offset="1" stopColor="#F0CF85" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      {magic ? <Path d={`${ARCH}Z`} fill={`url(#i${id})`} /> : null}
      <Path d={ARCH} fill="none" stroke={gold} strokeWidth={3} strokeLinejoin="round" />
      {/* A gradient on a flat line has no height to paint over, so the ground line takes the plain gold. */}
      <Path d="M27 80H81" stroke="#C99B48" strokeWidth={3} strokeLinecap="round" />
      <G transform="translate(4.32 7.08) scale(0.92)">
        <Path d="M54 76C53 66 53 58 54 48" stroke={wood} strokeWidth={4} strokeLinecap="round" fill="none" />
        <Path d="M54 60C48 56 44 52 42 46M54 56C60 52 64 48 66 42M54 50C52 44 53 39 55 34" stroke="#9C7749" strokeWidth={2.2} strokeLinecap="round" fill="none" />
        <Path d="M40 78C48 75 60 75 68 78" stroke="#8A6A43" strokeWidth={2} strokeLinecap="round" fill="none" />
        {SLOTS.map((slot, i) => {
          const state = states[i] ?? 'up';
          const [x, y, turn, s] = slot;
          return (
            <G key={i}>
              {state === 'up' ? null : <Circle {...centre(slot)} r={state === 'now' ? 11 : 9} fill={`url(#${state}${id})`} />}
              <G transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>
                <Path d="M0 0C3-7 11-9 17-7 13 0 6 3 0 0z" fill={state === 'on' ? '#8FD3AE' : state === 'now' ? '#F0CF85' : '#3A5A4C'} />
                <Path d="M0 0C6-3 11-5 17-7" stroke={state === 'on' ? '#E2BD6B' : state === 'now' ? '#FFF6D6' : '#56796A'} strokeWidth={0.9} fill="none" />
              </G>
            </G>
          );
        })}
      </G>
      <Path d="M54 12.5A3 3 0 1 0 56.76 16.64A2.34 2.34 0 1 1 54 12.5z" fill="#F0CF85" />
      {magic
        ? FIRE.map(([x, y, r]) => (
            <G key={`${x}-${y}`}>
              <Circle cx={x} cy={y} r={r * 2.6} fill="#F7DE9A" opacity={0.18} />
              <Circle cx={x} cy={y} r={r} fill="#F7DE9A" />
            </G>
          ))
        : null}
    </Svg>
  );
});
