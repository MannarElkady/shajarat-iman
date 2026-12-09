// A fresh install has no tables until the migrations ran, and every screen module is loaded before that.
// Importing a store must therefore never mockRead the database (the Play internal-testing build froze on the splash).
const mockRead = jest.fn((..._a: unknown[]) => {
  throw new Error('no such table: settings');
});
jest.mock('@/db/settingsRepo', () => ({ getSetting: (...a: unknown[]) => mockRead(...a), setSetting: jest.fn() }));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-sqlite', () => ({}));
jest.mock('expo-location', () => ({}));
jest.mock('@/state/prayerStore', () => ({ usePrayerStore: { getState: () => ({}) } }));
jest.mock('@/state/appStore', () => ({ useAppStore: { getState: () => ({}) } }));

import { DEFAULT_TRAVEL } from '@/features/location/travel';

describe('stores load before the database exists', () => {
  it('the travel store starts from defaults and reads the saved switch only in hydrate()', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useTravelStore } = require('@/state/travelStore');
    expect(mockRead).not.toHaveBeenCalled();
    expect(useTravelStore.getState().settings).toEqual(DEFAULT_TRAVEL);
    expect(() => useTravelStore.getState().hydrate()).toThrow(); // hydrate is the (guarded-by-migrations) place that reads
    expect(mockRead).toHaveBeenCalled();
  });
});
