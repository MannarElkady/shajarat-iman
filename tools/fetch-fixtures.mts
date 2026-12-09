/**
 * Save real API responses once into __tests__/fixtures/ so tests can parse them without network.
 *   node --use-system-ca tools/fetch-fixtures.mts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join(import.meta.dirname, '..', '__tests__', 'fixtures');
const UA = { 'User-Agent': 'prayer-app-test-fixtures/1.0' };

async function getJson(url: string) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: UA });
    if (res.ok) return res.json();
    if (attempt >= 3) throw new Error(`${res.status} ${url}`);
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
}

const calendar = (y: number, m: number, lat: number, lng: number, method: number, school: number) =>
  `https://api.aladhan.com/v1/calendar/${y}/${m}?latitude=${lat}&longitude=${lng}&method=${method}&school=${school}` +
  `&calendarMethod=UAQ&iso8601=true&tune=0,0,0,0,0,0,0,0,0`;

async function main() {
  mkdirSync(join(OUT, 'aladhan'), { recursive: true });
  mkdirSync(join(OUT, 'nominatim'), { recursive: true });
  const cases = [
    ['cairo-2026-11', calendar(2026, 11, 30.0444, 31.2357, 5, 0)], // Egyptian, the owner's region
    ['cairo-2026-12', calendar(2026, 12, 30.0444, 31.2357, 5, 0)], // the following month (month-end rollover)
    ['london-2026-03', calendar(2026, 3, 51.5074, -0.1278, 15, 0)], // DST switch on 29 March
    ['karachi-2026-01', calendar(2026, 1, 24.8607, 67.0011, 1, 1)], // Hanafi Asr
  ] as const;
  for (const [name, url] of cases) {
    writeFileSync(join(OUT, 'aladhan', `${name}.json`), JSON.stringify(await getJson(url)) + '\n');
  }

  const nominatim = 'https://nominatim.openstreetmap.org';
  const search = await getJson(
    `${nominatim}/search?q=${encodeURIComponent('المنصورة')}&format=jsonv2&accept-language=ar&addressdetails=1&featureType=settlement&limit=8`,
  );
  writeFileSync(join(OUT, 'nominatim', 'search-mansoura-ar.json'), JSON.stringify(search) + '\n');
  await new Promise((r) => setTimeout(r, 1200)); // usage policy: at most 1 request per second
  const reverse = await getJson(
    `${nominatim}/reverse?lat=30.0444&lon=31.2357&format=jsonv2&accept-language=en&zoom=10&addressdetails=1`,
  );
  writeFileSync(join(OUT, 'nominatim', 'reverse-cairo-en.json'), JSON.stringify(reverse) + '\n');
  console.log('fixtures saved');
}

void main();
