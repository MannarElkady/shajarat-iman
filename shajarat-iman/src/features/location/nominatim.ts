/**
 * City search and GPS → city name with OpenStreetMap Nominatim (D51).
 * Usage policy: search only on submit (no search-as-you-type), at most 1 request per second,
 * an identifying User-Agent, and the "© OpenStreetMap contributors" credit (shown in About).
 */
const BASE = 'https://nominatim.openstreetmap.org';
const HEADERS = { 'User-Agent': 'ShajaratIman/1.0 (Android app; prayer times city lookup)' };

export type Place = {
  name: string;
  /** Region and country, for telling same-named places apart. */
  detail: string;
  /** ISO 3166-1 alpha-2, upper case. */
  cc: string;
  lat: number;
  lng: number;
};

type Address = Record<string, string | undefined>;
type SearchHit = { name: string; lat: string; lon: string; importance?: number; address?: Address };

let lastCall = 0;
async function politeFetch(url: string) {
  const wait = lastCall + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`Nominatim ${res.status}`);
  return res.json();
}

const sep = (lang: string) => (lang === 'ar' ? '، ' : ', ');

/**
 * Results in a useful order: the user's own country first, then by Nominatim's importance
 * (so Egypt's Cairo comes before small towns named Cairo elsewhere).
 */
export function parseSearch(hits: SearchHit[], lang: string, preferCc?: string): Place[] {
  const prefer = preferCc?.toLowerCase();
  return hits
    .filter((h) => h.address?.country_code)
    .sort(
      (a, b) =>
        Number(b.address?.country_code === prefer) - Number(a.address?.country_code === prefer) ||
        (b.importance ?? 0) - (a.importance ?? 0),
    )
    .map((h) => ({
      name: h.name,
      detail: [h.address?.state, h.address?.country].filter(Boolean).join(sep(lang)),
      cc: h.address!.country_code!.toUpperCase(),
      lat: Number(h.lat),
      lng: Number(h.lon),
    }));
}

export function parseReverse(r: { name?: string; lat: string; lon: string; address?: Address }, lang: string): Place {
  const a = r.address ?? {};
  return {
    name: a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? a.state ?? r.name ?? '',
    detail: [a.state, a.country].filter(Boolean).join(sep(lang)),
    cc: (a.country_code ?? '').toUpperCase(),
    lat: Number(r.lat),
    lng: Number(r.lon),
  };
}

export async function searchPlaces(query: string, lang: string, preferCc?: string): Promise<Place[]> {
  const q = encodeURIComponent(query.trim());
  const json = await politeFetch(
    `${BASE}/search?q=${q}&format=jsonv2&accept-language=${lang}&addressdetails=1&featureType=settlement&limit=10`,
  );
  return parseSearch(json, lang, preferCc);
}

export async function reversePlace(lat: number, lng: number, lang: string): Promise<Place> {
  const json = await politeFetch(
    `${BASE}/reverse?lat=${lat}&lon=${lng}&format=jsonv2&accept-language=${lang}&zoom=10&addressdetails=1`,
  );
  return { ...parseReverse(json, lang), lat, lng };
}
