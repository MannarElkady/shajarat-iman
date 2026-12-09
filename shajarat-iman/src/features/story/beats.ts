/** Story cards made from Al-Mukhtasar, verbatim: 3–8 groups of ayat. Pure. */
export type Beat = { from: number; to: number; text: string };

export function beatGroups(from: number, to: number): [number, number][] {
  const n = to - from + 1;
  const count = Math.min(n, Math.max(3, Math.min(8, Math.ceil(n / 3))));
  const size = Math.floor(n / count);
  const extra = n % count;
  const groups: [number, number][] = [];
  let start = from;
  for (let i = 0; i < count; i++) {
    const end = start + size + (i < extra ? 1 : 0) - 1;
    groups.push([start, end]);
    start = end + 1;
  }
  return groups;
}

/**
 * `tafsir[i]` is ayah i+1. The source repeats one entry for ayat explained together: it is shown
 * once, and a group left with no new text joins the card before it.
 */
export function tafsirBeats(tafsir: string[], from: number, to: number): Beat[] {
  const beats: Beat[] = [];
  for (const [a, b] of beatGroups(from, to)) {
    const texts: string[] = [];
    for (let ayah = a; ayah <= b; ayah++) {
      const text = tafsir[ayah - 1];
      if (text && (ayah === from || text !== tafsir[ayah - 2])) texts.push(text);
    }
    if (texts.length) beats.push({ from: a, to: b, text: texts.join(' ') });
    else if (beats.length) beats[beats.length - 1].to = b;
  }
  return beats;
}
