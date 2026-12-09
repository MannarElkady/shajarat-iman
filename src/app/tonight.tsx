import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { useStoryStore } from '@/state/storyStore';
import { ScreenBackground } from '@/ui/components/ScreenBackground';

/**
 * `shajaratiman://tonight`: where «اقرأ الآن», «اقضِ الآن» and the reminder lead. It first takes in
 * the answers recorded on the cards, then goes to the reader, the make-up sheet or the Journey.
 */
export default function TonightRoute() {
  const router = useRouter();
  useEffect(() => {
    if (!useAppStore.getState().onboarded) {
      router.replace('/');
      return;
    }
    const { days } = usePrayerStore.getState();
    if (days.length) useHabitStore.getState().sync(days);
    useStoryStore.getState().refresh(days);
    const tonight = useStoryStore.getState().tonight;
    if (tonight?.kind === 'open') {
      router.replace({
        pathname: '/reader/[unitId]/[part]',
        params: { unitId: tonight.unit.id, part: String(tonight.part) },
      });
    } else if (tonight?.kind === 'gated') {
      const { qada, requestQada } = useHabitStore.getState();
      const open = qada.find((q) => q.date === tonight.day && tonight.missing.some((m) => m.prayer === q.prayer));
      if (open) requestQada(open.id);
      // Back to the tabs that are already there (a replace would stack a second copy of them).
      router.dismissTo('/');
    } else {
      router.dismissTo('/journey');
    }
  }, [router]);
  return <ScreenBackground>{null}</ScreenBackground>;
}
