/**
 * The drawer is drawn above the tab bar, outside the Today screen: Today says what it holds, the tabs layout draws it.
 * `centerProgress` (0 closed, 1 open) also lifts Today's tree.
 */
import { makeMutable } from 'react-native-reanimated';
import { create } from 'zustand';

import type { TodayCardProps } from '@/ui/components/TodayCard';

export type CenterCard = TodayCardProps & {
  key: string;
  /** Tapping its row opens this; without it the row becomes the large card, with its answers. */
  open?: () => void;
  rose?: boolean;
};

export type CenterTile = {
  key: string;
  title: string;
  sub?: string;
  /** The hadith's words: a text tile instead of a sun. */
  text?: string;
  onOpen: () => void;
  onRemove: () => void;
};

export type CenterContent = { cards: CenterCard[]; tiles: CenterTile[] };

export const centerProgress = makeMutable(0);

export const useCenterStore = create<{ content: CenterContent | null; set: (content: CenterContent | null) => void }>((set) => ({
  content: null,
  set: (content) => set({ content }),
}));
