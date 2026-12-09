/** Reasons for revelation (tools/build-asbab.mts): al-Bukhari / Muslim narrations only. Pure. */
import data from '../../../content/asbab.ar.json';

export type Asbab = { surah: number; from: number; to: number; narration: string; chain: string };

export function asbabFor(surah: number, from: number, to: number): Asbab[] {
  return (data as Asbab[]).filter((a) => a.surah === surah && a.from <= to && a.to >= from);
}
