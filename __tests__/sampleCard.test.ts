jest.mock('@/db/settingsRepo', () => ({ getSetting: jest.fn((_k: string, f: unknown) => f), setSetting: jest.fn() }));
jest.mock('@/features/hadith/heen', () => ({ getHadith: jest.fn(async () => ({ x: 'نص', k: 'متفق عليه', g: 'صحيح', en: { x: 'text', k: 'agreed', g: 'sound' } })) }));
jest.mock('@/features/habit/pause', () => ({ pausePeriods: () => [] }));
jest.mock('@/features/prayer/log', () => ({ trackingStartMs: () => 0 }));

import { CARD_IDS } from '@/features/prayer/cardPrefs';
import { initI18n } from '@/i18n';
import { sampleCard } from '@/notifications/sampleCard';

describe('«show me this card»', () => {
  beforeAll(() => initI18n('ar'));
  const ctx = { lang: 'ar' as const, digits: 'arab' as const };
  it('has one for every card, marked so nothing pressed on it is recorded', async () => {
    const now = new Date('2026-12-10T13:00:00').getTime();
    for (const id of CARD_IDS) {
      const e = await sampleCard(id, ctx, now);
      expect(e).not.toBeNull();
      expect(e!.s.sample).toBe('1');
      expect(e!.key).toBe(`sample|${id}`);
      expect(e!.windowEndMs).toBeGreaterThan(now);
      expect(e!.s.prevKey || '').toBe('');
    }
  });
  it('plays only the first seconds of the adhan, and ends no real excused days', async () => {
    expect((await sampleCard('adhan', ctx))!.s.sound).toBe('short');
    expect((await sampleCard('excused', ctx))!.s.link).toBe('shajaratiman://');
  });
});
