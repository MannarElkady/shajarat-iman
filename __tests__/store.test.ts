import attributions from '../content/attributions.json';
import privacy from '../content/privacy.json';
import sources from '../content/sources.json';
import listing from '../docs/store/listing.json';

// No Node typings in this project: the two helpers the test needs, typed here.
declare const __dirname: string;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readFileSync } = require('fs') as { readFileSync: (path: string, enc: 'utf8') => string };
const root = `${__dirname}/..`;

describe('Google Play listing (F09)', () => {
  it.each(['ar', 'en'] as const)('%s fits the Play limits', (lang) => {
    const d = listing[lang];
    expect(d.title.length).toBeLessThanOrEqual(30);
    expect(d.short.length).toBeLessThanOrEqual(80);
    expect(d.full.length).toBeLessThanOrEqual(4000);
    expect(d.screenshots.length).toBeGreaterThanOrEqual(2);
    expect(d.screenshots.length).toBeLessThanOrEqual(8);
  });
  it('is in the Lifestyle category', () => expect(listing.category).toBe('Lifestyle'));
});

describe('Attributions screen', () => {
  it('every row has both languages and a licence', () => {
    for (const a of attributions) {
      expect(a.what.ar && a.what.en && a.source.ar && a.source.en && a.licence.ar && a.licence.en).toBeTruthy();
      if (a.url) expect(a.url).toMatch(/^https:\/\//);
    }
  });
  it('covers every bundled sound and every data service', () => {
    const text = JSON.stringify(attributions);
    for (const s of sources.audio) expect(text).toContain(s.license);
    expect(text).toContain('AlAdhan');
    expect(text).toContain('OpenStreetMap');
    expect(text).toContain('Wikidata');
  });
});

describe('Privacy policy', () => {
  it.each(['ar', 'en'] as const)('the %s document matches the in-app text', (lang) => {
    const md = readFileSync(`${root}/docs/privacy-policy.${lang}.md`, 'utf8');
    for (const s of privacy[lang].sections) {
      expect(md).toContain(s.h);
      for (const p of s.p) expect(md).toContain(p);
    }
  });
  it('names every service that receives data', () => {
    const en = JSON.stringify(privacy.en);
    for (const service of ['AlAdhan.com', 'OpenStreetMap Nominatim', 'Wikidata']) expect(en).toContain(service);
  });
});
