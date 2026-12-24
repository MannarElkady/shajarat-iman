import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Today sideways (approved design): the ring and the tree on the start side, the date, the goal line, the cards and the
 * tab bar in a column on the end side. `column` is that column's width and `edge` its distance from the screen's edge.
 */
export function useTodaySides(): { side: boolean; column: number; edge: number } {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return {
    side: width > height,
    column: Math.min(404, Math.round(width * 0.46)),
    edge: Math.max(16, insets.left, insets.right),
  };
}

/** Room the tab bar takes at the bottom of the side column. */
export const TAB_BAR_HEIGHT = 58;
