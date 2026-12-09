import { VOICES } from '@/features/habit/voices';

declare const __dirname: string;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readdirSync } = require('fs') as { readdirSync: (p: string) => string[] };

describe('bundled adhan voices', () => {
  it('every voice in content/adhan-voices.json has its raw file in the native module', () => {
    const files = readdirSync(`${__dirname}/../modules/prayer-overlay/android/src/main/res/raw`);
    for (const v of VOICES) expect(files.some((f) => f.startsWith(`voice_${v.id}.`))).toBe(true);
  });
  it('ids are unique and resource-safe', () => {
    const ids = VOICES.map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9_]+$/);
  });
});
