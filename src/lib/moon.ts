/**
 * The lit part of the moon on day `day` of the Hijri month, as an SVG path in a circle of radius `r` around (c, c).
 * Waxing until the middle of the month (lit on the right), waning after (lit on the left).
 */
export function moonPath(day: number, c: number, r: number): string {
  const p = Math.min(Math.max(day, 0), 29.53) / 29.53;
  const rx = Math.abs(Math.cos(2 * Math.PI * p)) * r;
  const outer = p < 0.5 ? 1 : 0;
  const inner = p < 0.25 || (p >= 0.5 && p < 0.75) ? 0 : 1;
  const f = (n: number) => Math.round(n * 100) / 100;
  return `M${c} ${f(c - r)}A${f(r)} ${f(r)} 0 0 ${outer} ${c} ${f(c + r)}A${f(rx)} ${f(r)} 0 0 ${inner} ${c} ${f(c - r)}Z`;
}
