/**
 * The living tree on a Skia canvas (design «حركة شجرة الإيمان», same layer order as its page): still pictures made
 * once, branches that swing about their joints, loose leaves in one Atlas and the lights that are always there.
 * The tree itself is never drawn again per frame: only transforms move. A deed's own motion arrives as a picture.
 */
import { memo, useEffect, useMemo } from 'react';
import { useDerivedValue, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Atlas, Canvas, Group, Image, Paint, Picture, useColorBuffer, useRSXformBuffer, type SkPicture } from 'react-native-skia';

import { dewArt, fireflyArt } from '@/features/rewards/living/art';
import { sapWays } from '@/features/rewards/living/acts';
import { beadRadius, hostAngle, onLeaf, REST, type Guest } from '@/features/rewards/living/guests';
import { AIR, along, breathe, crownGlow, flutter, SAP, sapPoint, treeShear, WIND, windAngle } from '@/features/rewards/living/motion';
import type { Flutter, LivingModel } from '@/features/rewards/living/tree';
import { randomFor } from '@/features/rewards/rng';
import { forDawn } from '@/features/rewards/living/dawn';
import { getScheme } from '@/ui/theme';

import { bakeArt, bakeScene, H, LEAF_REF, leafSheet, LIGHT, lightSheet, RES, toPicture, W, type Layer, type Scene } from './bake';
import type { Lean } from './marks';

/** A tree with its pictures made. `id` tells one from the next. */
export type Stage = { id: number; model: LivingModel; scene: Scene };

let stages = 0;
export const makeStage = (model: LivingModel): Stage => ({ id: ++stages, model, scene: bakeScene(model) });

/** What a deed does to the tree itself while it plays: a branch leans, leaves dip under their guests. */
export type Moving = { lean: SharedValue<Lean | null>; poses: SharedValue<Record<string, [dip: number, swell: number]>> };

/** Seconds × 1000 on the wind's clock. It stands still while `running` is false. */
export function useTreeClock(running: boolean) {
  const clock = useSharedValue(0);
  const frames = useFrameCallback((f) => {
    clock.value += f.timeSincePreviousFrame ?? 0;
  }, false);
  useEffect(() => {
    frames.setActive(running);
  }, [running, frames]);
  return clock;
}

const DEG = Math.PI / 180;

/** The branch a thing rides: where it turns, and how far it swings. */
type Ride = { id: string; px: number; py: number; tip: number; amount: number };
const NO_RIDE: Ride = { id: '', px: 0, py: 0, tip: 0, amount: 0 };

function ridesOf(scene: Scene): Map<string, Ride> {
  return new Map(
    scene.owners.map(({ o, pivot }) => [o.id, { id: o.id, px: pivot[0], py: pivot[1], tip: o.tip[0], amount: o.id.startsWith('s') ? WIND.STORY : o.awake ? WIND.AWAKE : WIND.ASLEEP }]),
  );
}

const Still = ({ layer, opacity }: { layer: Layer | null; opacity?: number }) =>
  layer ? <Image image={layer.image} x={layer.x} y={layer.y} width={layer.width} height={layer.height} fit="fill" opacity={opacity} /> : null;

/** The branch's angle now, in degrees: the wind, and any lean a deed puts on it. */
function angleOf(ride: Ride, t: number, lean: Lean | null) {
  'worklet';
  return windAngle(t, ride.tip, ride.amount) + (lean && lean.owner === ride.id ? lean.deg : 0);
}

/** What it holds swings with branch `ride`. */
function Branch({ clock, moving, ride, children }: { clock: SharedValue<number>; moving: Moving; ride: Ride; children: React.ReactNode }) {
  const transform = useDerivedValue(() => [{ rotate: angleOf(ride, clock.value / 1000, moving.lean.value) * DEG }]);
  return (
    <Group origin={{ x: ride.px, y: ride.py }} transform={transform}>
      {children}
    </Group>
  );
}

