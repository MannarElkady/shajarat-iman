/** Short localized labels of a story part and of the next story day. */
import i18n from '@/i18n';
import { localizeDigits, type DigitStyle } from '@/lib/digits';
import { pluralForm } from '@/lib/plural';

import type { When } from './journey';
import type { StoryUnit } from './units';

/** «الجزء ٢ من ٧» for a split story, otherwise the number of ayat. */
export function partLabel(unit: StoryUnit, part: number, lang: 'ar' | 'en', digits: DigitStyle): string {
  const t = i18n.getFixedT(lang);
  const n = (x: number) => localizeDigits(x, digits);
  if (unit.parts.length > 1) return t('story.part', { n: n(part), total: n(unit.parts.length) });
  const [from, to] = unit.parts[part - 1];
  const count = to - from + 1;
  return t(`quran.ayat_${pluralForm(count, lang)}`, { n: n(count) });
}

/** «غدًا بعد العشاء» / «العطلة القادمة بعد العشاء» / «الأحد بعد العشاء». */
export function whenLabel(when: When, lang: 'ar' | 'en'): string {
  const t = i18n.getFixedT(lang);
  if (when.kind === 'tomorrow') return t('story.whenTomorrow');
  if (when.kind === 'weekend') return t('story.whenWeekend');
  const names = t('date.weekdays', { returnObjects: true }) as string[];
  return t('story.whenDay', { day: names[when.day] });
}
