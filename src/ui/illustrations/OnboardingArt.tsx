/**
 * The onboarding illustrations of the store-look design (M7 part 1): intro slides 1–3 and the
 * reminders step. Drawn left-to-right; the intro screen mirrors them in Arabic so they follow the labels.
 */
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { AppText } from '@/ui/components/AppText';
import { CheckText } from '@/ui/components/CheckText';
import { fonts, lc } from '@/ui/theme';

import { MarkLeaf } from './AppMark';

const W = 200;
const H = 150;

/** Slide 1: a green branch on day 1 grows into a full tree; a made-up prayer is a leaf with a golden vein. */
export function OnbGrowArt({ width = 342 }: { width?: number }) {
  return (
    <Svg width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`} accessible={false}>
      <Defs>
        <RadialGradient id="og_g" cx="50%" cy="60%" r="55%">
          <Stop offset="0" stopColor={lc('#F0CF85')} stopOpacity={0.28} />
          <Stop offset="1" stopColor={lc('#F0CF85')} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={100} cy={95} rx={90} ry={60} fill="url(#og_g)" />
      <Path d="M20 135H180" stroke={lc('#5a4a32')} strokeWidth={2} />
      <G opacity={0.75}>
        <Path d="M45 135V118" stroke={lc('#7FC79E')} strokeWidth={3} strokeLinecap="round" />
        <MarkLeaf x={45} y={124} r={-150} s={0.5} fill={lc('#8FD3AE')} vein={lc('#E2BD6B')} />
        <MarkLeaf x={45} y={122} r={-30} s={0.5} fill={lc('#8FD3AE')} vein={lc('#E2BD6B')} />
      </G>
      <Path d="M70 120l14 0m-4-4 4 4-4 4" stroke={lc('#F0CF85')} strokeWidth={1.4} fill="none" />
      <Path
        d="M140 135C139 118 139 104 140 86M140 110C130 104 124 98 120 90M140 104C150 98 156 92 160 84M140 96C138 88 139 80 142 72"
        stroke={lc('#8A6A43')}
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
      />
      <MarkLeaf x={120} y={90} r={-120} s={0.8} fill={lc('#8FD3AE')} vein={lc('#E2BD6B')} />
      <MarkLeaf x={160} y={84} r={-50} s={0.8} fill={lc('#8FD3AE')} vein={lc('#E2BD6B')} />
      <MarkLeaf x={142} y={72} r={-95} s={0.7} fill={lc('#8FD3AE')} vein={lc('#E2BD6B')} />
      <MarkLeaf x={128} y={100} r={-170} s={0.55} fill={lc('#E2BD6B')} vein={lc('#F0CF85')} />
      <Circle cx={146} cy={64} r={5} fill={lc('#F7B7C4')} />
      <Circle cx={118} cy={82} r={4} fill={lc('#F2B65A')} />
    </Svg>
  );
}

/**
 * Slide 2: the prayer card over another app, with one tap on ✓. The words are app text drawn over
 * the picture (SVG text does not join Arabic letters).
 */
export function OnbCardArt({ width = 342, title, prayed }: { width?: number; title: string; prayed: string }) {
  const k = width / W;
  return (
    <View style={{ width, height: (width * H) / W }}>
      <Svg width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`} accessible={false}>
        <Rect x={45} y={10} width={110} height={130} rx={16} fill={lc('#0d1f1a')} stroke={lc('rgba(169,181,174,0.3)')} />
        <G opacity={0.7}>
          <Rect x={57} y={22} width={40} height={5} rx={2.5} fill={lc('#33443e')} />
          <Rect x={57} y={32} width={70} height={5} rx={2.5} fill={lc('#33443e')} />
          <Rect x={57} y={42} width={55} height={5} rx={2.5} fill={lc('#33443e')} />
        </G>
        <Rect x={55} y={62} width={90} height={66} rx={12} fill={lc('#163128')} stroke={lc('#F0CF85')} strokeOpacity={0.5} />
        <Rect x={62} y={104} width={76} height={15} rx={7.5} fill={lc('#F0CF85')} />
        <Circle cx={160} cy={30} r={14} fill={lc('#1F4D3B')} />
        <Path d="M154 32a6 6 0 0 1 12 0v3h-12z M158 37h4" stroke={lc('#F0CF85')} strokeWidth={1.6} fill="none" />
      </Svg>
      <AppText
        style={{
          position: 'absolute',
          left: 55 * k,
          width: 90 * k,
          top: 76 * k,
          textAlign: 'center',
          fontFamily: fonts.bold,
          fontSize: 11 * k,
          lineHeight: 18 * k,
          color: lc('#F6F3EA'),
        }}
      >
        {title}
      </AppText>
      <View
        style={{
          position: 'absolute',
          left: 62 * k,
          width: 76 * k,
          top: 104 * k,
          height: 15 * k,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <CheckText
          style={{
            fontFamily: fonts.bold,
            fontSize: 8 * k,
            lineHeight: 13 * k,
          }}
          color={lc('#1A1F18')}
          size={8 * k}
        >
          {prayed}
        </CheckText>
      </View>
    </View>
  );
}

/** Slide 3: Isha (moon) → a blossom → Friday (the mosque). */
export function OnbNightArt({ width = 342 }: { width?: number }) {
  return (
    <Svg width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`} accessible={false}>
      <Path d="M30 120 Q100 20 170 120" fill="none" stroke={lc('#F0CF85')} strokeOpacity={0.4} strokeDasharray="3 5" />
      <Circle cx={45} cy={98} r={14} fill={lc('#1a2e40')} />
      <Path d="M50 92a8 8 0 1 0 0 12 6 6 0 0 1 0-12z" fill={lc('#F0CF85')} />
      <G transform="translate(100 52)">
        <Circle r={16} fill={lc('#163128')} />
        {[0, 72, 144, 216, 288].map((a) => (
          <Ellipse key={a} rx={4} ry={7} fill={lc('#F7B7C4')} transform={`rotate(${a}) translate(0 -7)`} />
        ))}
        <Circle r={3.5} fill={lc('#F0CF85')} />
      </G>
      <G transform="translate(155 98)">
        <Circle r={14} fill={lc('#2a2416')} />
        {/* An open book: «قصص من القرآن» (the Friday mosque was dropped from this slide, owner 2026-12-04). */}
        <Path d="M-8-5c3-1.5 5.5-1.5 8 0.5 2.5-2 5-2 8-0.5v11c-3-1.5-5.5-1.5-8 0.5-2.5-2-5-2-8-0.5z" fill="none" stroke={lc('#F0CF85')} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d="M0-4.5v11" stroke={lc('#F0CF85')} strokeWidth={1.3} />
      </G>
    </Svg>
  );
}

/** The reminders step: a phone with the prayer card, a bell and the night moon. */
export function RemindersArt({ width = 260, title }: { width?: number; title: string }) {
  const k = width / 200;
  return (
    <View style={{ width, height: (width * 120) / 200 }}>
      <Svg width={width} height={(width * 120) / 200} viewBox="0 0 200 120" accessible={false}>
        <Defs>
          <RadialGradient id="ra_g" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={lc('#F0CF85')} stopOpacity={0.3} />
            <Stop offset="1" stopColor={lc('#F0CF85')} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={100} cy={60} rx={80} ry={55} fill="url(#ra_g)" />
        <Rect x={70} y={10} width={60} height={100} rx={12} fill={lc('#0d1f1a')} stroke={lc('rgba(169,181,174,0.35)')} />
        <Rect x={75} y={52} width={50} height={40} rx={8} fill={lc('#163128')} stroke={lc('#F0CF85')} strokeOpacity={0.6} />
        <Rect x={80} y={76} width={40} height={10} rx={5} fill={lc('#F0CF85')} />
        <G transform="translate(150 34)">
          <Circle r={13} fill={lc('#1F4D3B')} />
          <Path d="M-5 3v-4a5 5 0 0 1 10 0v4l2 2h-14zM-2 8h4" stroke={lc('#F0CF85')} strokeWidth={1.4} fill="none" />
        </G>
        <G transform="translate(48 80)">
          <Circle r={12} fill={lc('#2a2416')} />
          <Path d="M-4-4a6 6 0 1 0 0 8 4.6 4.6 0 0 1 0-8z" fill={lc('#F0CF85')} />
        </G>
      </Svg>
      <AppText
        style={{
          position: 'absolute',
          left: 75 * k,
          width: 50 * k,
          top: 56 * k,
          textAlign: 'center',
          fontFamily: fonts.bold,
          fontSize: 7.5 * k,
          lineHeight: 12 * k,
          color: lc('#F6F3EA'),
        }}
      >
        {title}
      </AppText>
    </View>
  );
}
