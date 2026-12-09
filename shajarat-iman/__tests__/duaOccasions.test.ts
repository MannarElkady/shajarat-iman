jest.mock('@/db/settingsRepo', () => ({ getSetting: jest.fn((_k: string, f: unknown) => f), setSetting: jest.fn() }));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-sqlite', () => ({}));

import raw from '../content/dua-occasions.json';
import { getOccasion, itemsOf, LIBRARY_OCCASIONS, OCCASIONS } from '@/features/dua/occasions';
import { splitMatch } from '@/features/hadith/text';

describe('the duas by occasion (ids only, no new text)', () => {
  it('every id in the index resolves to a text the app already has', () => {
    for (const o of raw.occasions as { id: string; prayer?: string[]; heen?: string[] }[]) {
      const found = getOccasion(o.id);
      expect(found).toBeDefined();
      if (!found) continue;
      expect(itemsOf(found).length).toBe((o.prayer?.length ?? 0) + (o.heen?.length ?? 0));
    }
  });
  it('shows only occasions that have something, and the azkar one opens the azkar screen', () => {
    expect(OCCASIONS.length).toBe(raw.occasions.length);
    expect(OCCASIONS[0].azkar).toBe(true);
    for (const o of OCCASIONS.filter((x) => !x.azkar)) expect(itemsOf(o).length).toBeGreaterThan(0);
  });
  it('leaves morning and evening to the azkar card in the library', () => {
    expect(LIBRARY_OCCASIONS.length).toBe(OCCASIONS.length - 1);
    expect(LIBRARY_OCCASIONS.some((o) => o.azkar)).toBe(false);
  });
  it('lights the typed word inside a vowelled title', () => {
    expect(splitMatch('عند السَّفَر دعاء', 'سفر')).toEqual({ before: 'عند ال', match: 'سَّفَر', after: ' دعاء' });
    expect(splitMatch('abc', 'zz').match).toBe('');
  });
  it('has an Arabic and an English name for each', () => {
    for (const o of OCCASIONS) {
      expect(o.ar.length).toBeGreaterThan(0);
      expect(o.en.length).toBeGreaterThan(0);
    }
  });
});
