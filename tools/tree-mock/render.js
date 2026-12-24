/* Draws the app's living tree (engine.js) with canvas 2D, in the layer order the app will use. */
const W = 390;
const H = 790;
const DEG = Math.PI / 180;
const RAD_CROWN = [205, 175];

function paintOf(ctx, p) {
  if (typeof p === 'string') return p;
  const g = 'from' in p ? ctx.createLinearGradient(...p.from, ...p.to) : ctx.createRadialGradient(...p.center, 0, ...p.center, p.radius);
  p.colors.forEach((c, i) => g.addColorStop(i / (p.colors.length - 1), c));
  return g;
}

function drawShapes(ctx, shapes, blurScale) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of shapes) {
    const path = s.path || (s.path = new Path2D(s.d));
    ctx.save();
    if (s.opacity !== undefined) ctx.globalAlpha *= s.opacity;
    if (s.glow) {
      // The glow alone: the shape is drawn far away and only its shadow lands here.
      ctx.save();
      ctx.shadowColor = s.glow.color;
      ctx.shadowBlur = s.glow.blur * blurScale * 2;
      ctx.shadowOffsetX = 10000;
      // Shadows ignore the drawing's turn, so the shape is moved in screen space too.
      const m = ctx.getTransform();
      m.e -= 10000;
      ctx.setTransform(m);
      if (s.stroke) {
        ctx.lineWidth = s.width || 1;
        ctx.strokeStyle = '#000';
        ctx.stroke(path);
      } else {
        ctx.fillStyle = '#000';
        ctx.fill(path);
      }
      ctx.restore();
    }
    if (s.fill) {
      ctx.fillStyle = paintOf(ctx, s.fill);
      ctx.fill(path);
    }
    if (s.stroke) {
      ctx.strokeStyle = paintOf(ctx, s.stroke);
      ctx.lineWidth = s.width || 1;
      ctx.stroke(path);
    }
    ctx.restore();
  }
}

/** Tree space → the picture. */
const toTree = (ctx) => {
  ctx.translate(195, 519);
  ctx.scale(1.25, 1.25);
  ctx.translate(-195, -376);
};
const zoomBy = (ctx, z) => {
  ctx.translate(195, 519);
  ctx.scale(z, z);
  ctx.translate(-195, -519);
};

/** One still layer, painted once and then only moved. Cropped to what it holds. */
function bake(shapes, z, res, tree = true) {
  if (!shapes.length) return null;
  let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
  for (const s of shapes) {
    // Every absolute point, control points too (the only relative commands are a lantern's few units).
    for (const m of s.d.matchAll(/[MLQC]([^A-Za-z]+)/g)) {
      const n = m[1].trim().split(/[\s,]+/).map(Number);
      for (let i = 0; i + 1 < n.length; i += 2) {
        x0 = Math.min(x0, n[i]);
        y0 = Math.min(y0, n[i + 1]);
        x1 = Math.max(x1, n[i]);
        y1 = Math.max(y1, n[i + 1]);
      }
    }
  }
  const P = (x, y) => (tree ? [195 + (x - 195) * 1.25 * z, 519 + (y - 376) * 1.25 * z] : [195 + (x - 195) * z, 519 + (y - 519) * z]);
  const pad = 34;
  const [ax, ay] = P(x0, y0);
  const [bx, by] = P(x1, y1);
  const bx0 = Math.max(-40, Math.floor(ax - pad));
  const by0 = Math.max(-40, Math.floor(ay - pad));
  const w = Math.min(W + 40, Math.ceil(bx + pad)) - bx0;
  const h = Math.min(H + 40, Math.ceil(by + pad)) - by0;
  if (w <= 0 || h <= 0) return null;
  const c = document.createElement('canvas');
  c.width = w * res;
  c.height = h * res;
  const ctx = c.getContext('2d');
  ctx.scale(res, res);
  ctx.translate(-bx0, -by0);
  zoomBy(ctx, z);
  if (tree) toTree(ctx);
  drawShapes(ctx, shapes, res * z * (tree ? 1.25 : 1));
  return { c, x: bx0, y: by0, w, h };
}
const put = (ctx, b) => b && ctx.drawImage(b.c, b.x, b.y, b.w, b.h);

