/**
 * Backup and restore of the tree (design §٤٢): one JSON file the person keeps. Pure: building, reading and summarising.
 * The database part is in `backupRepo.ts`. No account and no server: the file never leaves the phone unless the person shares it.
 */

/** Tables that make up the tree and the person's progress, in the order they are restored. `growth_seen` is not saved: after a restore the tree simply shows itself. */
export const TABLES = ['prayer_log', 'qada_task', 'ladder_state', 'anchor', 'pause_period', 'ayah_read', 'unit_progress', 'ayah_seen', 'reading_position', 'khatma', 'milestone', 'reflection'] as const;
export type TableName = (typeof TABLES)[number];

/** Settings that stay on the phone: caches, the onboarding step, the shown tree picture and device paths. */
export const SETTINGS_EXCLUDED = new Set(['backupLast', 'backupClosed', 'prayerCache', 'onbStep', 'onboarded', 'treeLast', 'treeShown', 'treeLiving', 'calendarTab', 'adhanSound']);

export const BACKUP_APP = 'shajarat-iman';
export const BACKUP_VERSION = 1;

export type Row = Record<string, string | number | null>;
export type BackupFile = {
  app: typeof BACKUP_APP;
  version: number;
  createdAt: number;
  tables: Record<TableName, Row[]>;
  settings: Record<string, string>;
};

export function buildBackup(tables: Record<TableName, Row[]>, settings: { key: string; value: string }[], now: number): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    createdAt: now,
    tables,
    settings: Object.fromEntries(settings.filter((s) => !SETTINGS_EXCLUDED.has(s.key)).map((s) => [s.key, s.value])),
  };
}

export type Summary = { prayers: number; stories: number; fruits: number; readDays: number };

/** The numbers shown to the person, from the tables (a backup file or the live database). */
export function summarize(tables: Partial<Record<TableName, Row[]>>): Summary {
  const days = new Set<string>();
  for (const r of tables.ayah_seen ?? []) {
    const t = Number(r.first_seen_at);
    if (Number.isFinite(t)) days.add(new Date(t).toISOString().slice(0, 10));
  }
  return {
    prayers: (tables.prayer_log ?? []).length,
    stories: (tables.unit_progress ?? []).filter((r) => r.status === 'revealed').length,
    fruits: (tables.milestone ?? []).length,
    readDays: days.size,
  };
}

export type Parsed = { ok: true; file: BackupFile; summary: Summary } | { ok: false; error: 'broken' | 'notBackup' | 'newer' };

const isRow = (x: unknown): x is Row => !!x && typeof x === 'object' && !Array.isArray(x) && Object.values(x as object).every((v) => v === null || typeof v === 'string' || typeof v === 'number');

/** Reads a file's text. Refuses anything that is not this app's backup, or that a newer version wrote. */
export function parseBackup(text: string): Parsed {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'broken' };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'broken' };
  const f = raw as Partial<BackupFile>;
  if (f.app !== BACKUP_APP) return { ok: false, error: 'notBackup' };
  if (typeof f.version !== 'number' || f.version < 1) return { ok: false, error: 'broken' };
  if (f.version > BACKUP_VERSION) return { ok: false, error: 'newer' };
  if (!f.tables || typeof f.tables !== 'object' || !f.settings || typeof f.settings !== 'object') return { ok: false, error: 'broken' };
  const tables = {} as Record<TableName, Row[]>;
  for (const name of TABLES) {
    const rows = (f.tables as Record<string, unknown>)[name];
    if (rows === undefined) {
      tables[name] = [];
      continue;
    }
    if (!Array.isArray(rows) || !rows.every(isRow)) return { ok: false, error: 'broken' };
    tables[name] = rows;
  }
  const settings: Record<string, string> = {};
  for (const [k, v] of Object.entries(f.settings as Record<string, unknown>)) {
    if (typeof v !== 'string') return { ok: false, error: 'broken' };
    if (!SETTINGS_EXCLUDED.has(k)) settings[k] = v;
  }
  const file: BackupFile = { app: BACKUP_APP, version: f.version, createdAt: Number(f.createdAt) || 0, tables, settings };
  return { ok: true, file, summary: summarize(tables) };
}

export const backupFileName = (day: string) => `shajarat-iman-${day}.json`;
