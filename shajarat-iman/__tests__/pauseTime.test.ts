import { parseHM } from '../src/features/habit/pauseTime';

describe('pause question time (D104)', () => {
  it('reads HH:MM', () => {
    expect(parseHM('08:00')).toEqual({ hour: 8, minute: 0 });
    expect(parseHM('21:45')).toEqual({ hour: 21, minute: 45 });
    expect(parseHM('7:05')).toEqual({ hour: 7, minute: 5 });
  });
  it('falls back to 08:00 on a bad value', () => {
    expect(parseHM('')).toEqual({ hour: 8, minute: 0 });
    expect(parseHM('25:00')).toEqual({ hour: 8, minute: 0 });
    expect(parseHM('abc')).toEqual({ hour: 8, minute: 0 });
  });
});