/** Turns a point with its branch at `t` seconds. */
function swung(x: number, y: number, deg: number, ride: Ride): [number, number] {
  'worklet';
  const a = deg * DEG;
  const [dx, dy] = [x - ride.px, y - ride.py];
  return [ride.px + dx * Math.cos(a) - dy * Math.sin(a), ride.py + dx * Math.sin(a) + dy * Math.cos(a)];
}

/** The leaves that flutter one by one: one draw call for all of them. */
function Leaves({ clock, moving, model, scene }: { clock: SharedValue<number>; moving: Moving; model: LivingModel; scene: Scene }) {
  const { image, sprites, leaves } = useMemo(() => {
    const rides = ridesOf(scene);
    const pose = new Map(model.guests.map((q) => [q.leaf, REST[q.kind]]));
    // The leaves of the trunk's top first, then branch by branch, as the branches are drawn.
    const rank = new Map(scene.owners.map(({ o }, i) => [o.id as string, i + 1]));
    const sorted: Flutter[] = model.flutter.slice().sort((a, b) => (rank.get(a.owner ?? '') ?? 0) - (rank.get(b.owner ?? '') ?? 0));
    const { sheet, of } = leafSheet(sorted, scene.z);
    return {
      image: sheet.image,
      sprites: of.map((i) => sheet.rects[i]),
      leaves: sorted.map((l, i) => {
        const at = pose.get(l.key);
        const [x, y] = toPicture(scene.z, l.x, l.y);
        const [ax, ay] = sheet.anchors[of[i]];
        return {
          key: l.key,
          x,
          y,
          ax,
          ay,
          ride: (l.owner && rides.get(l.owner)) || NO_RIDE,
          ang: l.ang,
          dip: at ? at.dip : 0,
          swell: at ? at.swell : 1,
          scale: l.size / LEAF_REF / RES,
          seed: randomFor(`flutter:${l.key}`)(),
        };
      }),
    };
  }, [model, scene]);

  const transforms = useRSXformBuffer(leaves.length, (val, i) => {
    'worklet';
    const l = leaves[i];
    const t = clock.value / 1000;
    const deg = angleOf(l.ride, t, moving.lean.value);
    const [x, y] = swung(l.x, l.y, deg, l.ride);
    const pose = moving.poses.value[l.key];
    const a = hostAngle(l, pose ? pose[0] : l.dip) + (deg + flutter(t, l.seed)) * DEG;
    const size = l.scale * (pose ? pose[1] : l.swell);
    const c = Math.cos(a) * size;
    const s = Math.sin(a) * size;
    val.set(c, s, x - (c * l.ax - s * l.ay), y - (s * l.ax + c * l.ay));
  });
  return <Atlas image={image} sprites={sprites} transforms={transforms} />;
}

/** Water or a firefly resting on its leaf, moving with it. */
function Resting({ clock, moving, model, scene, guest, index }: { clock: SharedValue<number>; moving: Moving; model: LivingModel; scene: Scene; guest: Guest; index: number }) {
  const held = useMemo(() => {
    const leaf = model.flutter.find((l) => l.key === guest.leaf);
    if (!leaf) return null;
    const r = beadRadius(leaf, guest.u);
    let art = guest.kind === 'firefly' ? fireflyArt(0, 0, 0, 1, 1) : dewArt(0, 0, r, 0);
    if (guest.kind === 'firefly' && getScheme() === 'light') art = forDawn(art);
    const ride = (leaf.owner && ridesOf(scene).get(leaf.owner)) || NO_RIDE;
    return { layer: bakeArt(art, scene.z), ride, key: leaf.key, leaf: { x: leaf.x, y: leaf.y, size: leaf.size, ang: leaf.ang }, seed: randomFor(`flutter:${leaf.key}`)() };
  }, [model, scene, guest]);

  const z = scene.z;
  const transform = useDerivedValue(() => {
    if (!held) return [{ translateX: 0 }, { translateY: 0 }];
    const t = clock.value / 1000;
    const pose = moving.poses.value[held.key];
    const [tx, ty] = onLeaf(held.leaf, guest.u, pose ? { dip: pose[0], swell: pose[1] } : REST[guest.kind], flutter(t, held.seed) * DEG);
    const [x, y] = swung(195 + (tx - 195) * 1.25 * z, 519 + (ty - 376) * 1.25 * z, angleOf(held.ride, t, moving.lean.value), held.ride);
    return [{ translateX: x }, { translateY: y }];
  });
  const opacity = useDerivedValue(() => (guest.kind === 'firefly' ? breathe(clock.value / 1000 + index * 0.7) : 1));
  if (!held) return null;
  return (
    <Group transform={transform} opacity={opacity}>
      <Still layer={held.layer} />
    </Group>
  );
}

