import i18n from 'i18next';

// Cards read settings through the database; the texts under test do not need it.
jest.mock('@/db/settingsRepo', () => ({ getSetting: (_k: string, d: unknown) => d, setSetting: () => undefined }));
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-sqlite', () => ({ openDatabaseSync: () => ({}) }));

import { WUDU } from '@/features/habit/duas';
import ar from '@/i18n/ar.json';
import en from '@/i18n/en.json';
import { cardTexts } from '@/notifications/cards';
import { toAzkarEntry } from '@/notifications/azkar';
import type { PlannedCard } from '@/notifications/schedule';

const card = (kind: PlannedCard['kind']): PlannedCard => ({ id: `x|${kind}`, key: '2026-12-08|dhuhr', date: '2026-12-08', prayer: 'dhuhr', kind, atMs: 1, windowEndMs: 2 });
const ctx = (lang: 'ar' | 'en') => ({ lang, digits: lang === 'ar' ? ('arab' as const) : ('latn' as const) });

beforeAll(async () => {
  await i18n.init({ lng: 'ar', resources: { ar: { translation: ar }, en: { translation: en } }, interpolation: { escapeValue: false } });
});

describe('prayer card texts (D151)', () => {
  it.each(['adhan', 'reask', 'followup', 'anchor'] as const)('the %s card carries «دعاء الوضوء»', (kind) => {
    const s = cardTexts(card(kind), { ...ctx('ar'), anchors: [{ prayer: 'dhuhr', time: '13:00', cue: 'after_lunch' } as never] });
    expect(s.wuduTitle).toBe('دعاء الوضوء');
    expect(s.wuduText).toBe(WUDU.ar);
    expect(s.wuduMeta).toContain('مسلم ٢٣٤');
  });

  it('the adhan card has the new labels, and the old ones stay for the other cards', () => {
    const s = cardTexts(card('adhan'), ctx('ar'));
    expect(s.prayNow).toBe('سأصلي الآن');
    expect(s.laterAdhan).toBe('سأصلي لاحقًا');
    expect(s.prayed).toBe('✓ صليت');
    expect(s.later).toBe('سأصلي الآن');
  });

  it('English labels and dua', () => {
    const s = cardTexts(card('adhan'), ctx('en'));
    expect(s.prayNow).toBe("I'll pray now");
    expect(s.laterAdhan).toBe("I'll pray later");
    expect(s.wuduText).toBe(WUDU.en);
  });

  it('the azkar cards do not carry the wudu dua (owner, 2026-12-08)', () => {
    const e = toAzkarEntry({ id: 'x', key: '2026-12-08|azkar_morning', date: '2026-12-08', time: 'morning', atMs: 1, windowEndMs: 2 }, { lang: 'ar', sound: 'silent' });
    expect(e.s.wuduText).toBeUndefined();
    const items = JSON.parse(e.s.items) as { n: number }[];
    expect(items.every((i) => i.n >= 1)).toBe(true);
    expect(items.some((i) => i.n === 100)).toBe(true);
  });
});
