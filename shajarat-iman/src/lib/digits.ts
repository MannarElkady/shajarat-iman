/** Digit styles (F08): Arabic-Indic for Arabic by default, Western for English. */
export type DigitStyle = 'arab' | 'latn';

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function defaultDigitsFor(language: string): DigitStyle {
  return language === 'ar' ? 'arab' : 'latn';
}

/** Replace every Western digit 0-9 in `text` with the chosen style. */
export function localizeDigits(text: string | number, style: DigitStyle): string {
  const s = String(text);
  if (style === 'latn') return s;
  return s.replace(/[0-9]/g, (d) => ARABIC_INDIC[Number(d)]);
}

/** Format a duration in seconds as H:MM:SS (the ring chip «٠:٢٤:٠٥»). */
export function formatCountdown(totalSeconds: number, style: DigitStyle): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const out = `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return localizeDigits(out, style);
}
