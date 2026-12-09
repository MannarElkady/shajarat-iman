import cairo11 from './fixtures/aladhan/cairo-2026-11.json';
import cairo12 from './fixtures/aladhan/cairo-2026-12.json';

import { parseCalendar } from '@/features/prayer/aladhan';
import { ensureDays, neededMonths } from '@/features/prayer/cache';
import { ZERO_TUNE } from '@/features/prayer/types';

const mockStore = new Map<string, unknown>();
jest.mock('@/db/settingsRepo', () => ({
  getSetting: (k: string, f: unknown) => (mockStore.has(k) ? mockStore.get(k) : f),
  setSetting: (k: string, v: unknown) => mockStore.set(k, JSON.parse(JSON.stringify(v))),
}));

const s = { lat: 30.0444, lng: 31.2357, method: 5, school: 0 as const, tune: ZERO_TUNE };
const months: Record<string, unknown> = { '2026-11': cairo11, '2026-12': cairo12 };
const fetcher = jest.fn(async (_s: unknown, y: number, m: number) =>
  parseCalendar(months[`${y}-${String(m).padStart(2, '0')}`] as never),
);

beforeEach(() => {
  mockStore.clear();
  fetcher.mockClear();
});

describe('prayer cache', () => {
  it('needs yesterday, today and 3 days ahead', () => {
    expect(neededMonths(new Date(2026, 10, 15))).toEqual(['2026-11']);
    expect(neededMonths(new Date(2026, 10, 29))).toEqual(['2026-11', '2026-12']);
    expect(neededMonths(new Date(2026, 11, 1))).toEqual(['2026-11', '2026-12']);
  });

  it('fetches missing months once, then serves from the cache', async () => {
    const now = new Date(2026, 10, 29, 12);
    const first = await ensureDays(s, now, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(first.days).toHaveLength(61);
    const second = await ensureDays(s, now, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(second.days).toHaveLength(61);
  });

  it('keeps cached days when a fetch fails (outage)', async () => {
    await ensureDays(s, new Date(2026, 10, 15), fetcher);
    const failing = jest.fn(async () => {
      throw new Error('offline');
    });
    const r = await ensureDays(s, new Date(2026, 10, 29), failing);
    expect(r.failed).toBe(true);
    expect(r.days).toHaveLength(30);
  });

  it('refetches when the settings change', async () => {
    await ensureDays(s, new Date(2026, 10, 15), fetcher);
    await ensureDays({ ...s, method: 3 }, new Date(2026, 10, 15), fetcher);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
