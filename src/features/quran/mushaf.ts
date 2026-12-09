/** Mushaf rules (F11). Pure. */
export type AyahRef = { surah: number; ayah: number };

export const TOTAL_AYAT = 6236;
export const ayahKey = (surah: number, ayah: number) => `${surah}:${ayah}`;

/** The juz (1–30) an ayah belongs to. */
export function juzOf(surah: number, ayah: number, starts: AyahRef[]): number {
  let juz = 1;
  starts.forEach((s, i) => {
    if (surah > s.surah || (surah === s.surah && ayah >= s.ayah)) juz = i + 1;
  });
  return juz;
}

/** How many ayat each juz has. `counts[i]` = ayat of surah i+1. */
export function juzSizes(counts: number[], starts: AyahRef[]): number[] {
  const sizes = Array<number>(starts.length).fill(0);
  counts.forEach((count, i) => {
    for (let a = 1; a <= count; a++) sizes[juzOf(i + 1, a, starts) - 1]++;
  });
  return sizes;
}

/** How many of the read ayat fall in each juz. */
export function juzSeen(keys: Iterable<string>, starts: AyahRef[]): number[] {
  const seen = Array<number>(starts.length).fill(0);
  for (const k of keys) {
    const [s, a] = k.split(':').map(Number);
    seen[juzOf(s, a, starts) - 1]++;
  }
  return seen;
}

export type Block = { from: number; to: number };

/**
 * Splits a surah into short blocks of flowing text. A block always ends at an ayah end, and
 * `startAt` always begins one (so «تابع القراءة» returns to the exact ayah). `perAyah`: one each.
 * `breaks`: other ayat that must begin a block (where a story starts or ends).
 */
export function buildBlocks(
  texts: string[],
  opts: { startAt?: number; perAyah?: boolean; max?: number; breaks?: Set<number> } = {},
): Block[] {
  const max = opts.max ?? 300;
  const blocks: Block[] = [];
  let from = 1;
  let length = 0;
  texts.forEach((text, i) => {
    const ayah = i + 1;
    if (ayah > from && (opts.perAyah || ayah === opts.startAt || opts.breaks?.has(ayah) || length + text.length > max)) {
      blocks.push({ from, to: ayah - 1 });
      from = ayah;
      length = 0;
    }
    length += text.length;
  });
  if (texts.length) blocks.push({ from, to: texts.length });
  return blocks;
}
