/**
 * Getting a place for prayer times (F01 screen 2):
 * - GPS (one balanced fix, 10 s timeout) → Nominatim reverse for the city name + country;
 * - "Later" → the capital of the device's region, from the open REST Countries API.
 */
import * as Localization from 'expo-localization';
import * as Location from 'expo-location';

import { reversePlace, type Place } from './nominatim';

export type LocateResult = { place: Place } | { error: 'denied' | 'failed' };

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

export async function locateDevice(lang: string): Promise<LocateResult> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) return { error: 'denied' };
  try {
    // A recent fix is good enough for prayer times; otherwise ask for a fresh one (10 s max).
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 })) ??
      (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 10_000));
    const { latitude: lat, longitude: lng } = pos.coords;
    try {
      return { place: await reversePlace(lat, lng, lang) };
    } catch {
      // No name, but the coordinates are enough for prayer times.
      return { place: { name: '', detail: '', cc: Localization.getLocales()[0]?.regionCode ?? '', lat, lng } };
    }
  } catch (e) {
    if (__DEV__) console.warn('locateDevice failed', e);
    return { error: 'failed' };
  }
}

/** The capital of the device's region (F01 rule 5 default) from Wikidata (CC0), or null. */
export async function regionCapital(lang: string): Promise<Place | null> {
  const cc = Localization.getLocales()[0]?.regionCode?.toUpperCase();
  if (!cc || !/^[A-Z]{2}$/.test(cc)) return null;
  const query = `SELECT ?coord WHERE { ?c wdt:P297 "${cc}" ; wdt:P36 ?cap . ?cap wdt:P625 ?coord } LIMIT 1`;
  try {
    const res = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`, {
      headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'ShajaratIman/1.0 (Android app)' },
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { results: { bindings: { coord: { value: string } }[] } };
    const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(j.results.bindings[0]?.coord.value ?? '');
    if (!m) return null;
    const lat = Number(m[2]);
    const lng = Number(m[1]);
    // The name in the user's language (e.g. «القاهرة»), when Nominatim answers.
    return await reversePlace(lat, lng, lang).catch(() => ({ name: '', detail: '', cc, lat, lng }));
  } catch {
    return null;
  }
}
