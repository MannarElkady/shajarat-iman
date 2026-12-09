import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { ScreenBackground } from '@/ui/components/ScreenBackground';

/**
 * `shajaratiman://makeup`: where the reminder strip and the notification's «القضاء» lead. It takes in the
 * answers recorded on the cards, then opens Today with the make-up list (nothing is recorded here).
 */
export default function MakeUpRoute() {
  const router = useRouter();
  useEffect(() => {
    if (!useAppStore.getState().onboarded) {
      router.replace('/');
      return;
    }
    const { days } = usePrayerStore.getState();
    if (days.length) useHabitStore.getState().sync(days);
    useHabitStore.getState().requestQada(-1);
    router.dismissTo('/');
  }, [router]);
  return <ScreenBackground>{null}</ScreenBackground>;
}
