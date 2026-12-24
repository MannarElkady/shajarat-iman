import cairo11 from './fixtures/aladhan/cairo-2026-11.json';
import cairo12 from './fixtures/aladhan/cairo-2026-12.json';

import { parseCalendar } from '@/features/prayer/aladhan';
import { cachedDays, ensureDays, neededMonths } from '@/features/prayer/cache';
import { ZERO_TUNE } from '@/features/prayer/types';

const mockStore = new Map<string, unknown>();
jest.mock('@/db/settingsRepo', () => ({
  getSetting: (k: string, f: unknown) => (mockStore.has(k) ? mockStore.get(k) : f),
  setSetting: (k: string, v: unknown) => mockStore.set(k, JSON.parse(JSON.stringify(v))),
}));

const s = { lat: 30.0444, lng: 31.2357, method: 5, school: 0 as const, tune: ZERO_TUNE };
const months: Record<string, unknown> = { '2026-11': cairo11, '2026-12': cairo12 };
// Months without a sample answer with no days.
const fetcher = jest.fn(async (_s: unknown, y: number, m: number) => {
  const sample = months[`${y}-${String(m).padStart(2, '0')}`];
  return sample ? parseCalendar(sample as never) : [];
});

beforeEach(() => {
  mockStore.clear();
  fetcher.mockClear();
});

describe('prayer cache', () => {
  it('needs last month, this one and the next two', () => {
    expect(neededMonths(new Date(2026, 10, 15))).toEqual(['2026-10', '2026-11', '2026-12', '2027-01']);
    expect(neededMonths(new Date(2027, 0, 31))).toEqual(['2026-12', '2027-01', '2027-02', '2027-03']);
  });

  it('a later month that fails is not reported and the rest is kept', async () => {
    const partly = jest.fn(async (x: unknown, y: number, m: number) => {
      if (m === 1) throw new Error('offline');
      return fetcher(x, y, m);
    });
    const r = await ensureDays(s, new Date(2026, 10, 15), partly);
    expect(r.failed).toBe(false);
    expect(r.days).toHaveLength(61);
  });

  it('fetches missing months once, then serves from the cache', async () => {
    const now = new Date(2026, 10, 29, 12);
    const first = await ensureDays(s, now, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(first.days).toHaveLength(61);
    const second = await ensureDays(s, now, fetcher);
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(second.days).toHaveLength(61);
  });

  it('keeps cached days when a fetch fails (outage)', async () => {
    // November and December are saved; January was never fetched.
    await ensureDays(s, new Date(2026, 10, 15), async (x, y, m) => {
      if (m === 1) throw new Error('offline');
      return fetcher(x, y, m);
    });
    const failing = jest.fn(async () => {
      throw new Error('offline');
    });
    const r = await ensureDays(s, new Date(2027, 0, 15), failing);
    expect(r.failed).toBe(true);
    expect(r.days).toHaveLength(31);
  });

  it('adds the minute adjustments on the phone, with no new fetch', async () => {
    const now = new Date(2026, 10, 15);
    const plain = (await ensureDays(s, now, fetcher)).days;
    fetcher.mockClear();
    const tuned = (await ensureDays({ ...s, tune: { ...ZERO_TUNE, fajr: 2, isha: -3 } }, now, fetcher)).days;
    expect(fetcher).not.toHaveBeenCalled();
    expect(tuned[0].fajr - plain[0].fajr).toBe(120_000);
    expect(tuned[0].isha - plain[0].isha).toBe(-180_000);
    expect(tuned[0].dhuhr).toBe(plain[0].dhuhr);
    expect(tuned[0].sunrise).toBe(plain[0].sunrise);
  });

  it('keeps the old times when new settings cannot be fetched', async () => {
    const now = new Date(2026, 10, 15);
    const before = (await ensureDays(s, now, fetcher)).days;
    const failing = async () => {
      throw new Error('offline');
    };
    expect((await ensureDays({ ...s, method: 3 }, now, failing)).failed).toBe(true);
    expect(cachedDays(s)).toEqual(before);
  });

  it('reads times saved by the version that kept the adjustments inside them', async () => {
    const now = new Date(2026, 10, 15);
    const plain = (await ensureDays(s, now, fetcher)).days;
    const tune = { ...ZERO_TUNE, fajr: 5 };
    const old = plain.map((d) => ({ ...d, fajr: d.fajr + 300_000 }));
    mockStore.set('prayerCache', { key: JSON.stringify(['30.0444', '31.2357', 5, 0, tune]), months: { '2026-11': old } });
    expect(cachedDays({ ...s, tune })).toEqual(old);
    expect(cachedDays(s)[0].fajr).toBe(plain[0].fajr);
  });

  it('refetches when the settings change', async () => {
    await ensureDays(s, new Date(2026, 10, 15), fetcher);
    await ensureDays({ ...s, method: 3 }, new Date(2026, 10, 15), fetcher);
    expect(fetcher).toHaveBeenCalledTimes(8);
  });
});
