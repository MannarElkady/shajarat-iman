import { toLamp, toLight } from '@/ui/theme';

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

describe('dawn twin of the tree lights (toLamp)', () => {
  const rgb = (c: string) => c.match(/[\d.]+/g)!.map(Number);
  it('a pale gold light turns deep amber, alpha a little stronger', () => {
    const [r, g, b, a] = rgb(toLamp('rgba(255,214,130,0.6)'));
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    expect(b).toBeLessThan(60);
    expect(a).toBeCloseTo(0.69, 2);
  });
  it('a pale mint light turns deep teal', () => {
    const [r, g, b] = rgb(toLamp('rgba(190,255,220,0.5)'));
    expect(g).toBeGreaterThan(r + 80);
    expect(g).toBeGreaterThan(b);
  });
  it('a dark contact shadow turns a soft brown', () => {
    expect(toLamp('rgba(6,8,5,0.6)')).toBe('rgba(120,92,52,0.24)');
  });
  it('wood, leaves and flowers are kept; k softens', () => {
    expect(toLamp('#8A7048')).toBe('#8A7048');
    expect(toLamp('#5FB08A')).toBe('#5FB08A');
    expect(toLamp('rgba(247,190,170,0.8)')).toBe('rgba(247,190,170,0.8)');
    expect(rgb(toLamp('rgba(255,214,130,0.5)', 0.6))[3]).toBeCloseTo(0.3, 2);
  });
});
