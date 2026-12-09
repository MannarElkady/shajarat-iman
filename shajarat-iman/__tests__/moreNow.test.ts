import { azkarNow, azkarTimeOf, kahfNow } from '@/features/more/now';

describe('what lights up on «البستان»', () => {
  it('knows the list of the moment', () => {
    expect(azkarTimeOf(8)).toBe('morning');
    expect(azkarTimeOf(13)).toBeNull();
    expect(azkarTimeOf(17)).toBe('evening');
  });
  it('lights the azkar card only while that list has items left', () => {
    expect(azkarNow(8, { morning: 5, evening: 0 })).toBe('morning');
    expect(azkarNow(8, { morning: 0, evening: 10 })).toBeNull();
    expect(azkarNow(17, { morning: 5, evening: 10 })).toBe('evening');
    expect(azkarNow(13, { morning: 5, evening: 10 })).toBeNull();
  });
  it('offers al-Kahf on Friday daytime', () => {
    expect(kahfNow(10, 5)).toBe(true);
    expect(kahfNow(19, 5)).toBe(false);
    expect(kahfNow(10, 2)).toBe(false);
  });
});
