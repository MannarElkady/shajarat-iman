import { moonPath } from '@/lib/moon';

// The two arc flags in "M.. A rx ry 0 0 OUTER .. A rx ry 0 0 INNER ..": the lit limb and the terminator's side.
const flags = (d: string) => [...d.matchAll(/A[\d.]+ [\d.]+ 0 0 (\d)/g)].map((m) => Number(m[1]));
const rx = (d: string) => Number(d.split('A')[2].split(' ')[0]);

describe('the moon in the date pill (D173)', () => {
  it('waxes lit on the right: a crescent early in the month, gibbous before the middle', () => {
    expect(flags(moonPath(2, 20, 10))).toEqual([1, 0]);
    expect(flags(moonPath(10, 20, 10))).toEqual([1, 1]);
  });
  it('is full in the middle of the month', () => {
    expect(rx(moonPath(14.77, 20, 10))).toBeCloseTo(10, 1);
  });
  it('wanes lit on the left after the middle', () => {
    expect(flags(moonPath(19, 20, 10))).toEqual([0, 0]);
    expect(flags(moonPath(27, 20, 10))).toEqual([0, 1]);
  });
  it('is a half moon at the quarters', () => {
    expect(rx(moonPath(29.53 / 4, 20, 10))).toBeCloseTo(0, 1);
  });
});
