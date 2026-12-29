/**
 * The tab bar with its crown (design «ما ينتظرك», «قوس واحد طويل»): while Today holds the drawer, the bar and the arch
 * over its middle are one outline, so nothing divides them. Drawn behind the tabs; the drawer's handle sits in the arch.
 */
import Svg, { Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { lc } from '@/ui/theme';

/** The room above the bar for the arch and its tip. */
const RISE = 42;

/** The outline round a bar `w` wide and `h` high: a capsule whose top rises in one long arch. y 0 is the bar's top. */
export function crownPath(w: number, h: number): string {
  const r = h / 2;
  const x = w / 2;
  // Half the arch at its foot; a narrower bar gets a narrower arch.
  const k = Math.min(1, (x - r) / 118);
  const at = (dx: number) => x + dx * k;
  return (
    `M${r} 0H${at(-118)}C${at(-82)} 0 ${at(-84)} -30 ${at(-46)} -30H${at(-22)}C${at(-10)} -30 ${at(-4)} -33 ${x} -39` +
    `C${at(4)} -33 ${at(10)} -30 ${at(22)} -30H${at(46)}C${at(84)} -30 ${at(82)} 0 ${at(118)} 0` +
    `H${w - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 ${r} 0Z`
  );
}

/** `hot`: something inside is for right now, and the arch glows gold. */
export function Crown({ width, height, hot = false }: { width: number; height: number; hot?: boolean }) {
  // The line runs on the middle of the capsule's own border.
  const d = crownPath(width - 1, height - 1);
  const gold = lc('#F0CF85');
  return (
    <Svg width={width} height={height + RISE} viewBox={`-0.5 ${-RISE - 0.5} ${width} ${height + RISE}`} pointerEvents="none">
      <Defs>
        <LinearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gold} stopOpacity={0.85} />
          <Stop offset="0.55" stopColor={gold} stopOpacity={0.32} />
          <Stop offset="1" stopColor={gold} stopOpacity={0.22} />
        </LinearGradient>
        <RadialGradient id="glow" cx="50%" cy="0%" r="60%">
          <Stop offset="0" stopColor={gold} stopOpacity={0.16} />
          <Stop offset="1" stopColor={gold} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {hot ? <Path d={d} fill="none" stroke={gold} strokeOpacity={0.22} strokeWidth={9} /> : null}
      {hot ? <Path d={d} fill="none" stroke={gold} strokeOpacity={0.35} strokeWidth={5} /> : null}
      <Path d={d} fill={lc('#12221C')} stroke={hot ? gold : 'url(#edge)'} strokeWidth={hot ? 1.8 : 1.3} />
      <Path d={d} fill="url(#glow)" />
    </Svg>
  );
}

export { RISE };
