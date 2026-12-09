import reverse from './fixtures/nominatim/reverse-cairo-en.json';
import search from './fixtures/nominatim/search-mansoura-ar.json';

import { parseReverse, parseSearch } from '@/features/location/nominatim';

describe('Nominatim', () => {
  it('finds Mansoura (Dakahlia, Egypt) first for the Arabic search', () => {
    const places = parseSearch(search as never, 'ar');
    expect(places[0]).toMatchObject({ name: 'المنصورة', cc: 'EG' });
    expect(places[0].detail).toContain('الدقهلية');
  });

  it('turns a GPS fix into a city and country code', () => {
    expect(parseReverse(reverse as never, 'en')).toMatchObject({ name: 'Cairo', cc: 'EG' });
  });
});

describe('Nominatim ordering', () => {
  const hits = [
    { name: 'Cairo', lat: '37', lon: '-89', importance: 0.3, address: { country_code: 'us', country: 'US' } },
    { name: 'القاهرة', lat: '30', lon: '31', importance: 0.8, address: { country_code: 'eg', country: 'مصر' } },
  ];
  it('puts the more important city first', () => {
    expect(parseSearch(hits, 'ar')[0].cc).toBe('EG');
  });
  it('puts the user country first', () => {
    expect(parseSearch(hits, 'en', 'US')[0].cc).toBe('US');
  });
});
