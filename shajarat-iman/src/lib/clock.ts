/**
 * Small clock helpers (pure): 'HH:mm' strings in local time.
 */

/** 'HH:mm' (24 h) of an instant, local time. */
export function hhmmOf(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** The time wheel steps by 5 minutes (D-PlanEdit): round to the nearest step, never past :55. */
export function roundTo5(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const r = Math.min(55, Math.round(m / 5) * 5);
  return `${String(h).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
