/** Qibla maths (design §٤٢): pure, no sensors. Angles in degrees clockwise from true north. */
export const KAABA = { lat: 21.4225, lng: 39.8262 } as const;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** The initial great-circle bearing from a place to the Kaaba, 0 ≤ result < 360. */
export function qiblaBearing(lat: number, lng: number): number {
  const p1 = rad(lat);
  const p2 = rad(KAABA.lat);
  const dl = rad(KAABA.lng - lng);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Great-circle distance to the Kaaba in km (haversine). */
export function kaabaDistanceKm(lat: number, lng: number): number {
  const p1 = rad(lat);
  const p2 = rad(KAABA.lat);
  const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(rad(KAABA.lng - lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** The shortest signed turn from `from` to `to`, in (−180, 180]. */
export function turnTo(from: number, to: number): number {
  const d = (((to - from) % 360) + 540) % 360 - 180;
  return d === -180 ? 180 : d;
}

/** One step of a low-pass filter on a circle (`alpha` 0..1: how much of the new reading is taken). */
export const smoothHeading = (prev: number, next: number, alpha = 0.3) => (prev + turnTo(prev, next) * alpha + 360) % 360;

/** How far the phone's top is from the qibla (signed, − = turn left) and whether it is aligned (within ±3°). */
export function alignment(heading: number, bearing: number, tolerance = 3) {
  const turn = turnTo(heading, bearing);
  return { turn, aligned: Math.abs(turn) <= tolerance };
}

/** An eight-way compass word index (0 = north, 1 = north-east …). */
export const compassIndex = (bearing: number) => Math.round(((bearing % 360) + 360) % 360 / 45) % 8;
