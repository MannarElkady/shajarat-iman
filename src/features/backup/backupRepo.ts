/** The database side of backup and restore (design §٤٢). One transaction for a restore: all or nothing. */
import { getTableColumns, getTableName, type Table } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';

import { db, sqlite } from '@/db/client';
import * as schema from '@/db/schema';
import { forgetSettings, setSetting } from '@/db/settingsRepo';

import { buildBackup, SETTINGS_EXCLUDED, summarize, TABLES, type BackupFile, type Row, type TableName } from './backup';

const TABLE_OF: Record<TableName, SQLiteTable> = {
  prayer_log: schema.prayerLog,
  qada_task: schema.qadaTask,
  ladder_state: schema.ladderState,
  anchor: schema.anchor,
  pause_period: schema.pausePeriod,
  ayah_read: schema.ayahRead,
  unit_progress: schema.unitProgress,
  ayah_seen: schema.ayahSeen,
  reading_position: schema.readingPosition,
  khatma: schema.khatma,
  milestone: schema.milestone,
  reflection: schema.reflection,
};

/** Rows as plain objects keyed by the SQL column names, read straight from SQLite. */
function readRows(name: TableName): Row[] {
  return sqlite.getAllSync<Row>(`SELECT * FROM ${name}`);
}

export function readBackup(now = Date.now()): BackupFile {
  const tables = Object.fromEntries(TABLES.map((n) => [n, readRows(n)])) as Record<TableName, Row[]>;
  const settings = sqlite.getAllSync<{ key: string; value: string }>('SELECT key, value FROM settings');
  return buildBackup(tables, settings, now);
}

export const liveSummary = () => summarize(Object.fromEntries(TABLES.map((n) => [n, readRows(n)])) as Record<TableName, Row[]>);

/** Maps SQL column names to the property names drizzle wants for an insert. */
function toValues(table: SQLiteTable, rows: Row[]) {
  const cols = Object.entries(getTableColumns(table as Table)) as [string, { name: string }][];
  return rows.map((r) => Object.fromEntries(cols.filter(([, c]) => r[c.name] !== undefined).map(([prop, c]) => [prop, r[c.name]])));
}

/** Replaces the tree's tables and the saved settings with the backup's. Throws (and changes nothing) if a row does not fit. */
export function restoreBackup(file: BackupFile) {
  try {
    sqlite.withTransactionSync(() => {
      for (const name of TABLES) {
        const table = TABLE_OF[name];
        db.delete(table).run();
        const values = toValues(table, file.tables[name]);
        for (let i = 0; i < values.length; i += 100) db.insert(table).values(values.slice(i, i + 100) as never).run();
      }
      // The tree starts fresh from the restored records: nothing replays, and the old picture is dropped.
      db.delete(schema.growthSeen).run();
      restoreSettings(file);
    });
  } catch (e) {
    // The rows rolled back; the settings read cache must not keep what was never saved.
    forgetSettings();
    throw e;
  }
}

function restoreSettings(file: BackupFile) {
  for (const [key, raw] of Object.entries(file.settings)) {
    if (SETTINGS_EXCLUDED.has(key)) continue;
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      continue; // a setting that is not JSON is skipped
    }
    setSetting(key, value);
  }
  setSetting('treeShown', null);
  setSetting('treeLast', null);
  // The restored tree shows itself: nothing in it is news.
  setSetting('treeLiving', false);
}

export const tableNames = TABLES.map((n) => getTableName(TABLE_OF[n]));
