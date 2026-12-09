import cairo11 from './fixtures/aladhan/cairo-2026-11.json';

import { prevOccurrenceKey } from '@/features/habit/comeback';
import { seasonKey } from '@/features/habit/season';
import { parseCalendar } from '@/features/prayer/aladhan';
import { findDay } from '@/features/prayer/times';

const days = parseCalendar(cairo11 as never);
const never = () => false;

describe('season (F03)', () => {
  it('is the 1st of a Hijri month only', () => {
    expect(seasonKey({ day: 1, month: 9, year: 1448 })).toBe('1448-9');
    expect(seasonKey({ day: 2, month: 9, year: 1448 })).toBeNull();
    expect(seasonKey(undefined)).toBeNull();
  });
});

describe('comeback (F10)', () => {
  it('points at yesterday only if it was tracked', () => {
    const yesterday = findDay(days, '2026-11-27')!;
    expect(prevOccurrenceKey('2026-11-28', 'asr', days, 0, never)).toBe('2026-11-27|asr');
    expect(prevOccurrenceKey('2026-11-28', 'asr', days, yesterday.asr + 1, never)).toBe('');
    expect(prevOccurrenceKey('2026-11-28', 'asr', days, 0, () => true)).toBe('');
    expect(prevOccurrenceKey('2026-11-01', 'asr', days, 0, never)).toBe('');
  });
});
