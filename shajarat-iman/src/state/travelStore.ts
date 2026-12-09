import * as Location from 'expo-location';
import { create } from 'zustand';

import { DEFAULT_TRAVEL, getTravel, setTravel, shouldOffer, type TravelSettings } from '@/features/location/travel';
import { reversePlace, type Place } from '@/features/location/nominatim';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';

type TravelState = {
  settings: TravelSettings;
  /** The city the phone is in now, when it is far from the saved one and the person has not said no. */
  offer: Place | null;
  /** Reads the saved switch. Called once the database is ready (the settings table does not exist before the migrations ran). */
  hydrate: () => void;
  setOn: (on: boolean) => Promise<boolean>;
  /** Looks once at the phone's place (a recent fix, never a background watch). Called when the app opens. */
  check: () => Promise<void>;
  accept: () => Promise<void>;
  dismiss: () => void;
  goHome: () => Promise<void>;
};

let lastCheck = 0;
const withTimeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

export const useTravelStore = create<TravelState>((set, get) => ({
  // Not read here: this module loads before the migrations, and on a fresh install the table is not there yet.
  settings: DEFAULT_TRAVEL,
  offer: null,

  hydrate: () => set({ settings: getTravel() }),

  setOn: async (on) => {
    if (on) {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return false;
    }
    const settings = { ...getTravel(), on };
    setTravel(settings);
    set({ settings, offer: on ? get().offer : null });
    if (on) void get().check();
    return true;
  },

  check: async () => {
    const { settings } = get();
    if (!settings.on || Date.now() - lastCheck < 10 * 60_000) return;
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted) return;
      lastCheck = Date.now();
      const pos = (await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 })) ?? (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }), 8000));
      const fix = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const place = usePrayerStore.getState().place;
      if (!shouldOffer(place, fix, settings.dismissed, Date.now())) {
        set({ offer: null });
        return;
      }
      const lang = useAppStore.getState().language;
      const named = await reversePlace(fix.lat, fix.lng, lang).catch(() => ({ name: '', detail: '', cc: place?.cc ?? '', ...fix }) as Place);
      set({ offer: named });
    } catch {
      /* no fix: nothing is offered */
    }
  },

  accept: async () => {
    const { offer } = get();
    if (!offer) return;
    const place = usePrayerStore.getState().place;
    const settings = { ...getTravel(), home: getTravel().home ?? place, dismissed: null };
    setTravel(settings);
    set({ settings, offer: null });
    await usePrayerStore.getState().setPlace(offer);
  },

  dismiss: () => {
    const { offer } = get();
    if (!offer) return;
    const settings = { ...getTravel(), dismissed: { lat: offer.lat, lng: offer.lng, at: Date.now() } };
    setTravel(settings);
    set({ settings, offer: null });
  },

  goHome: async () => {
    const { home } = getTravel();
    if (!home) return;
    const settings = { ...getTravel(), home: null, dismissed: null };
    setTravel(settings);
    set({ settings, offer: null });
    await usePrayerStore.getState().setPlace(home);
  },
}));
