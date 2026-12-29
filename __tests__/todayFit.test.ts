import { fitToday, LOW_GUESS, MIN_FIT, SCENE_HEIGHT } from '@/ui/components/todayLayout';

const fit = (width: number, height: number, low = LOW_GUESS) => fitToday({ width, height, top: height > 700 ? 36 : 24, bottom: height > 700 ? 24 : 12, low });

describe('Today fits the screen', () => {
  it.each([
    [360, 640],
    [360, 780],
    [390, 844],
    [412, 915],
  ])('does not scroll at %i × %i', (width, height) => {
    const f = fit(width, height);
    expect(f.contentHeight).toBe(height);
    expect(f.lowTop).toBeGreaterThanOrEqual(f.sceneTop + SCENE_HEIGHT * f.scale - 0.5);
    expect(f.scale).toBeLessThanOrEqual(width / 375);
  });

  it('grows the scene a little on a tall phone, and shrinks it on a short one', () => {
    expect(fit(412, 915).scale).toBeGreaterThan(1);
    expect(fit(360, 640).scale).toBeLessThan(0.9);
  });

  it('scrolls only when the scene would get too small: a tiny screen, a split one or very large text', () => {
    for (const f of [fit(320, 568), fit(360, 420), fit(360, 640, 260)]) {
      expect(f.scale).toBe(MIN_FIT);
    }
    expect(fit(320, 568).contentHeight).toBeGreaterThan(568);
    expect(fit(360, 420).contentHeight).toBeGreaterThan(420);
  });
});
