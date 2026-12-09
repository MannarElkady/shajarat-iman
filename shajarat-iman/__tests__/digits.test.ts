import { defaultDigitsFor, formatCountdown, localizeDigits } from '@/lib/digits';

describe('digits', () => {
  it('defaults to Arabic-Indic for Arabic and Western for English', () => {
    expect(defaultDigitsFor('ar')).toBe('arab');
    expect(defaultDigitsFor('en')).toBe('latn');
  });

  it('localizes every digit', () => {
    expect(localizeDigits('2026-11-28', 'arab')).toBe('٢٠٢٦-١١-٢٨');
    expect(localizeDigits(1234567890, 'latn')).toBe('1234567890');
  });

  it('formats the countdown as H:MM:SS', () => {
    expect(formatCountdown(24 * 60 + 5, 'arab')).toBe('٠:٢٤:٠٥');
    expect(formatCountdown(3 * 3600 + 7, 'latn')).toBe('3:00:07');
    expect(formatCountdown(-5, 'latn')).toBe('0:00:00');
  });
});
