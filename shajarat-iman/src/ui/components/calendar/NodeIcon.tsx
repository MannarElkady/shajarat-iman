import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';

import type { TimelineIcon } from '@/features/calendar/events';
import { colors } from '@/ui/theme';

/** The little icon of a calendar line (a star, a leaf, a crescent or a lantern). */
export const NodeIcon = memo(function NodeIcon({ icon, size = 13 }: { icon: TimelineIcon; size?: number }) {
  const c = icon === 'leaf' ? colors.leafLight : colors.gold;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {icon === 'star' ? <Path d="M12 3l2.3 5.6 6 .5-4.6 3.9 1.4 5.9L12 15.8 6.9 18.9l1.4-5.9L3.7 9.1l6-.5z" fill={c} /> : null}
      {icon === 'leaf' ? <Path d="M4 20C4 10 10 4 20 4c0 10-6 16-16 16z" fill={c} /> : null}
      {icon === 'moon' ? <Path d="M20 13.5A8 8 0 1 1 10.5 4a6.3 6.3 0 0 0 9.5 9.5z" fill={c} /> : null}
      {icon === 'lantern' ? <Path d="M12 2v3M8 5h8l1 4v7l-2 3H9l-2-3V9zM10 9.5h4M10 13h4" fill="none" stroke={c} strokeWidth={1.7} strokeLinecap="round" /> : null}
    </Svg>
  );
});
