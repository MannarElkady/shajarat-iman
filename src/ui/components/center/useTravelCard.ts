import { useTranslation } from 'react-i18next';

import { distanceKm } from '@/features/location/travel';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { useTravelStore } from '@/state/travelStore';

import type { CenterCard } from './store';

/** «هل أنت في … الآن؟» (design §٤٢): when travel mode finds the phone far from the saved city. Asks before anything changes. */
export function useTravelCard(): Omit<CenterCard, 'kind'> | null {
  const { t } = useTranslation();
  const offer = useTravelStore((s) => s.offer);
  const place = usePrayerStore((s) => s.place);
  const digits = useAppStore((s) => s.digits);
  if (!offer) return null;
  const km = place ? Math.round(distanceKm(place, offer)) : 0;
  const city = offer.name || t('travel.newPlace');
  return {
    title: t('travel.ask', { city }),
    sub: t('travel.askSub', { km: localizeDigits(km, digits), from: place?.name || t('travel.home') }),
    acts: [
      { label: t('travel.update'), onPress: () => void useTravelStore.getState().accept() },
      { label: t('travel.stay', { city: place?.name || t('travel.home') }), onPress: () => useTravelStore.getState().dismiss() },
    ],
  };
}
