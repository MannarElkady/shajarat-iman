/** The story units of both tracks (content/story-units.json, plans/04). Pure. */
import data from '../../../content/story-units.json';

export type Track = 'weekday' | 'weekend';
export type LocalText = { ar: string; en: string };
export type StoryUnit = {
  id: string;
  track: Track;
  type: 'story' | 'tafseer';
  title: LocalText;
  /** Optional and reviewed; none yet. */
  teaser?: LocalText;
  surah: number;
  /** [first ayah, last ayah] of each part, in order. */
  parts: [number, number][];
  reviewed: boolean;
};

export const UNITS = data as unknown as StoryUnit[];

export const unitsOf = (track: Track) => UNITS.filter((u) => u.track === track);
export const getUnit = (id: string) => UNITS.find((u) => u.id === id) ?? null;
export const unitsInSurah = (surah: number) => UNITS.filter((u) => u.surah === surah);
export const partId = (unitId: string, part: number) => `${unitId}:${part}`;

/** The ayah numbers of a part (parts count from 1). */
export function partAyat(unit: StoryUnit, part: number): number[] {
  const [from, to] = unit.parts[part - 1];
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** The story part an ayah belongs to, if any (units never overlap). */
export function partOfAyah(surah: number, ayah: number): { unit: StoryUnit; part: number } | null {
  for (const unit of unitsInSurah(surah)) {
    const i = unit.parts.findIndex(([from, to]) => ayah >= from && ayah <= to);
    if (i >= 0) return { unit, part: i + 1 };
  }
  return null;
}

/** Ayat where the mushaf must begin a new block, so story marks start and end exactly. */
export function storyBreaks(surah: number): Set<number> {
  const breaks = new Set<number>();
  for (const unit of unitsInSurah(surah)) {
    breaks.add(unit.parts[0][0]);
    breaks.add(unit.parts[unit.parts.length - 1][1] + 1);
  }
  return breaks;
}
