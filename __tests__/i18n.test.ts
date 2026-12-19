import i18n from 'i18next';

import ar from '@/i18n/ar.json';
import en from '@/i18n/en.json';

function keys(obj: unknown, prefix = ''): string[] {
  if (Array.isArray(obj)) return [`${prefix}[${obj.length}]`];
  if (obj && typeof obj === 'object') {
    return Object.entries(obj).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

describe('i18n', () => {
  it('has the same keys in Arabic and English', () => {
    const plural = /_(zero|one|two|few|many|other)$/;
    const base = (list: string[]) => [...new Set(list.map((k) => k.replace(plural, '')))].sort();
    expect(base(keys(ar))).toEqual(base(keys(en)));
  });

  it('calls the break «أيام العذر» · "Excused days" (D169), and keeps «استراحة العمل»', () => {
    expect(ar.myPlan.pause).toBe('أيام العذر');
    expect(en.myPlan.pause).toBe('Excused days');
    for (const s of [ar.myPlan.pause, ar.today.paused, ar.pauseAsk.title, ar.pauseAsk.channel, ar.pauseAsk.history]) expect(s).not.toMatch(/استراح/);
    for (const s of [en.today.paused, en.pauseAsk.title, en.pauseAsk.channel, en.pauseAsk.history]) expect(s).not.toMatch(/break|pause/i);
    expect(ar.excused.title).toBe('أيام العذر');
    expect(ar.cue.work).toBe('استراحة العمل');
  });

  it('uses Arabic plural forms', async () => {
    const t = await i18n.createInstance().init({
      lng: 'ar',
      resources: { ar: { translation: ar }, en: { translation: en } },
      interpolation: { escapeValue: false },
    });
    expect(t('quran.ayat', { count: 0, n: 0 })).toBe('لا آيات');
    expect(t('quran.ayat', { count: 1, n: 1 })).toBe('آية واحدة');
    expect(t('quran.ayat', { count: 2, n: 2 })).toBe('آيتان');
    expect(t('quran.ayat', { count: 3, n: '٣' })).toBe('٣ آيات');
    expect(t('quran.ayat', { count: 5, n: '٥' })).toBe('٥ آيات');
    expect(t('quran.ayat', { count: 11, n: '١١' })).toBe('١١ آية');
    expect(t('quran.ayat', { count: 100, n: '١٠٠' })).toBe('١٠٠ آية');
  });
});
