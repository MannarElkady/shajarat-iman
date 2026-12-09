/**
 * Travel mode (design §٤٢). When it is on, opening the app away from the saved city (≥ 80 km) offers to move the prayer
 * times to where the person is. Nothing changes without their yes; no location is read in the background.
 */
import { getSetting, setSetting } from '@/db/settingsRepo';

import type { Place } from './nominatim';

export const TRAVEL_KM = 80;
/** After a «no», the same new place is not offered again for this long. */
export const DISMISS_MS = 12 * 3600_000;

const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance between two points, in km (haversine). */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type TravelSettings = { on: boolean; /** The main city, while away from it. */ home: Place | null; dismissed: { lat: number; lng: number; at: number } | null };
export const DEFAULT_TRAVEL: TravelSettings = { on: false, home: null, dismissed: null };

export const getTravel = (): TravelSettings => ({ ...DEFAULT_TRAVEL, ...getSetting<Partial<TravelSettings>>('travel', {}) });
export const setTravel = (t: TravelSettings) => setSetting('travel', t);

/** Is the fix far enough from the saved city to offer a change, and not recently refused? */
export function shouldOffer(place: { lat: number; lng: number } | null, fix: { lat: number; lng: number }, dismissed: TravelSettings['dismissed'], now: number): boolean {
  if (place && distanceKm(place, fix) < TRAVEL_KM) return false;
  if (dismissed && now - dismissed.at < DISMISS_MS && distanceKm(dismissed, fix) < TRAVEL_KM / 2) return false;
  return true;
}

/** True while the saved city is not the main one (the «مسافر» chip on Today). */
export const isAway = (t: TravelSettings, place: { lat: number; lng: number } | null) => !!(t.home && place && distanceKm(t.home, place) >= TRAVEL_KM);
