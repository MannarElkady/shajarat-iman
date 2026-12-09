// Generated from the LocationArt illustration of the D mockups (svg2rn.py). Do not edit by hand.
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop, Use } from 'react-native-svg';
import { lc } from '@/ui/theme';

export function LocationArt({ width = 342 }: { width?: number }) {
  return (
    <Svg width={width} height={(width * 250) / 342} viewBox="0 0 342 250" accessible={false}>
      <Defs>
        <RadialGradient id="la_glow0" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={lc('#F0CF85')} stopOpacity="1" />
          <Stop offset="0.58" stopColor={lc('#F0CF85')} stopOpacity="0.8" />
          <Stop offset="1" stopColor={lc('#F0CF85')} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Defs>
        <Path id="la_o2l" d="M0,0 C6,-9 18,-10 26,0 C18,10 6,9 0,0 Z" />
      </Defs>
      <Ellipse cx="171" cy="125" rx="120" ry="80" fill="none" stroke={lc('#F0CF85')} strokeOpacity="0.35" strokeDasharray="2 7" />
      <Circle cx="171" cy="118" r="70" fill="url(#la_glow0)" opacity="0.22" />
      <Path
        d="M171,64 C146,64 128,82 128,106 C128,138 171,172 171,172 C171,172 214,138 214,106 C214,82 196,64 171,64 Z"
        fill={lc('#1E3A30')}
        stroke={lc('#F0CF85')}
        strokeWidth="2"
      />
      <Circle cx="171" cy="106" r="14" fill={lc('#F0CF85')} />
      <G fill={lc('#3E8A66')}>
        <Use href="#la_o2l" transform="translate(70 140) rotate(-30)" />
        <Use href="#la_o2l" transform="translate(266 150) rotate(200)" />
        <Use href="#la_o2l" transform="translate(92 70) rotate(20)" />
      </G>
      <G fill={lc('#8FD3AE')}>
        <Use href="#la_o2l" transform="translate(240 70) rotate(150)" />
        <Use href="#la_o2l" transform="translate(54 110) rotate(-10)" />
      </G>
      <G fill={lc('#FFE7A8')}>
        <Circle cx="291" cy="125" r="3" />
        <Circle cx="51" cy="125" r="2.4" />
        <Circle cx="171" cy="45" r="2.6" />
        <Circle cx="171" cy="205" r="2.4" />
      </G>
    </Svg>
  );
}
