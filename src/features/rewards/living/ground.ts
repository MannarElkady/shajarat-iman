/** The ground: sky glow and soil (D2 mockup, screen coordinates). Pure. */
import { circlePath, type Shape } from '../shapes';

const GY = 519;

/** Sky glow and soil: fixed, drawn at the ground (screen coordinates). */
export function buildGround(light = false): Shape[] {
  const shapes: Shape[] = [];
  const glow = (x: number, y: number, r: number, colors: string[]) =>
    shapes.push({ d: circlePath(x, y, r), fill: { center: [x, y], radius: r, colors } });

  if (light) {
    // «حديقة الفجر»: a warm sun glow behind the crown and pale earth, no dark soil.
    glow(205, 250, 290, ['rgba(255,236,190,0.35)', 'rgba(255,236,190,0.12)', 'rgba(255,236,190,0)']);
    glow(215, 210, 130, ['rgba(255,214,140,0.28)', 'rgba(255,214,140,0)']);
    shapes.push({
      d: `M-100 ${GY - 10} L490 ${GY - 10} L490 790 L-100 790 Z`,
      fill: { from: [0, GY - 10], to: [0, 790], colors: ['rgba(150,120,70,0)', 'rgba(150,120,70,0.14)', 'rgba(130,100,60,0.2)'] },
    });
    glow(195, GY, 200, ['rgba(200,150,60,0.2)', 'rgba(200,150,60,0)']);
    return shapes;
  }
  glow(205, 250, 290, ['rgba(150,230,190,0.2)', 'rgba(90,170,140,0.08)', 'rgba(90,170,140,0)']);
  glow(215, 210, 130, ['rgba(255,220,150,0.15)', 'rgba(255,220,150,0)']);
  shapes.push({
    d: `M-100 ${GY - 10} L490 ${GY - 10} L490 790 L-100 790 Z`,
    fill: { from: [0, GY - 10], to: [0, 790], colors: ['rgba(14,20,15,0)', 'rgba(16,18,12,0.55)', 'rgba(12,14,10,0.6)'] },
  });
  glow(195, GY, 200, ['rgba(226,189,107,0.24)', 'rgba(226,189,107,0)']);
  return shapes;
}

