/**
 * What plays when something new has grown (design «حركة شجرة الإيمان»). At most 3 deeds, one after another; azkar are
 * never queued and never skipped: they are light over the whole tree, so they play at the same time as the first deed.
 * `prepareAct` works everything out once; `actFrame` (frames.ts) only reads it. Pure.
 */
import { PRAYERS, type Prayer } from '@/features/prayer/types';

import type { Owner } from '../crown';
import { LIMBS, STORY_LIMBS } from '../growth';
import { randomFor } from '../rng';
import { at } from '../shapes';
import { ownerOf, woodTo } from '../skeleton';
import { beadRadius, onLeaf, REST, seatGuests, type Guest } from './guests';
import { ACT, SAP } from './motion';
import { juzOf } from './roots';
import { NAMES, toDesign, type Pt } from './space';
import { habit, type LivingElement, type LivingKind, type LivingModel, type Look } from './tree';

/**
 * What the tree remembers having shown: the element AND its look («leaf:…:asr#golden»), so a change of look plays too —
 * a make-up turning a leaf golden, a wilting leaf turning green when it is prayed. A plain id saved by an older version
 * counts as seen for any look except golden.
 */
export const seenKey = (e: { id: string; kind: string }) => `${e.id}#${e.kind}`;

export type ActKind = Exclude<LivingKind, 'dried' | 'wilting'>;
export const ACT_ORDER: ActKind[] = ['fruit', 'juz', 'blossom', 'golden', 'leaf', 'sunBlossom', 'starLeaf', 'leaflet', 'lantern', 'readDay'];
const AZKAR: ActKind[] = ['dew', 'firefly'];
/** `leaf:2026-01-02:isha` → '2026-01-02'; ids without a date sort by their text. */
const stamp = (id: string) => id.split(':')[1] ?? id;

export type Queued = { el: LivingElement; kind: ActKind; startMs: number };

/** `fresh`: the keys to remember as shown. `hide`: the ids to leave out of the resting picture while the acts play. */
export function planActs(elements: LivingElement[], seen: Set<string>): { queue: Queued[]; azkar: Queued[]; more: number; fresh: string[]; hide: Set<string> } {
  const isNew = (e: LivingElement) => !seen.has(seenKey(e)) && !(seen.has(e.id) && e.kind !== 'golden');
  const fresh = elements.filter(isNew);
  const newest = (a: LivingElement, b: LivingElement) => stamp(b.id).localeCompare(stamp(a.id));
  // A finished khatma lights all thirty pieces itself, its last juz among them.
  const khatma = fresh.some((e) => e.id.startsWith('fruit:khatma_'));
  const queued = fresh
    .filter((e) => (ACT_ORDER as string[]).includes(e.kind) && !(khatma && e.kind === 'juz'))
    .sort((a, b) => ACT_ORDER.indexOf(a.kind as ActKind) - ACT_ORDER.indexOf(b.kind as ActKind) || newest(a, b));
  const queue = queued.slice(0, ACT.MAX).map((el, i): Queued => ({ el, kind: el.kind as ActKind, startMs: i * (ACT.MS + ACT.GAP) }));
  // Only the newest morning and the newest evening play; older ones are simply there.
  const azkar = AZKAR.flatMap((k) => fresh.filter((e) => e.kind === k).sort(newest).slice(0, 1)).map(
    (el, i): Queued => ({ el, kind: el.kind as ActKind, startMs: i * (ACT.MS + ACT.GAP) }),
  );
  return { queue, azkar, more: queued.length - queue.length, fresh: fresh.map(seenKey), hide: new Set([...queue, ...azkar].map((q) => q.el.id)) };
}

/** When everything has settled (0 when nothing plays). */
export const actsEnd = (list: Queued[]) => Math.max(0, ...list.map((q) => q.startMs + ACT.MS));

const STORY_CARD: Pt = [195, 600];
const QURAN_CARD: Pt = [195, 672];

/** `at`: its place at rest; `from`: where a firefly leaves the grass. Tree space. */
export type Visit = { leaf: string; u: number; r: number; at: Pt; from: Pt; bend: number; owner?: Owner };

export type Prep = {
  kind: ActKind;
  id: string;
  owner?: Owner;
  prayer?: Prayer;
  /** The thing itself, tree space. */
  look: Look;
  /** Where it is in the picture. */
  spot: Pt;
  /** The light's way in to the wood (from a name, a card, the ground). */
  way: Pt[];
  /** The wood it runs along, joint to the spot. */
  wood: Pt[];
  /** New or lit root pieces. */
  roots: Pt[][];
  /** Azkar: the leaves the drops or fireflies come to; the last one stays. */
  visits: Visit[];
  /** Where drops of light sink, and where each one starts. */
  many: { to: Pt; from: Pt; bend: number; owner: Owner }[];
  khatma?: boolean;
};

const curve = (a: Pt, c: Pt, b: Pt, n = 16): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const p = at([a, c, b], i / n);
    return [p.x, p.y];
  });

