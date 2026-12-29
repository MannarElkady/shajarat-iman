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

/** The ring and the tree at the design size: from the top of the scene to where the goal line starts. */
export const SCENE_HEIGHT = 528;
/** Below the story card: the tab bar, the drawer's handle and air. */
const FIT_FOOT = 108;
/** The smallest the scene gets before the page scrolls, so a prayer name stays easy to tap. */
export const MIN_FIT = 0.72;
/** The goal line and the story card, until they have been measured. */
export const LOW_GUESS = 104;

/**
 * Today on a phone held upright (design «بطاقة خاصة لكل شيء»): the ring and the tree take the height the words leave, so
 * the page does not scroll. A tall phone grows them a little, as far as the width lets; only a very small screen, a split
 * one or very large text is left with a page taller than the screen. `low` is the height of the words under the scene.
 */
export function fitToday({ width, height, top, bottom, low }: { width: number; height: number; top: number; bottom: number; low: number }) {
  const room = height - top - bottom - low - FIT_FOOT;
  const scale = Math.max(MIN_FIT, Math.min(room / SCENE_HEIGHT, width / 375));
  const spare = Math.max(0, room - SCENE_HEIGHT * scale);
  const sceneTop = top + spare * 0.45;
  const lowTop = sceneTop + SCENE_HEIGHT * scale + spare * 0.3;
  const contentHeight = Math.max(height, Math.ceil(lowTop + low + FIT_FOOT + bottom));
  return { scale, sceneTop, lowTop, contentHeight };
}