type Light =
  | { kind: 'glow'; x: number; y: number; r: number }
  | { kind: 'sap'; way: [number, number][]; i: number; sprite: 'gold' | 'teal' | 'core' }
  | { kind: 'mote'; x: number; y: number; r: number; period: number; phase: number }
  | { kind: 'petal'; x: number; i: number; period: number; phase: number };

/** The light that is always there: the crown's glow, sap, motes and falling petals. */
function Lights({ clock, model, z }: { clock: SharedValue<number>; model: LivingModel; z: number }) {
  const { lights, cy, image, sprites } = useMemo(() => {
    const sheet = lightSheet();
    const cy = 519 + (376 - (376 - 175) * model.sy - 376) * 1.25;
    const lights: Light[] = [{ kind: 'glow', x: 195 + (205 - 195) * 1.25, y: cy, r: 190 * model.sy }];
    const rects = [sheet.rects[LIGHT.warm]];
    sapWays(model).forEach((way, i) => {
      for (const sprite of ['gold', 'teal', 'core'] as const) {
        lights.push({ kind: 'sap', way, i, sprite });
        rects.push(sheet.rects[LIGHT[sprite]]);
      }
    });
    for (let i = 0; i < AIR.MOTES; i++) {
      const r = randomFor(`mote:${i}`);
      const [x, dy, period, phase] = [40 + r() * 310, (r() - 0.5) * 300, 9 + r() * 8, r() * 20];
      const size = 4 + r() * 3;
      lights.push({ kind: 'mote', x, y: cy + dy, r: size, period, phase });
      rects.push(sheet.rects[r() < 0.6 ? LIGHT.warm : LIGHT.mint]);
    }
    if (model.roots.hairs.length) {
      for (let i = 0; i < AIR.PETALS; i++) {
        const r = randomFor(`fall:${i}`);
        lights.push({ kind: 'petal', x: 90 + r() * 220, i, period: 11 + r() * 5, phase: r() * 16 });
        rects.push(sheet.rects[LIGHT.petal]);
      }
    }
    return { lights, cy, image: sheet.image, sprites: rects };
  }, [model]);

  /** Where light `l` is at `t` seconds: centre, radius (design units before the zoom), turn and strength. */
  const where = (l: Light, t: number): [number, number, number, number, number] => {
    'worklet';
    if (l.kind === 'glow') return [l.x, l.y, l.r, 0, crownGlow(t) * 0.26];
    if (l.kind === 'sap') {
      const { p, alpha } = sapPoint(t, l.i);
      const [x, y] = along(l.way, p);
      if (l.sprite === 'core') return [x, y, 2.4, 0, 0.8 * alpha];
      // Teal in the roots, gold in the wood.
      return [x, y, SAP.RADIUS, 0, (y > 519) === (l.sprite === 'teal') ? 0.75 * alpha : 0];
    }
    const k = ((t + l.phase) / l.period) % 1;
    if (l.kind === 'mote') return [l.x + Math.sin((t + l.phase) * 0.5) * 14, l.y - k * 60, l.r, 0, Math.sin(k * Math.PI) * 0.55];
    return [l.x + Math.sin(k * 9 + l.i) * 22, cy - 40 + k * (519 - cy + 34), 4.4, k * 7 + l.i, Math.min(1, k * 6, (1 - k) * 6) * 0.8];
  };

  const transforms = useRSXformBuffer(lights.length, (val, i) => {
    'worklet';
    const [x, y, r, turn] = where(lights[i], clock.value / 1000);
    const half = LIGHT.SIZE / 2;
    const s = (r * z) / half;
    const c = Math.cos(turn) * s;
    const n = Math.sin(turn) * s;
    val.set(c, n, 195 + (x - 195) * z - (c - n) * half, 519 + (y - 519) * z - (n + c) * half);
  });
  const colors = useColorBuffer(lights.length, (val, i) => {
    'worklet';
    val[0] = 1;
    val[1] = 1;
    val[2] = 1;
    val[3] = where(lights[i], clock.value / 1000)[4];
  });
  return <Atlas image={image} sprites={sprites} transforms={transforms} colors={colors} colorBlendMode="modulate" />;
}

