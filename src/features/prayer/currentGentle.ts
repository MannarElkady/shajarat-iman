/**
 * The gentle card due now inside the iPhone app (azkar, hadith, Duha/Qiyam, «أيام العذر», tasbeeh), when
 * no prayer card is up. Android shows these over other apps at their time. Pure.
 */
import type { OverlayEntry } from '../../../modules/prayer-overlay';

/** Which one wins when two are open at once. */
const ORDER = ['tasbeeh', 'excused', 'fastback', 'azkar', 'nafl', 'hadith'];

/** The whisper is up for a few seconds; the others until their window ends. */
const endOf = (e: OverlayEntry) => (e.kind === 'tasbeeh' ? e.atMs + (Number(e.s.holdSec) || 10) * 1000 : e.windowEndMs);

export function currentGentle(now: number, entries: OverlayEntry[], seen: (id: string) => boolean): { entry: OverlayEntry | null; nextAt: number | null } {
  const open = entries.filter((e) => e.atMs <= now && endOf(e) > now && !seen(e.id));
  open.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || b.atMs - a.atMs);
  const coming = entries.map((e) => e.atMs).filter((at) => at > now);
  return { entry: open[0] ?? null, nextAt: coming.length ? Math.min(...coming) : null };
}
