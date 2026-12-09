jest.mock('@/db/settingsRepo', () => ({ getSetting: jest.fn((_k: string, f: unknown) => f), setSetting: jest.fn() }));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-sqlite', () => ({}));

import { distanceKm, DISMISS_MS, isAway, shouldOffer, TRAVEL_KM } from '@/features/location/travel';

const cairo = { lat: 30.0444, lng: 31.2357 };
const alex = { lat: 31.2001, lng: 29.9187 };
const giza = { lat: 30.0131, lng: 31.2089 };

describe('travel mode', () => {
  it('measures distances', () => {
    expect(distanceKm(cairo, alex)).toBeGreaterThan(170);
    expect(distanceKm(cairo, alex)).toBeLessThan(190);
    expect(distanceKm(cairo, cairo)).toBe(0);
  });
  it('offers a change only from 80 km away', () => {
    expect(TRAVEL_KM).toBe(80);
    expect(shouldOffer(cairo, giza, null, 0)).toBe(false);
    expect(shouldOffer(cairo, alex, null, 0)).toBe(true);
    expect(shouldOffer(null, alex, null, 0)).toBe(true);
  });
  it('does not ask again right after a «no» for the same place, but does later or elsewhere', () => {
    const no = { ...alex, at: 1000 };
    expect(shouldOffer(cairo, alex, no, 1000 + 3600_000)).toBe(false);
    expect(shouldOffer(cairo, alex, no, 1000 + DISMISS_MS + 1)).toBe(true);
    expect(shouldOffer(cairo, { lat: 25.3, lng: 32.55 }, no, 2000)).toBe(true); // Luxor
  });
  it('knows when the saved city is not the main one', () => {
    const t = { on: true, home: { name: 'Cairo', detail: '', cc: 'EG', ...cairo }, dismissed: null };
    expect(isAway(t, alex)).toBe(true);
    expect(isAway(t, giza)).toBe(false);
    expect(isAway({ ...t, home: null }, alex)).toBe(false);
  });
});
