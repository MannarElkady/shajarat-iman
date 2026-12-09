import { alignment, compassIndex, kaabaDistanceKm, qiblaBearing, smoothHeading, turnTo } from '@/features/qibla/bearing';

describe('qibla maths', () => {
  it('gives the known bearings of big cities (within a degree of published values)', () => {
    expect(qiblaBearing(30.0444, 31.2357)).toBeCloseTo(136.1, 0); // Cairo
    expect(qiblaBearing(51.5074, -0.1278)).toBeCloseTo(119, 0); // London
    expect(qiblaBearing(40.7128, -74.006)).toBeCloseTo(58.5, 0); // New York
    expect(qiblaBearing(-6.2088, 106.8456)).toBeCloseTo(295, 0); // Jakarta
  });
  it('measures the distance to Makkah', () => {
    expect(kaabaDistanceKm(30.0444, 31.2357)).toBeGreaterThan(1250);
    expect(kaabaDistanceKm(30.0444, 31.2357)).toBeLessThan(1320);
    expect(kaabaDistanceKm(21.4225, 39.8262)).toBeLessThan(0.01);
  });
  it('turns the short way round', () => {
    expect(turnTo(350, 10)).toBe(20);
    expect(turnTo(10, 350)).toBe(-20);
    expect(turnTo(0, 180)).toBe(180);
  });
  it('smooths without jumping across north', () => {
    const v = smoothHeading(359, 1, 0.5);
    expect(v === 0 || v > 359 || v < 1).toBe(true);
    expect(smoothHeading(100, 100)).toBeCloseTo(100);
  });
  it('is aligned within three degrees and says which way to turn', () => {
    expect(alignment(134, 136.1)).toMatchObject({ aligned: true });
    expect(alignment(100, 136)).toEqual({ turn: 36, aligned: false });
    expect(alignment(170, 136).turn).toBe(-34);
  });
  it('names the eight directions', () => {
    expect([0, 45, 136, 225, 359].map(compassIndex)).toEqual([0, 1, 3, 5, 0]);
  });
});
