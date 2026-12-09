import { hhmmOf, roundTo5 } from '@/lib/clock';

describe('clock helpers', () => {
  it('formats an instant as HH:mm', () => {
    expect(hhmmOf(new Date(2026, 10, 29, 7, 5).getTime())).toBe('07:05');
  });

  it('rounds to 5 minutes without passing the hour', () => {
    expect(roundTo5('12:13')).toBe('12:15');
    expect(roundTo5('18:47')).toBe('18:45');
    expect(roundTo5('20:58')).toBe('20:55');
    expect(roundTo5('06:02')).toBe('06:00');
  });
});
