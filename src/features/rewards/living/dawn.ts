/** The night lights on the dawn paper (light mode). Pure but for `toLamp`. */
import { toLamp } from '@/ui/theme';

import type { Paint, Shape } from '../shapes';

/** Alpha of a colour string (1 when it has none). */
const alphaOf = (c: string) => {
  const m = /^rgba\([^)]*,\s*([\d.]+)\s*\)$/i.exec(c.trim());
  return m ? parseFloat(m[1]) : 1;
};

/**
 * Light mode (owner: «the tree light is hard to see on the light mode»): the pale lights painted for the night sky
 * vanish on the dawn paper, so they turn deep amber / teal (`toLamp`). Only lights change: every glow, see-through
 * colours (the lit veins, the light dots, the motes, the lanterns) and the solid core of a glowing shape. Solid wood,
 * leaves, fruit and flowers keep their colours; wide soft fills (the crown's inner light) and thin glowless strokes
 * (leaf veins) are kept too.
 */
export function forDawn(shapes: Shape[]): Shape[] {
  return shapes.map((s) => {
    const thin = !s.glow && s.stroke !== undefined && (s.width ?? 1) < 0.8;
    if (thin) return s;
    const paint = (p: Paint | undefined): Paint | undefined => {
      if (p === undefined) return p;
      if (typeof p === 'string') return s.glow || alphaOf(p) < 1 ? toLamp(p) : p;
      if ('radius' in p && p.radius > 28) return p;
      return { ...p, colors: p.colors.map((c) => (alphaOf(c) < 1 ? toLamp(c) : c)) };
    };
    return { ...s, fill: paint(s.fill), stroke: paint(s.stroke), glow: s.glow ? { ...s.glow, color: toLamp(s.glow.color, 0.6) } : undefined };
  });
}

