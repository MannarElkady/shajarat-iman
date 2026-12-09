/** The ground: sky glow, soil and the roots that hold the cards (D2 mockup, screen coordinates). Pure. */
import { seeded } from './rng';
import { circlePath, line, samples, taper, type Curve, type Pt, type Shape } from './shapes';

/**
 * Few shapes on purpose: every shape is a node Skia must build and draw, so the roots are merged
 * into batches of one colour (about 20 shapes instead of 200).
 */

const GY = 519;
const W = 390;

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

/**
 * The roots (screen coordinates, scaled by the renderer about the ground point so they grow with the
 * tree). The first piece of each main root and the centre root are drawn by the trunk joint in the
 * tree layer, so trunk and roots are one wood.
 */
export function buildRoots(): Shape[] {
  const rnd = seeded(20261128);
  const shapes: Shape[] = [];
  let barkD = '';
  const root = (c: Curve, w0: number, w1: number) => {
    barkD += ` ${taper(c, w0, w1)}`;
  };

  // Fine rootlets behind the main roots, merged by width.
  const fine = new Map<number, string>();
  const tips: Pt[] = [];
  const rootlet = (x: number, y: number, ang: number, len: number, w: number, depth: number) => {
    const pts: Pt[] = [[x, y]];
    let a = ang;
    let px = x;
    let py = y;
    for (let i = 0; i < 9; i++) {
      a += (rnd() - 0.5) * 0.55;
      px += (Math.cos(a) * len) / 9;
      py += (Math.sin(a) * len) / 9;
      pts.push([px, py]);
    }
    for (let i = 0; i < 9; i++) {
      const width = Math.max(0.5, Math.round(w * (1 - (i / 9) * 0.9) * 2) / 2);
      const d = `M${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} L${pts[i + 1][0].toFixed(1)} ${pts[i + 1][1].toFixed(1)}`;
      fine.set(width, `${fine.get(width) ?? ''} ${d}`);
    }
    tips.push([px, py]);
    if (depth > 1) {
      for (let k = 0; k < 2; k++) {
        const b = pts[2 + Math.floor(rnd() * 5)];
        rootlet(b[0], b[1], a + (rnd() < 0.5 ? -1 : 1) * (0.45 + rnd() * 0.6), len * 0.55, w * 0.5, depth - 1);
      }
    }
  };

  const starts: [number, number, number][] = [[186, 522, 0.86], [204, 522, 0.14], [190, 528, 0.7], [200, 528, 0.3]];
  for (const [x, y, a] of starts) rootlet(x, y, Math.PI * a, 70 + rnd() * 20, 3.4, 3);

  const left: Curve[] = [
    [[182, 520], [118, 540], [44, 588]],
    [[44, 588], [8, 608], [11, 652]],
    [[11, 652], [5, 702], [24, 738]],
    [[24, 738], [50, 756], [104, 750]],
  ];
  const right = left.map((c) => c.map(([x, y]) => [W - x, y]) as Curve);
  const widths = [15, 10.5, 6.8, 4.3, 1.4];

  // The first piece of each main root belongs to the trunk joint (tree layer); only the rest is here.
  const main = [left, right].map((side) => side.slice(1).flatMap((c) => samples(c)));
  for (const side of [left, right]) side.forEach((c, i) => i > 0 && root(c, widths[i], widths[i + 1]));
  const thin: [Curve, number, number][] = [
    [[[114, 550], [70, 566], [40, 600]], 4, 1],
    [[[276, 550], [320, 566], [350, 600]], 4, 1],
    [[[10, 661], [44, 665], [78, 660]], 2.6, 0.6],
    [[[380, 661], [346, 665], [312, 660]], 2.6, 0.6],
    [[[150, 726], [172, 744], [195, 760]], 3.2, 0.8],
    [[[240, 726], [218, 744], [195, 760]], 3.2, 0.8],
  ];
  for (const [c, w0, w1] of thin) root(c, w0, w1);

  shapes.push({ d: barkD, fill: '#392C20' });
  const paths = [...main];
  // Fibrous strands twisting around the main roots, merged per strand.
  const strands = ['', '', ''];
  let lit = '';
  for (const P of paths) {
    for (let s = 0; s < 3; s++) {
      const pts = P.filter((_, i) => i % 2 === 0).map((p, k) => {
        const i = k * 2;
        const off = Math.sin(i * 0.32 + s * 2.1) * (3.6 - (i / P.length) * 2.8);
        return { x: p.x - Math.sin(p.ang) * off, y: p.y + Math.cos(p.ang) * off };
      });
      strands[s] += ` ${line(pts)}`;
    }
    // Bark highlight on the lit side.
    lit += ` ${line(P.map((p) => ({ x: p.x + Math.sin(p.ang) * 2.4, y: p.y - Math.cos(p.ang) * 2.4 })))}`;
  }
  strands.forEach((d, s) => shapes.push({ d, stroke: s === 1 ? 'rgba(120,96,66,0.75)' : 'rgba(70,54,38,0.9)', width: 1.4 - s * 0.35 }));
  shapes.push({ d: lit, stroke: 'rgba(176,142,98,0.35)', width: 0.9 });
  // Branching rootlets from the main roots, growing down and inward.
  for (const P of main) {
    for (let i = 10; i < P.length - 6; i += 12) {
      const p = P[i];
      const inward = p.x < W / 2 ? 1 : -1;
      rootlet(p.x, p.y, Math.PI / 2 - inward * 0.55 + (rnd() - 0.5) * 0.5, 24 + rnd() * 18, 2.4, 3);
    }
  }
  for (const [width, d] of fine) shapes.push({ d, stroke: '#46372A', width });

  // Glowing veins (gold near the trunk, teal deeper) and tiny lanterns at the tips.
  for (const P of paths) {
    const a = P[0];
    const b = P[P.length - 1];
    shapes.push({
      d: line(P),
      stroke: { from: [a.x, a.y], to: [b.x, b.y], colors: ['rgba(255,214,130,0.7)', 'rgba(120,240,200,0.35)'] },
      width: 1.1,
    });
  }
  // Lanterns: one soft halo and one core per colour, no gradient each.
  const lanterns = { teal: { halo: '', core: '' }, gold: { halo: '', core: '' } };
  for (const [x, y] of tips) {
    const l = rnd() < 0.55 ? lanterns.teal : lanterns.gold;
    const r = 3 + rnd() * 3;
    // Fainter where the target line is read.
    if (y < 590 && x > 60 && x < 330) continue;
    l.halo += ` ${circlePath(x, y, r)}`;
    l.core += ` ${circlePath(x, y, r * 0.3)}`;
  }
  shapes.push({ d: lanterns.teal.halo, fill: 'rgba(120,240,200,0.14)' }, { d: lanterns.teal.core, fill: 'rgba(170,255,225,0.6)' });
  shapes.push({ d: lanterns.gold.halo, fill: 'rgba(255,214,130,0.14)' }, { d: lanterns.gold.core, fill: 'rgba(255,230,160,0.6)' });
  return shapes;
}
