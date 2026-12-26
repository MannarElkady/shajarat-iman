/** Arabic search helpers (M10). Pure. */

/** Removes tashkeel, tatweel and quranic marks, and folds alef/ya/ta-marbuta variants, so a plain search finds a vowelled text. */
export function normalizeArabic(s: string): string {
  return s
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase();
}

/** Every word of the query appears in the text (after normalizing both). */
export function matchesQuery(text: string, query: string): boolean {
  const words = normalizeArabic(query).split(/\s+/).filter(Boolean);
  if (!words.length) return false;
  const t = normalizeArabic(text);
  return words.every((w) => t.includes(w));
}

/** Arabic-Indic and Persian digits → ASCII, so «١٢٣» finds hadith 123. */
export function asciiDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** The narrator line and the Prophet's words of a hadith (D143). `narrator` is '' when the text has no such opening. */
export function splitNarrator(text: string): { narrator: string; matn: string } {
  const trimmed = text.trim();
  const quote = trimmed.indexOf('«');
  if (quote >= 1 && quote <= 160) return { narrator: trimmed.slice(0, quote).trim(), matn: trimmed.slice(quote).trim() };
  const colon = trimmed.indexOf(':');
  if (colon >= 1 && colon <= 120) return { narrator: trimmed.slice(0, colon + 1).trim(), matn: trimmed.slice(colon + 1).trim() };
  return { narrator: '', matn: trimmed };
}

/** Letters only (tashkeel and folds as in `normalizeArabic`), with each kept letter's index in the original text. */
export function letters(s: string): { text: string; at: number[] } {
  let text = '';
  const at: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const n = normalizeArabic(s[i]);
    if (n && /[\p{L}\p{N}]/u.test(n)) {
      text += n;
      at.push(i);
    }
  }
  return { text, at };
}

export type TitleInText = { kind: 'part'; before: string; match: string; after: string } | { kind: 'whole' } | null;

/**
 * Where the title sits inside the text (D143): HadeethEnc's title is usually an excerpt of the hadith, written without
 * vowel marks. `part` = highlight `match` inside the text; `whole` = the title IS the text (show it once, no heading);
 * null = the title is not in the text (show it once as a small heading). A long title may match by its first words.
 */
export function titleInText(title: string, matn: string): TitleInText {
  const m = letters(matn);
  const wanted = title.split(/\s+/).filter(Boolean);
  for (let n = wanted.length; n >= Math.min(4, wanted.length); n--) {
    const q = letters(wanted.slice(0, n).join(' ')).text;
    if (q.length < 6) return null;
    const idx = m.text.indexOf(q);
    if (idx < 0) continue;
    const start = m.at[idx];
    const end = m.at[idx + q.length - 1] + 1;
    if (q.length >= m.text.length * 0.9) return { kind: 'whole' };
    return { kind: 'part', before: matn.slice(0, start), match: matn.slice(start, end), after: matn.slice(end) };
  }
  return null;
}

/** «الكلمة: معناها» → two columns; a line with no usable meaning (HadeethEnc sometimes sends «....») is dropped. */
export function splitWord(line: string): { word: string; meaning: string } | null {
  if (!/[\p{L}]/u.test(line)) return null;
  const i = line.indexOf(':');
  if (i < 1) return { word: '', meaning: line.trim() };
  return { word: line.slice(0, i).trim(), meaning: line.slice(i + 1).trim() };
}

/** Splits `title` around the first word of the query (vowel marks ignored), for highlighting a search hit. */
export function splitMatch(title: string, query: string): { before: string; match: string; after: string } {
  const first = letters(query.trim().split(/\s+/)[0] ?? '').text;
  const t = letters(title);
  const i = first ? t.text.indexOf(first) : -1;
  if (i < 0) return { before: title, match: '', after: '' };
  const start = t.at[i];
  const end = t.at[i + first.length - 1] + 1;
  return { before: title.slice(0, start), match: title.slice(start, end), after: title.slice(end) };
}

/** A source or grade as shown on a label: without the brackets HadeethEnc puts around the English ones, or the closing stop. */
export const label = (s: string | undefined): string => (s ?? '').replace(/^\s*\[(.*?)\]/, '$1').replace(/[.،\s]+$/, '');
