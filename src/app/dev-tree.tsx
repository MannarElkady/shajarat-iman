import { Redirect } from 'expo-router';
import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { PRAYERS } from '@/features/prayer/types';
import { buildHistory } from '@/features/rewards/history';
import { buildLiving } from '@/features/rewards/living/tree';
import { makeStage, TreeCanvas, useTreeClock, type Moving } from '@/ui/components/living/TreeCanvas';
import { getScheme } from '@/ui/theme';

const date = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
const DAYS = 365;

/** A full year: five prayers a day, with stories, reading, the whole Quran, fasts and azkar: the heaviest tree. */
function yearOfDeeds() {
  return buildHistory({
    records: Array.from({ length: DAYS }, (_, i) => PRAYERS.map((prayer) => ({ date: date(i), prayer, status: 'prayed' as const }))).flat(),
    awake: [...PRAYERS],
    sunnahDone: new Set(Array.from({ length: 20 }, (_, i) => `${date(i * 17)}|sunnah_duha`)),
    blossoms: Array.from({ length: 40 }, (_, i) => ({ id: `blossom:u${Math.floor(i / 3)}:${(i % 3) + 1}`, unitId: `u${Math.floor(i / 3)}`, part: (i % 3) + 1, date: date(i * 4), large: i % 7 === 5 })),
    fruits: [
      ...Array.from({ length: 30 }, (_, i) => ({ id: `juz_${i + 1}`, attachedTo: null, large: false })),
      ...Array.from({ length: 18 }, (_, i) => ({ id: `prayers_${(i + 1) * 100}`, attachedTo: null, large: false })),
      { id: 'khatma_1', attachedTo: null, large: true },
    ],
    petals: Array.from({ length: 60 }, (_, i) => date(i * 6)),
    azkarDone: Array.from({ length: 7 }, (_, i) => [`${date(DAYS - 1 - i)}|morning`, `${date(DAYS - 1 - i)}|evening`]).flat(),
    day: undefined,
    dayKey: date(DAYS),
    now: 0,
    current: null,
    paused: false,
  });
}

function Speed() {
  const { width } = useWindowDimensions();
  const stage = useMemo(() => makeStage(buildLiving(yearOfDeeds())), []);
  const clock = useTreeClock(true);
  const fade = useSharedValue(1);
  const moving = { lean: useSharedValue<Moving['lean']['value']>(null), poses: useSharedValue<Moving['poses']['value']>({}) };
  return (
    <View style={{ flex: 1, justifyContent: 'center', overflow: 'hidden', direction: 'ltr', backgroundColor: getScheme() === 'light' ? '#F1EAD9' : '#071512' }}>
      <TreeCanvas stage={stage} clock={clock} fade={fade} moving={moving} lights width={width} />
    </View>
  );
}

/**
 * Development and speed-test builds only: `shajaratiman://dev-tree` shows the new tree idle with a year of deeds, to
 * measure its frames on a real phone. A release build shows it only when built with `EXPO_PUBLIC_DEV_TREE=1`.
 */
export default function DevTree() {
  if (!__DEV__ && process.env.EXPO_PUBLIC_DEV_TREE !== '1') return <Redirect href="/" />;
  return <Speed />;
}
