/** What the tree's skeleton generator and the runtime share (design §٤١). Pure, tiny. */
import type { Prayer } from '@/features/prayer/types';

/** Who a node belongs to: a prayer limb, or story branch k (`s0`…). */
export type Owner = Prayer | `s${number}`;
export type Node = { x: number; y: number; parent: number; prayer: Owner; birth: number; curve: boolean };
/** [x, y, parent, owner(0–4 prayer in PRAYERS order, 5+k story k), birth, curve(0/1)] — one decimal. */
export type PackedNode = [number, number, number, number, number, number];

/** Points along each limb/branch curve that become skeleton nodes. */
export const CURVE_STEPS = 10;

/** Pills and the countdown (tree space of the grown tree): nothing grows into or under them. */
export const PILL_ZONES: [number, number, number, number][] = [[196, 72, 52, 30], [297, 246, 44, 22], [104, 137, 44, 22], [94, 235, 44, 22], [151, 320, 44, 22], [256, 320, 48, 18]];
export const underPill = (x: number, y: number) => PILL_ZONES.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1);
