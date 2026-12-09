import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { loadAnchors } from '@/features/habit/planRepo';
import { getJumuahTime } from '@/features/prayer/jumuahRepo';
import type { Prayer } from '@/features/prayer/types';
import { localDayKey } from '@/lib/dates';
import { previewCard } from '@/notifications/cards';
import { toAzkarEntry, toTasbeehEntry } from '@/notifications/azkar';
import { PrayerOverlay } from '../../modules/prayer-overlay';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { cardStoryFor } from '@/state/storyStore';
import { useSoundStore } from '@/state/soundStore';

let devTimer: ReturnType<typeof setInterval> | null = null;

/**
 * Development only: `shajaratiman://dev-card?kind=adhan&prayer=asr` shows that prayer card now,
 * for screenshots against the D mockups (`&comeback=1` forces the comeback variant; unlocked
 * sunnah add their chips). Does nothing in release builds.
 */
export default function DevCard() {
  const {
    kind = 'adhan',
    prayer = 'asr',
    comeback,
    miss,
  } = useLocalSearchParams<{
    kind?: 'adhan' | 'reask' | 'followup' | 'anchor' | 'azkar' | 'tasbeeh';
    prayer?: Prayer;
    comeback?: string;
    /** miss=asr,fajr: show the make-up strip for those prayers (today's date, yesterday for fajr). */
    miss?: string;
  }>();
  const { language, digits } = useAppStore();
  const sunnah = useHabitStore((s) => s.sunnahUnlocked);
  useEffect(() => {
    if (__DEV__ && (kind === 'azkar' || kind === 'tasbeeh')) {
      // azkar: prayer=fajr → morning, anything else → evening. tasbeeh: shows a phrase now.
      const now = Date.now();
      const date = localDayKey(new Date());
      if (kind === 'azkar') {
        const time = prayer === 'fajr' ? 'morning' : 'evening';
        const e = toAzkarEntry(
          { id: 'preview|azkar', key: `${date}|azkar_${time}`, date, time, atMs: now, windowEndMs: now + 3_600_000 },
          { lang: language, sound: 'silent' },
        );
        PrayerOverlay.preview({ ...e, s: { ...e.s, theme: 'system' } });
      } else {
        // The whisper lasts 10 s: repeat every 14 s so a screenshot can catch it.
        const fire = () => {
          const t = Date.now();
          const e = toTasbeehEntry(
            { id: 'preview|tasbeeh', key: `${date}|tasbeeh|0000`, date, atMs: t, windowEndMs: t + 600_000, phraseId: 't5' },
            { lang: language },
          );
          PrayerOverlay.preview({ ...e, s: { ...e.s, theme: 'system' } });
        };
        fire();
        // The route redirects at once (it unmounts), so the timer lives outside the component.
        if (!devTimer) devTimer = setInterval(fire, 14_000);
      }
    } else if (__DEV__) {
      previewCard(
        prayer,
        kind as 'adhan' | 'reask' | 'followup' | 'anchor',
        localDayKey(new Date()),
        {
          lang: language,
          digits,
          sound: useSoundStore.getState(),
          anchors: loadAnchors(),
          jumuahTime: getJumuahTime(),
          sunnah,
          story: cardStoryFor(usePrayerStore.getState().days, language, digits),
          missed: () => (miss ? miss.split(',').map((p) => `${localDayKey(new Date())}|${p}`) : []),
        },
        comeback === '1',
      );
    }
  }, [kind, prayer, comeback, miss, language, digits, sunnah]);
  return <Redirect href="/" />;
}
