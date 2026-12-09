/** Artwork of D-Invite, D-Awaken and D-Season (blur glows are drawn as radial gradients). */
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { lc } from '@/ui/theme';

const LEAF = 'M0,0 C6,-9 18,-10 26,0 C18,10 6,9 0,0 Z';
const SMALL_LEAF = 'M0,0 C5,-8 15,-9 22,0 C15,9 5,8 0,0 Z';

function Leaves({ at, fill, d = LEAF }: { at: [number, number, number][]; fill: string; d?: string }) {
  return (
    <>
      {at.map(([x, y, r]) => (
        <Path key={`${x}-${y}`} d={d} fill={fill} transform={`translate(${x} ${y}) rotate(${r})`} />
      ))}
    </>
  );
}

function Glow({ id, cx, cy, r, color, opacity }: { id: string; cx: number; cy: number; r: number; color: string; opacity: number }) {
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0.4" stopColor={color} stopOpacity={opacity} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
    </>
  );
}

export function InviteArt() {
  return (
    <Svg width={390} height={470} viewBox="0 0 390 470">
      <Ellipse cx={200} cy={240} rx={170} ry={140} fill={lc('#1A3029')} />
      <Path d="M190,470 C192,420 190,360 196,320 C200,290 200,260 200,230 C202,260 204,290 206,320 C212,360 208,420 212,470 Z" fill={lc('#5A4834')} />
      <Glow id="inviteGlow" cx={200} cy={96} r={72} color={lc('#F0CF85')} opacity={0.4} />
      <Path d="M200,250 C202,190 204,150 200,110" stroke={lc('#C9A85E')} strokeWidth={7} fill="none" strokeLinecap="round" />
      <Path d="M200,250 C202,190 204,150 200,110" stroke={lc('#FFE6A3')} strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.9} />
      <Leaves
        fill={lc('#8FD3AE')}
        at={[
          [201, 180, -30],
          [201, 160, 200],
          [201, 136, -50],
        ]}
      />
      <G transform="translate(200 98)">
        <Circle r={16} fill={lc('#1E3A30')} stroke={lc('#F0CF85')} strokeWidth={3} />
        <Path d="M0,-9 C6,-4 6,4 0,9 C-6,4 -6,-4 0,-9 Z" fill={lc('#9BE3B8')} />
      </G>
      <Path d="M196,300 C160,290 120,280 90,262 M204,330 C240,326 270,316 300,296" stroke={lc('#7A6546')} strokeWidth={6} fill="none" strokeLinecap="round" />
      <Leaves
        fill={lc('#5FB08A')}
        at={[
          [110, 270, -150],
          [140, 282, 160],
          [270, 312, -30],
          [246, 322, 20],
        ]}
      />
    </Svg>
  );
}

export function AwakenArt() {
  return (
    <Svg width={390} height={440} viewBox="0 0 390 440">
      <Ellipse cx={195} cy={220} rx={175} ry={150} fill={lc('#1A3029')} />
      <Path d="M184,440 C186,390 184,330 190,290 C193,262 194,240 195,214 C196,240 198,262 200,290 C206,330 204,390 206,440 Z" fill={lc('#5A4834')} />
      <Glow id="awakeGlow" cx={195} cy={110} r={90} color={lc('#F0CF85')} opacity={0.4} />
      <Path d="M195,240 C198,190 200,150 195,90" stroke={lc('#B49563')} strokeWidth={10} fill="none" strokeLinecap="round" />
      <Path d="M195,240 C198,190 200,150 195,90" stroke={lc('#FFE6A3')} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Leaves
        fill={lc('#8FD3AE')}
        at={[
          [197, 200, -30],
          [197, 180, 200],
          [198, 150, -40],
          [198, 130, 210],
          [196, 104, -70],
        ]}
      />
      <G transform="translate(195 86)">
        <Path d="M0,-12 C8,-6 8,6 0,12 C-8,6 -8,-6 0,-12 Z" fill={lc('#C6F2D6')} />
      </G>
      <G fill={lc('#FFE7A8')}>
        <Circle cx={160} cy={80} r={2.4} />
        <Circle cx={232} cy={70} r={2} />
        <Circle cx={220} cy={130} r={1.8} />
        <Circle cx={170} cy={150} r={1.6} />
      </G>
      <Path d="M190,300 C150,290 110,280 76,262 M200,330 C240,326 270,316 304,296" stroke={lc('#9A7F55')} strokeWidth={7} fill="none" strokeLinecap="round" />
      <Leaves
        fill={lc('#5FB08A')}
        at={[
          [100, 268, -150],
          [130, 282, 160],
          [270, 312, -30],
          [246, 322, 20],
        ]}
      />
      <Glow id="fruitGlow" cx={250} cy={176} r={20} color={lc('#F2B65A')} opacity={0.6} />
      <Circle cx={250} cy={176} r={8} fill={lc('#F2B65A')} />
    </Svg>
  );
}

export function SeasonArt() {
  return (
    <Svg width={350} height={210} viewBox="0 0 350 210">
      <Glow id="moonGlow" cx={260} cy={60} r={58} color={lc('#FFD996')} opacity={0.5} />
      <Path d="M276,36 A30,30 0 1 0 276,84 A22,22 0 1 1 276,36 Z" fill={lc('#F7DFA0')} />
      <Ellipse cx={140} cy={110} rx={100} ry={70} fill={lc('#1E3A30')} />
      <Path d="M134,210 C136,180 134,150 138,130 L142,130 C146,150 144,180 146,210 Z" fill={lc('#735E42')} />
      <Leaves
        d={SMALL_LEAF}
        fill={lc('#5FB08A')}
        at={[
          [90, 100, -150],
          [190, 100, -30],
          [140, 60, -90],
          [110, 130, 160],
          [170, 130, 20],
        ]}
      />
      <Leaves
        d={SMALL_LEAF}
        fill={lc('#C6F2D6')}
        at={[
          [120, 82, -120],
          [160, 82, -60],
        ]}
      />
      <G fill={lc('#FFE7A8')} opacity={0.9}>
        <Circle cx={70} cy={40} r={2} />
        <Circle cx={210} cy={150} r={1.8} />
        <Circle cx={40} cy={120} r={1.5} />
      </G>
    </Svg>
  );
}