/** A tree, ready to move. */
class Picture {
  constructor(model, res = 2) {
    this.model = model;
    this.z = Tree.displayScale(model.scale);
    const b = (s, tree) => bake(s, this.z, res, tree);
    this.ground = model.ground;
    this.roots = b(model.roots.still, false);
    this.trunkBack = b(model.trunkBack);
    this.trunk = b(model.trunk);
    this.inner = b(model.innerLight);
    this.air = b(model.air);
    this.owners = model.owners.map((o) => ({ o, back: b(o.back), body: b([...o.wood, ...o.front]), top: b(o.top), crest: b(o.crest) }));
    this.leaves = model.flutter.map((l) => ({
      ...l,
      seed: Tree.randomFor(`flutter:${l.key}`)(),
      path: new Path2D(Tree.leafArt(0, 0, l.size, 0, l)[0].d),
      half: new Path2D(Tree.leafArt(0, 0, l.size, 0, l)[1].d),
      flip: Math.cos(l.ang) < 0 ? -1 : 1,
    }));
    this.leafOf = new Map(this.leaves.map((l) => [l.key, l]));
    this.ways = Tree.sapWays(model);
  }

  pivot(id) {
    const [x, y] = this.model.owners.find((o) => o.id === id)?.pivot || [196, 376];
    return [195 + (x - 195) * 1.25 * this.z, 519 + (y - 376) * 1.25 * this.z];
  }
  angle(id, t, lean) {
    const o = this.model.owners.find((q) => q.id === id);
    if (!o) return 0;
    const amount = id.startsWith('s') ? Tree.WIND.STORY : o.awake ? Tree.WIND.AWAKE : Tree.WIND.ASLEEP;
    return (t === null ? 0 : Tree.windAngle(t, o.tip[0], amount)) + (lean && lean.owner === id ? lean.deg : 0);
  }
  /** Moves the drawing with branch `id`. */
  with(ctx, id, t, lean, fn) {
    ctx.save();
    if (id) {
      const [px, py] = this.pivot(id);
      ctx.translate(px, py);
      ctx.rotate(this.angle(id, t, lean) * DEG);
      ctx.translate(-px, -py);
    }
    fn();
    ctx.restore();
  }
  shear(ctx, t) {
    if (t === null) return;
    ctx.translate(0, 519);
    ctx.transform(1, 0, Math.tan(Tree.treeShear(t) * DEG), 1, 0, 0);
    ctx.translate(0, -519);
  }

