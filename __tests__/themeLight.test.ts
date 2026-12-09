import { toLight } from '@/ui/theme';

function lum(hex: string) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('light twin of the night palette', () => {
  const paper = toLight('#061114');
  it('the night ground becomes paper', () => {
    expect(paper).toBe('#f4f1e8');
  });
  it.each([
    ['text', '#EDEBE3'],
    ['textStrong', '#F6F3EA'],
    ['textMuted', '#C3CEC8'],
    ['textSubtle', '#B3BFB8'],
    ['textFaint', '#9AA8A1'],
    ['gold', '#F0CF85'],
    ['goldLight', '#F4D892'],
    ['qada', '#C7A86A'],
    ['qadaText', '#EADBB6'],
    ['leafLight', '#8FD3AE'],
    ['leafGlow', '#9BE3B8'],
  ])('%s reads on paper at 4.5:1', (_n, c) => {
    expect(contrast(toLight(c), paper)).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps alpha and passes unknown strings through', () => {
    expect(toLight('rgba(18,34,28,0.72)')).toMatch(/^rgba\(244,241,232,0\.72\)$/);
    expect(toLight('transparent')).toBe('transparent');
  });
});
