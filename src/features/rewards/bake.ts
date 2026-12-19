/**
 * The tree is drawn once into a PNG and shown as a picture (no live canvas on Today: it was heavy).
 * The file name carries a hash of the content, so the same tree is never drawn twice. Never throws.
 */
import { Directory, File, Paths } from 'expo-file-system';

import { getSetting, setSetting } from '@/db/settingsRepo';


/** The picture is baked at this multiple of the 390 × 790 design size. */
export const BAKE_SCALE = 2;

/** The last picture baked: shown at once on the next start, while a changed tree is baked. */
export const lastBaked = (): string | null => getSetting<string | null>('treeLast', null);

const folder = () => new Directory(Paths.cache, 'tree');

/** The still layer (glow, soil, roots) that goes with a baked tree picture. */
export const backOf = (treeUri: string) => treeUri.replace(/tree-([^/]+)\.png$/, 'back-$1.png');

/** The still layer over it (the motes of light in the air) that goes with a baked tree picture. */
export const airOf = (treeUri: string) => treeUri.replace(/tree-([^/]+)\.png$/, 'air-$1.png');

const LAYERS = ['tree', 'back', 'air'] as const;
type Layers = Record<(typeof LAYERS)[number], Uint8Array>;

/** The file of an already baked tree (its still layers next to it), or null. */
export function bakedFile(key: string): string | null {
  try {
    const file = new File(folder(), `tree-${key}.png`);
    return LAYERS.every((l) => new File(folder(), `${l}-${key}.png`).exists) ? file.uri : null;
  } catch {
    return null;
  }
}

/** Keeps the newest few pictures only. */
function tidy(keep: string) {
  try {
    const old = folder()
      .list()
      .filter((f): f is File => f instanceof File && !LAYERS.some((l) => f.name === `${l}-${keep}.png`));
    // Three files per picture (tree + two still layers): keep the newest two pictures besides this one.
    old.slice(0, Math.max(0, old.length - 2 * LAYERS.length)).forEach((f) => f.delete());
  } catch {
    /* a leftover file does no harm */
  }
}

const inflight = new Map<string, Promise<string | null>>();

/** One bake per picture at a time: asking again while it is being drawn waits for the same drawing. */
export function bakeTree(key: string, draw: () => Promise<Layers | null>): Promise<string | null> {
  const running = inflight.get(key);
  if (running) return running;
  const job = bakeOnce(key, draw).finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

async function bakeOnce(key: string, draw: () => Promise<Layers | null>): Promise<string | null> {
  try {
    const have = bakedFile(key);
    if (have) {
      setSetting('treeLast', have);
      return have;
    }
    const bytes = await draw();
    if (!bytes) return null;
    const dir = folder();
    if (!dir.exists) dir.create();
    // The tree last: a tree file is taken as a finished picture.
    for (const l of ['back', 'air', 'tree'] as const) {
      const f = new File(dir, `${l}-${key}.png`);
      f.create({ overwrite: true });
      f.write(bytes[l]);
    }
    const file = new File(dir, `tree-${key}.png`);
    tidy(key);
    setSetting('treeLast', file.uri);
    return file.uri;
  } catch {
    return null;
  }
}