  /** `t` seconds, or null for a still tree. */
  draw(ctx, t, alpha = 1, lean = null, poses = null) {
    const { model } = this;
    const pose = new Map(model.guests.map((q) => [q.leaf, Tree.REST[q.kind]]));
    if (poses) for (const [k, v] of poses) if (!pose.has(k) || v.swell > pose.get(k).swell) pose.set(k, v);
    this.pose = pose;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.save();
    ctx.globalAlpha *= model.groundAlpha;
    drawShapes(ctx, this.ground, 1);
    ctx.restore();
    put(ctx, this.roots);
    ctx.save();
    this.shear(ctx, t);
    put(ctx, this.trunkBack);
    put(ctx, this.trunk);
    for (const { o, back } of this.owners) if (back) this.with(ctx, o.id, t, lean, () => put(ctx, back));
    put(ctx, this.inner);
    for (const { o, body } of this.owners) if (body) this.with(ctx, o.id, t, lean, () => put(ctx, body));
    // Loose leaves: those of the trunk's top first, then branch by branch.
    for (const id of [undefined, ...this.owners.map(({ o }) => o.id)]) {
      this.with(ctx, id, t, lean, () => {
        zoomBy(ctx, this.z);
        toTree(ctx);
        for (const l of this.leaves) {
          if (l.owner !== id) continue;
          const at = pose.get(l.key);
          ctx.save();
          ctx.translate(l.x, l.y);
          ctx.rotate(Tree.hostAngle(l, at ? at.dip : 0) + (t === null ? 0 : Tree.flutter(t, l.seed) * DEG));
          if (at) ctx.scale(at.swell, at.swell);
          ctx.fillStyle = l.color;
          ctx.fill(l.path);
          if (l.flip < 0) ctx.scale(1, -1);
          ctx.fillStyle = 'rgba(226,255,232,0.13)';
          ctx.fill(l.half);
          if (l.line) {
            ctx.strokeStyle = l.line.color;
            ctx.lineWidth = l.line.width;
            ctx.beginPath();
            ctx.moveTo(l.size * 0.1, 0);
            ctx.lineTo(l.size * 0.85, 0);
            ctx.stroke();
          }
          ctx.restore();
        }
      });
    }
    for (const { o, top } of this.owners) if (top) this.with(ctx, o.id, t, lean, () => put(ctx, top));
    for (const { o, crest } of this.owners) if (crest) this.with(ctx, o.id, t, lean, () => put(ctx, crest));
    // Dew glints now and then; fireflies breathe.
    model.guests.forEach((q, i) => {
      const l = this.leafOf.get(q.leaf);
      const k = t === null ? 0 : ((t + i * 2.3) / 7) % 1;
      this.guest(ctx, { ...q, r: Tree.beadRadius(l, q.u), dx: 0, dy: 0, s: 1, a: 1, lit: q.kind === 'dew' ? Tree.bump(k, 0.8, 0.86, 0.88, 0.95) : t === null ? 1 : Tree.breathe(t + i * 0.7) }, t, lean, pose.get(q.leaf));
    });
    ctx.restore();
    put(ctx, this.air);
    ctx.restore();
  }

  /** Water or a firefly on its leaf, moving with it. */
  guest(ctx, g, t, lean, pose) {
    const l = this.leafOf.get(g.leaf);
    if (!l || g.a <= 0.01 || g.s <= 0.01) return;
    this.with(ctx, l.owner, t, lean, () => {
      zoomBy(ctx, this.z);
      toTree(ctx);
      const [x, y] = Tree.onLeaf(l, g.u, pose || Tree.REST[g.kind], t === null ? 0 : Tree.flutter(t, l.seed) * DEG);
      const art = g.kind === 'firefly' ? Tree.fireflyArt(0, 0, g.open || 0, g.lit, g.face || 1) : g.hang ? Tree.dropArt(0, -g.r * 0.4, g.r * 0.85) : Tree.dewArt(0, 0, g.r, g.lit);
      ctx.globalAlpha *= g.a;
      ctx.translate(x + g.dx, y + g.dy);
      ctx.scale(g.s, g.s);
      drawShapes(ctx, light() && g.kind === 'firefly' ? Tree.forDawn(art) : art, this.z * 1.25);
    });
  }

