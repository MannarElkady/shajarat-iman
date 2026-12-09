/**
 * Database schema — mirrors plans/03-architecture.md ("Database schema").
 * Date keys are local-calendar strings 'YYYY-MM-DD' (see src/lib/dates.ts for the
 * rule that an Isha answer after midnight belongs to the previous day).
 */
import { sql } from 'drizzle-orm';
import { integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/** One record per prayer per day. Fard is written only from the overlay/notification answer queue (D26). */
export const prayerLog = sqliteTable(
  'prayer_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    date: text('date').notNull(),
    prayer: text('prayer').notNull(), // fajr|dhuhr|asr|maghrib|isha|sunnah_*
    status: text('status').notNull(), // prayed|late|qada_pending
    source: text('source').notNull(), // overlay|notification|auto
    loggedAt: integer('logged_at').notNull(),
  },
  (t) => [uniqueIndex('prayer_log_date_prayer').on(t.date, t.prayer)],
);

export const qadaTask = sqliteTable('qada_task', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  date: text('date').notNull(),
  prayer: text('prayer').notNull(),
  createdAt: integer('created_at').notNull(),
  doneAt: integer('done_at'),
});

/** Single row (id = 1). `awake` only ever grows (D32). */
export const ladderState = sqliteTable('ladder_state', {
  id: integer('id').primaryKey(),
  awake: text('awake').notNull().default('[]'), // JSON array of prayer keys
  stage: text('stage').notNull().default('fard'), // fard|sunnah
  sunnahUnlocked: text('sunnah_unlocked').notNull().default('[]'),
  updatedAt: integer('updated_at').notNull(),
  lastInviteAt: integer('last_invite_at'),
});

/** If-then plans (D33). */
export const anchor = sqliteTable('anchor', {
  prayer: text('prayer').primaryKey(),
  cue: text('cue').notNull(), // chip key or custom text
  time: text('time'), // optional 'HH:mm', validated inside the prayer window
  updatedAt: integer('updated_at').notNull(),
});

/** Pause mode (haid/illness): no qada, no reminders. */
export const pausePeriod = sqliteTable('pause_period', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
});

export const ayahRead = sqliteTable(
  'ayah_read',
  {
    unitId: text('unit_id').notNull(),
    ayahKey: text('ayah_key').notNull(), // 'surah:ayah'
    readAt: integer('read_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.unitId, t.ayahKey] })],
);

export const unitProgress = sqliteTable(
  'unit_progress',
  {
    unitId: text('unit_id').notNull(),
    part: integer('part').notNull(),
    status: text('status').notNull(), // locked|available|reading|revealed
    availableOn: text('available_on'),
    revealedAt: integer('revealed_at'),
  },
  (t) => [primaryKey({ columns: [t.unitId, t.part] })],
);

/** Every ayah read anywhere (journey ✓ or mushaf), per khatma (F11). */
export const ayahSeen = sqliteTable(
  'ayah_seen',
  {
    khatmaN: integer('khatma_n').notNull(),
    ayahKey: text('ayah_key').notNull(),
    firstSeenAt: integer('first_seen_at').notNull(),
    source: text('source').notNull(), // journey|mushaf
  },
  (t) => [primaryKey({ columns: [t.khatmaN, t.ayahKey] })],
);

export const readingPosition = sqliteTable('reading_position', {
  id: integer('id').primaryKey(),
  surah: integer('surah').notNull(),
  ayah: integer('ayah').notNull(),
  /** 'scroll' = first ayah on screen; 'tafsir' = the last ayah whose tafsir was opened (M3). */
  source: text('source').notNull().default('scroll'),
  updatedAt: integer('updated_at').notNull(),
});

export const khatma = sqliteTable('khatma', {
  n: integer('n').primaryKey(),
  startedAt: integer('started_at').notNull(),
  completedAt: integer('completed_at'),
});

/** Fruit (D30). Inserted once, never deleted. */
export const milestone = sqliteTable('milestone', {
  id: text('id').primaryKey(),
  reachedAt: integer('reached_at').notNull(),
  date: text('date').notNull(),
  attachedTo: text('attached_to'),
});

/** Tree elements already animated, so only new growth replays (F05). */
export const growthSeen = sqliteTable('growth_seen', {
  elementId: text('element_id').primaryKey(),
  seenAt: integer('seen_at').notNull(),
});

export const reflection = sqliteTable('reflection', {
  weekKey: text('week_key').primaryKey(),
  helped: text('helped'),
  nextStep: text('next_step'),
  createdAt: integer('created_at').notNull(),
});

/** Key/value settings; values are JSON strings. */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at')
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});
