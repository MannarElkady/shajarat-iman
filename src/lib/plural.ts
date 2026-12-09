/**
 * Which plural form a count takes (pure). The device did not apply the Arabic forms through
 * i18next («٤ مرة» instead of «٤ مرات»), so the key suffix is chosen here.
 */
export type PluralForm = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export function pluralForm(n: number, lang: 'ar' | 'en'): PluralForm {
  if (lang === 'en') return n === 1 ? 'one' : 'other';
  if (n === 0) return 'zero';
  if (n === 1) return 'one';
  if (n === 2) return 'two';
  const rest = n % 100;
  if (rest >= 3 && rest <= 10) return 'few';
  return rest >= 11 ? 'many' : 'other';
}
