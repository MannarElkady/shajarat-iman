/** The branch across the top of every prayer card (the same drawing as Art.kt and the design page). */
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

const TIPS = [
  [340, 12, 160],
  [320, 16, -150],
  [296, 22, 170],
  [205, 20, 200],
  [178, 30, -160],
  [110, 56, 190],
  [76, 64, -165],
];
const YOUNG = [
  [280, 28, 110],
  [246, 48, 130],
  [230, 18, -120],
  [160, 40, 150],
  [188, 4, -70],
  [134, 50, -140],
];

const Leaf = ({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) => (
  <G transform={`translate(${x} ${y}) rotate(${r})`}>
    <Path d="M0 0C5-7 15-8 22 0 15 8 5 7 0 0Z" fill={fill} />
    <Path d="M1 0H19" stroke="#D8F5E4" strokeOpacity={0.4} strokeWidth={0.7} />
  </G>
);

const Flower = ({ x, y, k }: { x: number; y: number; k: number }) => (
  <G transform={`translate(${x} ${y}) scale(${k})`}>
    {[0, 72, 144, 216, 288].map((d) => (
      <Ellipse key={d} cy={-5} rx={3.4} ry={5} fill="#FFE2D6" stroke="#E9A9B8" strokeWidth={0.3} transform={`rotate(${d})`} />
    ))}
    <Circle r={2.2} fill="#F0CF85" />
  </G>
);

/** `newLeaf`: the lit leaf that unfurls when the prayer is answered. */
export function Branch({ newLeaf = false, height = 118 }: { newLeaf?: boolean; height?: number }) {
  return (
    <Svg width="100%" height={height} viewBox="0 0 366 118" preserveAspectRatio="xMaxYMin slice">
      <Defs>
        <RadialGradient id="wash" cx="0.72" cy="0.1" r="0.85">
          <Stop offset="0" stopColor="#9BE3B8" stopOpacity={0.22} />
          <Stop offset="1" stopColor="#9BE3B8" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="glow">
          <Stop offset="0" stopColor="#FFE7A8" stopOpacity={0.75} />
          <Stop offset="1" stopColor="#FFE7A8" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={366} height={118} fill="url(#wash)" />
      <G y={14} fill="none" strokeLinecap="round">
        <Path d="M366 10C310 14 270 30 230 22 200 16 175 28 150 40 120 52 90 66 50 70" stroke="#7A6546" strokeWidth={4.4} />
        <Path d="M262 26C252 40 248 52 236 60" stroke="#6B583D" strokeWidth={2.2} />
        <Path d="M176 30C172 18 176 10 188 4" stroke="#6B583D" strokeWidth={1.8} />
        {TIPS.map(([x, y, r]) => (
          <Leaf key={x} x={x} y={y} r={r} fill={x % 2 ? '#3E8A66' : '#2E6B4F'} />
        ))}
        {YOUNG.map(([x, y, r]) => (
          <Leaf key={x} x={x} y={y} r={r} fill="#7CC9A0" />
        ))}
        <Flower x={252} y={34} k={1} />
        <Flower x={158} y={48} k={0.75} />
        {newLeaf ? (
          <>
            <Circle cx={120} cy={40} r={20} fill="url(#glow)" />
            <G transform="translate(108 46) rotate(-35)">
              <Path d="M0 0C6-9 20-10 30 0 20 10 6 9 0 0Z" fill="#C9F2D9" />
              <Path d="M1 0H27" stroke="#D9A94E" />
            </G>
          </>
        ) : null}
        <Circle cx={120} cy={22} r={8} fill="url(#glow)" />
        <Circle cx={300} cy={44} r={7} fill="url(#glow)" />
      </G>
    </Svg>
  );
}
