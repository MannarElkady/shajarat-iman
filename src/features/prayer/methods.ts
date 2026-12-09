/**
 * Calculation methods (F02 table) as AlAdhan method ids, and the automatic choice by country.
 * Ids: https://aladhan.com/calculation-methods
 */
export const METHODS = [
  { id: 5, key: 'egyptian' },
  { id: 4, key: 'ummAlQura' },
  { id: 16, key: 'dubai' },
  { id: 10, key: 'qatar' },
  { id: 9, key: 'kuwait' },
  { id: 1, key: 'karachi' },
  { id: 13, key: 'turkey' },
  { id: 7, key: 'tehran' },
  { id: 11, key: 'singapore' },
  { id: 2, key: 'northAmerica' },
  { id: 15, key: 'moonsighting' },
  { id: 3, key: 'mwl' },
] as const;

export type MethodKey = (typeof METHODS)[number]['key'];

export const DEFAULT_METHOD = 3; // Muslim World League

const BY_COUNTRY: Record<string, number> = {
  EG: 5, SD: 5, LY: 5, SY: 5, LB: 5, IQ: 5,
  SA: 4, YE: 4,
  AE: 16,
  QA: 10,
  KW: 9,
  PK: 1, IN: 1, BD: 1, AF: 1,
  TR: 13,
  IR: 7,
  SG: 11, MY: 11, ID: 11, BN: 11,
  US: 2, CA: 2,
};

/** UK and Europe use the Moonsighting Committee method. */
const EUROPE = new Set([
  'GB', 'IE', 'FR', 'DE', 'NL', 'BE', 'LU', 'AT', 'CH', 'IT', 'ES', 'PT', 'DK', 'NO', 'SE', 'FI', 'IS', 'PL', 'CZ',
  'SK', 'HU', 'SI', 'HR', 'BA', 'RS', 'ME', 'MK', 'AL', 'XK', 'GR', 'BG', 'RO', 'MD', 'UA', 'BY', 'LT', 'LV', 'EE',
  'MT', 'CY',
]);

/** Asr uses the Hanafi shadow length in these countries (F02 rule 3). */
const HANAFI = new Set(['PK', 'IN', 'BD', 'AF']);

export function methodForCountry(cc: string | null | undefined): { method: number; school: 0 | 1 } {
  const code = (cc ?? '').toUpperCase();
  const method = BY_COUNTRY[code] ?? (EUROPE.has(code) ? 15 : DEFAULT_METHOD);
  return { method, school: HANAFI.has(code) ? 1 : 0 };
}

export function methodKey(id: number): MethodKey {
  return METHODS.find((m) => m.id === id)?.key ?? 'mwl';
}
