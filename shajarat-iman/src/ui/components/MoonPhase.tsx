import { memo } from 'react';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { moonPhase } from '@/features/calendar/events';
import { colors } from '@/ui/theme';

/** The Moon as it looks on a Hijri day (D149): the lit part of the disc follows the day of the month. */
export const MoonPhase = memo(function MoonPhase({ day, size = 58 }: { day: number; size?: number }) {
  const { lit, waxing } = moonPhase(day);
  const r = 22;
  const rx = r * Math.abs(1 - 2 * lit);
  const sweep = lit < 0.5 ? 0 : 1;
  const d = `M40 ${40 - r}A${r} ${r} 0 0 1 40 ${40 + r}A${rx.toFixed(2)} ${r} 0 0 ${sweep} 40 ${40 - r}Z`;
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80">
      <Defs>
        <RadialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={colors.gold} stopOpacity={0.4} />
          <Stop offset="1" stopColor={colors.gold} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx="40" cy="40" r="38" fill="url(#moonGlow)" />
      <Circle cx="40" cy="40" r={r} fill="rgba(27,45,38,0.95)" stroke={colors.gold} strokeOpacity={0.25} />
      <Path d={d} fill={colors.goldLight} transform={waxing ? undefined : 'translate(80 0) scale(-1 1)'} />
      <Circle cx="64" cy="18" r="1.2" fill="#FFF3C4" />
      <Circle cx="14" cy="60" r="1" fill="#FFF3C4" />
    </Svg>
  );
});