export function prepareAct(model: LivingModel, el: LivingElement, zoom: number): Prep {
  /** A place on the screen, in the picture before the zoom. */
  const unzoom = ([x, y]: Pt): Pt => [195 + (x - 195) / zoom, 519 + (y - 519) / zoom];
  const kind = el.kind as ActKind;
  const look: Look = el.look ?? { x: el.x, y: el.y, size: el.size, ang: 0, node: -1 };
  const owner = el.owner ?? (look.node >= 0 ? ownerOf(look.node) : undefined);
  const spot: Pt = kind === 'readDay' || kind === 'juz' ? [el.x, el.y] : toDesign(look.x, look.y);
  const prep: Prep = { kind, id: el.id, owner, look, spot, way: [], wood: [], roots: [], many: [], visits: [] };
  prep.prayer = PRAYERS.find((p) => el.id.endsWith(`:${p}`));

  // The painted wood from the joint to the spot.
  if (owner && kind !== 'starLeaf') {
    let pts: Pt[];
    if (look.limbU !== undefined) {
      const c = owner.startsWith('s') ? STORY_LIMBS[Number(owner.slice(1))] : LIMBS[owner as Prayer];
      pts = Array.from({ length: 21 }, (_, i): Pt => {
        const p = at(c, (look.limbU as number) * (i / 20));
        return [p.x, p.y];
      });
    } else pts = look.node >= 0 ? woodTo(look.node).pts : [];
    const young = habit(model.m, model.scale).of(owner);
    prep.wood = [...pts.map(([x, y]) => toDesign(...young.p(x, y))), ...(look.hang ? [toDesign(...look.hang)] : []), spot];
  }
  const joint: Pt = prep.wood[0] ?? spot;
  const foot: Pt = [196, 521];
  const heart: Pt = [196, Math.min(joint[1] + 10, 515)];

  if ((kind === 'leaf' || kind === 'golden') && prep.prayer) {
    const from = unzoom(NAMES[prep.prayer]);
    prep.way = curve(from, [(from[0] + joint[0]) / 2, Math.max(from[1], joint[1]) + 34], joint);
  } else if (kind === 'blossom') {
    const root = model.roots.story.find((s) => s.id === el.id);
    const card = unzoom(STORY_CARD);
    const start = root?.pts[0] ?? foot;
    prep.roots = root ? [root.pts] : [];
    prep.way = [...curve(card, [(card[0] + start[0]) / 2 + 20, (card[1] + start[1]) / 2], start, 10), ...curve(start, [(start[0] + foot[0]) / 2, foot[1] + 6], foot, 10), heart];
  } else if (kind === 'juz') {
    // From the Quran card to its own piece of the root, and no further: nothing climbs the trunk.
    const n = juzOf(el.id.replace('fruit:', '')) ?? 1;
    const piece = model.roots.juz[n - 1].pts;
    const card = unzoom(QURAN_CARD);
    prep.roots = [piece, ...model.roots.juz.filter((j) => j.lit && j.n !== n).map((j) => j.pts)];
    prep.way = curve(card, [(card[0] + piece[0][0]) / 2, Math.max(card[1], piece[0][1]) + 18], piece[0]);
  } else if (kind === 'fruit') {
    if (el.id.startsWith('fruit:khatma_')) {
      prep.khatma = true;
      prep.roots = model.roots.juz.map((j) => j.pts);
      prep.way = [foot, heart];
    }
  } else if (kind === 'readDay') {
    prep.roots = model.roots.hairs.find((h) => h.id === el.id)?.pts ?? [];
    prep.many = Array.from({ length: 5 }, (_, i) => {
      const r = randomFor(`${el.id}:${i}`);
      return { from: [spot[0] + (i - 2) * 16 + r() * 6, 512 - r() * 10] as Pt, to: [spot[0] + (i - 2) * 4, spot[1]] as Pt, bend: 0, owner: 'isha' as Owner };
    });
  } else if (kind === 'dew' || kind === 'firefly') {
    const me = model.guests.find((q) => q.id === el.id);
    const leaves = new Map(model.flutter.map((l) => [l.key, l]));
    // Six more come for a while, on leaves of their own.
    const taken = new Map<string, number>();
    const near = model.guests.map((q) => onLeaf(leaves.get(q.leaf)!, q.u, REST[q.kind]));
    const others = seatGuests(kind, [0, 1, 2, 3, 4, 5].map((i) => `${el.id}:${i}`), model.perches[kind].map((k) => leaves.get(k)!), taken, near);
    const place = (q: Guest): Visit => {
      const l = leaves.get(q.leaf)!;
      const r = randomFor(`${q.id}:way`);
      const at_ = onLeaf(l, q.u, REST[kind]);
      return { leaf: q.leaf, u: q.u, r: beadRadius(l, q.u), at: at_, from: [70 + r() * 250, 372 - r() * 6], bend: (r() - 0.5) * 90, owner: l.owner };
    };
    prep.visits = others.map(place);
    // Dew gathers the way the dawn crosses: from the right to the left. The one that stays comes last.
    if (kind === 'dew') prep.visits.sort((a, b) => b.at[0] - a.at[0]);
    if (me) prep.visits.push(place(me));
  }
  return prep;
}

/** The ways the sap takes: up a main root, up the trunk, out along an awake branch. */
export function sapWays(model: LivingModel): Pt[][] {
  const limbs = model.owners.filter((o) => o.awake && o.limb.length > 1);
  return Array.from({ length: SAP.DOTS }, (_, i) => {
    const o = limbs[i % Math.max(1, limbs.length)];
    const limb = o ? o.limb.map(([x, y]) => toDesign(x, y)) : [];
    const joint = limb[0] ?? [196, 440];
    return [...model.roots.mains[i % 2].slice().reverse(), [196, 521], [196, Math.min(joint[1] + 10, 515)], ...limb] as Pt[];
  });
}