  /** The light that is always there: sap, the crown's glow, motes, falling petals. */
  ambient(ctx, t, a = 1) {
    if (t === null) return;
    ctx.save();
    zoomBy(ctx, this.z);
    const cy = 519 + (376 - (376 - RAD_CROWN[1]) * this.model.sy - 376) * 1.25;
    const R = 190 * this.model.sy;
    dot(ctx, 195 + (RAD_CROWN[0] - 195) * 1.25, cy, R, '255,226,160', Tree.crownGlow(t) * 0.26 * a);
    this.ways.forEach((w, i) => {
      const { p, alpha } = Tree.sapPoint(t, i);
      const [x, y] = Tree.along(w, p);
      const c = y > 519 ? '120,240,200' : '255,214,130';
      dot(ctx, x, y, Tree.SAP.RADIUS, c, 0.75 * alpha * a);
      dot(ctx, x, y, 2.4, '255,250,230', 0.8 * alpha * a);
    });
    for (let i = 0; i < Tree.AIR.MOTES; i++) {
      const r = Tree.randomFor(`mote:${i}`);
      const [sx, sy, sp, ph] = [40 + r() * 310, cy + (r() - 0.5) * 300, 9 + r() * 8, r() * 20];
      const k = ((t + ph) / sp) % 1;
      dot(ctx, sx + Math.sin((t + ph) * 0.5) * 14, sy - k * 60, 4 + r() * 3, r() < 0.6 ? '255,231,168' : '190,255,220', Math.sin(k * Math.PI) * 0.55 * a);
    }
    if (this.model.roots.hairs.length) {
      for (let i = 0; i < Tree.AIR.PETALS; i++) {
        const r = Tree.randomFor(`fall:${i}`);
        const [sx, sp, ph] = [90 + r() * 220, 11 + r() * 5, r() * 16];
        const k = ((t + ph) / sp) % 1;
        const x = sx + Math.sin(k * 9 + i) * 22;
        const y = cy - 40 + k * (519 - cy + 34);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(k * 7 + i);
        ctx.globalAlpha *= Math.min(1, k * 6, (1 - k) * 6) * 0.8 * a;
        ctx.fillStyle = 'rgb(247,200,184)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 4.4, 2.3 * (0.4 + 0.6 * Math.abs(Math.cos(k * 14))), 0, 0, 7);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  marks(ctx, marks, t, lean, poses) {
    for (const m of marks) {
      if (m.k === 'name' || m.k === 'lean' || m.k === 'leaf') continue;
      ctx.save();
      if (m.k === 'guest') {
        this.shear(ctx, t);
        this.guest(ctx, m, t, lean, poses.get(m.leaf));
        ctx.restore();
        continue;
      }
      if (m.k === 'focus') {
        const [x, y] = [195 + (m.x - 195) * this.z, 519 + (m.y - 519) * this.z];
        const g = ctx.createRadialGradient(x, y, m.r * 0.6, x, y, m.r + 110);
        const c = light() ? '92,84,60' : '3,10,12';
        g.addColorStop(0, `rgba(${c},0)`);
        g.addColorStop(1, `rgba(${c},${light() ? m.a * 0.6 : m.a})`);
        ctx.fillStyle = g;
        ctx.fillRect(0, -60, W, 900);
        ctx.restore();
        continue;
      }
      if (m.k === 'dim') {
        const g = ctx.createLinearGradient(0, 380, 0, 560);
        g.addColorStop(0, `rgba(2,8,14,${m.a})`);
        g.addColorStop(1, 'rgba(2,8,14,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, -60, W, 620);
        ctx.restore();
        continue;
      }
      if (m.own) {
        this.shear(ctx, t);
        const [px, py] = this.pivot(m.own);
        ctx.translate(px, py);
        ctx.rotate(this.angle(m.own, t, lean) * DEG);
        ctx.translate(-px, -py);
      }
      zoomBy(ctx, this.z);
      if (m.k === 'dot') dot(ctx, m.x, m.y, m.r, m.c, m.a);
      else if (m.k === 'line' && m.pts.length > 1) {
        ctx.globalCompositeOperation = light() || !m.glow ? 'source-over' : 'lighter';
        ctx.lineCap = ctx.lineJoin = 'round';
        const c = m.glow ? tint(m.c) : m.c;
        const path = new Path2D(m.pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' '));
        if (m.glow) {
          ctx.strokeStyle = `rgba(${c},${m.a * 0.22})`;
          ctx.lineWidth = m.w + m.glow * 1.6;
          ctx.stroke(path);
          ctx.strokeStyle = `rgba(${c},${m.a * 0.3})`;
          ctx.lineWidth = m.w + m.glow * 0.7;
          ctx.stroke(path);
        }
        ctx.strokeStyle = `rgba(${c},${m.a})`;
        ctx.lineWidth = m.w;
        ctx.stroke(path);
      } else if (m.k === 'art') {
        toTree(ctx);
        ctx.globalAlpha *= m.a;
        ctx.translate(m.x, m.y);
        ctx.rotate(m.turn);
        ctx.scale(m.s, m.s);
        drawShapes(ctx, light() ? Tree.forDawn(m.shapes) : m.shapes, this.z * 1.25);
      } else if (m.k === 'beam') {
        const dx = m.to[0] - m.from[0];
        const dy = m.to[1] - m.from[1];
        const d = Math.hypot(dx, dy) || 1;
        const g = ctx.createLinearGradient(...m.from, ...m.to);
        const c = tint(m.c);
        g.addColorStop(0, `rgba(${c},0)`);
        g.addColorStop(0.7, `rgba(${c},${m.a})`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.filter = 'blur(5px)';
        const n = (w) => [(-dy / d) * w, (dx / d) * w];
        const [a, b] = [n(m.w0 / 2), n(m.w1 / 2)];
        ctx.beginPath();
        ctx.moveTo(m.from[0] + a[0], m.from[1] + a[1]);
        ctx.lineTo(m.to[0] + b[0], m.to[1] + b[1]);
        ctx.lineTo(m.to[0] - b[0], m.to[1] - b[1]);
        ctx.lineTo(m.from[0] - a[0], m.from[1] - a[1]);
        ctx.fill();
      } else if (m.k === 'band') {
        const c = tint(m.c);
        const g = ctx.createLinearGradient(m.x - m.w / 2, 0, m.x + m.w / 2, 40);
        g.addColorStop(0, `rgba(${c},0)`);
        g.addColorStop(0.5, `rgba(${c},${m.a})`);
        g.addColorStop(1, `rgba(${c},0)`);
        // Fades out above the ground.
        const mask = bandCanvas();
        const bc = mask.getContext('2d');
        bc.globalCompositeOperation = 'source-over';
        bc.clearRect(0, 0, 600, 700);
        bc.fillStyle = g;
        bc.save();
        bc.translate(100, 100);
        bc.fillRect(-100, -100, 600, 700);
        bc.restore();
        const v = bc.createLinearGradient(0, 100, 0, 610);
        v.addColorStop(0, 'rgba(0,0,0,0)');
        v.addColorStop(0.3, '#000');
        v.addColorStop(0.75, '#000');
        v.addColorStop(1, 'rgba(0,0,0,0)');
        bc.globalCompositeOperation = 'destination-in';
        bc.fillStyle = v;
        bc.fillRect(0, 0, 600, 700);
        ctx.globalCompositeOperation = light() ? 'source-over' : 'lighter';
        ctx.drawImage(mask, -100, -100);
      }
      ctx.restore();
    }
  }
}

let band = null;
function bandCanvas() {
  if (!band) {
    band = document.createElement('canvas');
    band.width = 600;
    band.height = 700;
  }
  return band;
}
const light = () => Tree.getScheme() === 'light';
const tints = new Map();
/** Pale lights turn amber or teal on the dawn paper. */
function tint(c) {
  if (!light()) return c;
  if (!tints.has(c)) tints.set(c, /(\d+),(\d+),(\d+)/.exec(Tree.toLamp(`rgb(${c})`))[0]);
  return tints.get(c);
}
function dot(ctx, x, y, r, c, a) {
  if (a <= 0.004) return;
  const k = tint(c);
  ctx.save();
  if (!light()) ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  const A = Math.min(1, a) * ctx.globalAlpha;
  g.addColorStop(0, `rgba(${k},${A})`);
  g.addColorStop(0.45, `rgba(${k},${A * 0.32})`);
  g.addColorStop(1, `rgba(${k},0)`);
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
  ctx.restore();
}

/** Plays the difference between two trees: `before` is on screen, `after` is what is true now. */
class Show {
  constructor(before, after, res) {
    this.before = before ? new Picture(before, res) : null;
    const seen = new Set((before ? before.elements : []).map(Tree.seenKey));
    this.plan = Tree.planActs(after.elements, before ? seen : new Set(after.elements.map(Tree.seenKey)));
    this.end = Tree.actsEnd([...this.plan.queue, ...this.plan.azkar]);
    this.after = after;
    this.res = res;
    this.final = null;
  }
  /** Needs the hidden version of the new tree, so it is told how to build one. */
  ready(build) {
    this.rest = new Picture(this.after, this.res);
    if (this.end) {
      this.grown = new Picture(build(this.plan.hide), this.res);
      this.preps = new Map([...this.plan.queue, ...this.plan.azkar].map((q) => [q, Tree.prepareAct(this.after, q.el, this.rest.z)]));
    }
    return this;
  }
  /** What is said under the tree at `ms`: {act, a, more}. */
  caption(ms) {
    const { queue, azkar, more } = this.plan;
    const fade = (p) => Tree.bump(p, 0, 0.12, 0.9, 1);
    for (const q of queue) {
      const p = (ms - q.startMs) / Tree.ACT.MS;
      if (p >= 0 && p < 1) return { act: q, a: fade(p), more: q === queue[queue.length - 1] ? more : 0 };
    }
    const from = queue.length ? Tree.actsEnd(queue) : 0;
    const each = queue.length ? Tree.ACT.AZKAR_CAPTION : Tree.ACT.MS + Tree.ACT.GAP;
    for (let i = 0; i < azkar.length; i++) {
      const p = (ms - from - i * each) / Math.min(each, Tree.ACT.MS);
      if (p >= 0 && p < 1) return { act: azkar[i], a: fade(p), more: 0 };
    }
    return null;
  }
  /** `ms` since the play began (null: at rest). Returns the names that glow. */
  draw(ctx, t, ms) {
    const names = {};
    if (ms === null || ms >= this.end || !this.end) {
      this.rest.draw(ctx, t);
      this.rest.ambient(ctx, t);
      return names;
    }
    const marks = [];
    let lean = null;
    const poses = new Map();
    for (const [q, prep] of this.preps) {
      const p = (ms - q.startMs) / Tree.ACT.MS;
      // The wilted leaf waits for its turn; everything else is not there yet.
      if (p < 0 && q.kind !== 'golden') continue;
      for (const m of Tree.actFrame(prep, Math.max(0, Math.min(1, p)))) {
        if (m.k === 'lean') lean = m;
        else if (m.k === 'leaf') poses.set(m.leaf, m);
        else if (m.k === 'name') names[m.prayer] = Math.max(names[m.prayer] || 0, m.a);
        else marks.push(m);
      }
    }
    const k = Tree.seg(ms, 150, 1300);
    if (k < 1 && this.before) this.before.draw(ctx, t, 1, lean, poses);
    if (k >= 1) this.grown.draw(ctx, t, 1, lean, poses);
    else if (k > 0) {
      // The whole new tree fades in as one picture, so nothing shows through itself.
      const m = ctx.getTransform();
      if (!this.sheet) this.sheet = document.createElement('canvas');
      const [w, h] = [ctx.canvas.width, ctx.canvas.height];
      if (this.sheet.width !== w || this.sheet.height !== h) [this.sheet.width, this.sheet.height] = [w, h];
      const s = this.sheet.getContext('2d');
      s.setTransform(1, 0, 0, 1, 0, 0);
      s.clearRect(0, 0, w, h);
      s.setTransform(m);
      this.grown.draw(s, t, 1, lean, poses);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = k;
      ctx.drawImage(this.sheet, 0, 0);
      ctx.restore();
    }
    this.rest.ambient(ctx, t);
    this.rest.marks(ctx, marks, t, lean, poses);
    return names;
  }
}
