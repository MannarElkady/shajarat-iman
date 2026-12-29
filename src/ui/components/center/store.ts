/**
 * The drawer is drawn above the tab bar, outside the Today screen: Today says what it holds, the tabs layout draws it.
 * `centerProgress` (0 closed, 1 open) also lifts Today's tree.
 */
import { makeMutable } from 'react-native-reanimated';
import { create } from 'zustand';

import type { SceneKind } from '@/features/rewards/living/scenes';
import type { TodayAction } from '@/ui/components/TodayCard';

export type CenterCard = {
  /** Which card: its drawing, its sky and its place in the drawer. */
  kind: SceneKind;
  title: string;
  /** Words quoted at length (the day's hadith), cut after a few lines. */
  text?: string;
  sub?: string;
  /** Tapping the card opens this. */
  onPress?: () => void;
  /** ✕ puts the card away. */
  onClose?: () => void;
  closeLabel?: string;
  /** Its answers, the gold one first. */
  acts?: TodayAction[];
  /** A small line under the answers. */
  foot?: string;
};

export type CenterContent = { cards: CenterCard[] };

export const centerProgress = makeMutable(0);

export const useCenterStore = create<{ content: CenterContent | null; set: (content: CenterContent | null) => void }>((set) => ({
  content: null,
  set: (content) => set({ content }),
}));
