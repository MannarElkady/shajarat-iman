import { pluralForm } from '@/lib/plural';

describe('plural forms', () => {
  it('follows the Arabic and English rules', () => {
    expect([0, 1, 2, 3, 4, 10, 11, 14, 100, 103].map((n) => pluralForm(n, 'ar'))).toEqual([
      'zero', 'one', 'two', 'few', 'few', 'few', 'many', 'many', 'other', 'few',
    ]);
    expect([1, 2, 4].map((n) => pluralForm(n, 'en'))).toEqual(['one', 'other', 'other']);
  });
});
