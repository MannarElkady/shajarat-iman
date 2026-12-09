import { BACKUP_VERSION, buildBackup, parseBackup, SETTINGS_EXCLUDED, summarize, TABLES, type Row, type TableName } from '@/features/backup/backup';

const empty = () => Object.fromEntries(TABLES.map((n) => [n, [] as Row[]])) as Record<TableName, Row[]>;
const sample = () => {
  const t = empty();
  t.prayer_log = [
    { id: 1, date: '2026-01-01', prayer: 'fajr', status: 'prayed', source: 'overlay', logged_at: 1 },
    { id: 2, date: '2026-01-01', prayer: 'dhuhr', status: 'late', source: 'notification', logged_at: 2 },
  ];
  t.unit_progress = [
    { unit_id: 'fil', part: 1, status: 'revealed', available_on: null, revealed_at: 5 },
    { unit_id: 'fil', part: 2, status: 'available', available_on: '2026-01-03', revealed_at: null },
  ];
  t.milestone = [{ id: 'first_leaf', reached_at: 3, date: '2026-01-01', attached_to: null }];
  t.ayah_seen = [
    { khatma_n: 1, ayah_key: '1:1', first_seen_at: Date.UTC(2026, 0, 1, 10), source: 'mushaf' },
    { khatma_n: 1, ayah_key: '1:2', first_seen_at: Date.UTC(2026, 0, 1, 11), source: 'mushaf' },
    { khatma_n: 1, ayah_key: '1:3', first_seen_at: Date.UTC(2026, 0, 2, 11), source: 'journey' },
  ];
  return t;
};
const settings = [
  { key: 'place', value: '{"name":"Cairo"}' },
  { key: 'azkarDone', value: '["2026-01-01|morning"]' },
  { key: 'prayerCache', value: '{"big":1}' },
  { key: 'onbStep', value: '"plan"' },
  { key: 'treeShown', value: '{"uri":"file:///x.png"}' },
  { key: 'adhanSound', value: '{"custom":"file:///x.mp3"}' },
];

describe('backup and restore of the tree (design §٤٢)', () => {
  it('builds a file that reads back the same, without caches and device paths', () => {
    const file = buildBackup(sample(), settings, 1000);
    expect(file.settings).toEqual({ place: '{"name":"Cairo"}', azkarDone: '["2026-01-01|morning"]' });
    for (const k of SETTINGS_EXCLUDED) expect(file.settings[k]).toBeUndefined();
    const back = parseBackup(JSON.stringify(file));
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.file).toEqual(file);
  });
  it('counts what the person sees', () => {
    expect(summarize(sample())).toEqual({ prayers: 2, stories: 1, fruits: 1, readDays: 2 });
    expect(summarize({})).toEqual({ prayers: 0, stories: 0, fruits: 0, readDays: 0 });
  });
  it('refuses what is not a backup of this app, a newer version, or a broken file — nothing partial', () => {
    expect(parseBackup('not json')).toEqual({ ok: false, error: 'broken' });
    expect(parseBackup('[]')).toEqual({ ok: false, error: 'notBackup' });
    expect(parseBackup(JSON.stringify({ app: 'other', version: 1 }))).toEqual({ ok: false, error: 'notBackup' });
    const file = buildBackup(sample(), settings, 1);
    expect(parseBackup(JSON.stringify({ ...file, version: BACKUP_VERSION + 1 }))).toEqual({ ok: false, error: 'newer' });
    expect(parseBackup(JSON.stringify({ ...file, tables: { ...file.tables, prayer_log: 'x' } }))).toEqual({ ok: false, error: 'broken' });
    expect(parseBackup(JSON.stringify({ ...file, tables: { ...file.tables, prayer_log: [{ a: { nested: 1 } }] } }))).toEqual({ ok: false, error: 'broken' });
    expect(parseBackup(JSON.stringify({ ...file, settings: { place: 5 } }))).toEqual({ ok: false, error: 'broken' });
  });
  it('a file missing a table restores that table as empty, and a setting that should stay on the phone is dropped on read', () => {
    const file = buildBackup(sample(), settings, 1);
    const partial = { ...file, tables: { prayer_log: file.tables.prayer_log }, settings: { ...file.settings, prayerCache: 'x' } };
    const back = parseBackup(JSON.stringify(partial));
    expect(back.ok).toBe(true);
    if (back.ok) {
      expect(back.file.tables.milestone).toEqual([]);
      expect(back.file.settings.prayerCache).toBeUndefined();
    }
  });
});