/** One whole tree: ground, roots, trunk, branches, leaves and what rests on them. */
function Tree({ stage, clock, moving }: { stage: Stage; clock: SharedValue<number>; moving: Moving }) {
  const { model, scene } = stage;
  const rides = useMemo(() => ridesOf(scene), [scene]);
  const shear = useDerivedValue(() => [{ skewX: treeShear(clock.value / 1000) * DEG }]);
  const owners = scene.owners.map((q) => ({ ...q, ride: rides.get(q.o.id)! }));
  const branch = (id: string, ride: Ride, layer: Layer | null) =>
    layer ? (
      <Branch key={id} clock={clock} moving={moving} ride={ride}>
        <Still layer={layer} />
      </Branch>
    ) : null;

  return (
    <Group>
      <Still layer={scene.ground} opacity={model.groundAlpha} />
      <Still layer={scene.roots} />
      <Group origin={{ x: 0, y: 519 }} transform={shear}>
        <Still layer={scene.trunkBack} />
        <Still layer={scene.trunk} />
        {owners.map((q) => branch(q.o.id, q.ride, q.back))}
        <Still layer={scene.inner} />
        {owners.map((q) => branch(q.o.id, q.ride, q.body))}
        <Leaves clock={clock} moving={moving} model={model} scene={scene} />
        {owners.map((q) => branch(q.o.id, q.ride, q.top))}
        {owners.map((q) => branch(q.o.id, q.ride, q.crest))}
        {model.guests.map((q, i) => (
          <Resting key={`${q.kind}:${q.leaf}:${q.u}`} clock={clock} moving={moving} model={model} scene={scene} guest={q} index={i} />
        ))}
      </Group>
      <Still layer={scene.air} />
    </Group>
  );
}

type Props = {
  stage: Stage;
  /** The tree before it, shown under while the new one fades in. */
  under?: Stage | null;
  /** The new tree's strength over `under`, 0–1. */
  fade: SharedValue<number>;
  clock: SharedValue<number>;
  moving: Moving;
  /** The motion of the deed now playing. */
  act?: SharedValue<SkPicture> | null;
  /** The lights that are always there (none when motion is reduced). */
  lights: boolean;
  width: number;
  /** Room on each side beyond the design, in points: a screen wider than 390 sees no edge of the soil or the dimming. */
  bleed?: number;
};

/** The tree, `width` points wide. */
export const TreeCanvas = memo(function TreeCanvas({ stage, under, fade, clock, moving, act, lights, width, bleed = 0 }: Props) {
  const k = width / W;
  return (
    <Canvas style={{ width: width + 2 * bleed, height: H * k, marginLeft: -bleed }} accessible={false}>
      <Group transform={[{ translateX: bleed }, { scale: k }]}>
        {under ? (
          <>
            <Tree key={under.id} stage={under} clock={clock} moving={moving} />
            <Group key="over" layer={<Paint opacity={fade} />}>
              <Tree key={stage.id} stage={stage} clock={clock} moving={moving} />
            </Group>
          </>
        ) : (
          <Tree key={stage.id} stage={stage} clock={clock} moving={moving} />
        )}
        {lights ? <Lights key={`lights:${stage.id}`} clock={clock} model={stage.model} z={stage.scene.z} /> : null}
        {act ? <Picture picture={act} /> : null}
      </Group>
    </Canvas>
  );
});
