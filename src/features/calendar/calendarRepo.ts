import * as Calendar from 'expo-calendar/legacy';
import { Platform } from 'react-native';

import { getSetting, setSetting } from '@/db/settingsRepo';
import i18n from '@/i18n';
import type { DayTimes } from '@/features/prayer/types';

import { dayInfo, key as dayKeyOf } from './events';
import { calendarShift, loadReminders } from './remindRepo';
import { DEFAULT_BLOCKS, diffBlocks, plannedBlocks, type BlockSettings, type Written } from './blocks';

const SETTINGS = 'calBlocks';
const WRITTEN = 'calBlockMap';

export const loadBlocks = (): BlockSettings => ({ ...DEFAULT_BLOCKS, ...getSetting<Partial<BlockSettings>>(SETTINGS, {}) });
export const saveBlocks = (s: BlockSettings) => setSetting(SETTINGS, s);

export type DeviceCalendar = { id: string; title: string; account: string };

/** Asks for the calendar permission (only when the owner turns the feature on). */
export async function requestCalendar(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const r = await Calendar.requestCalendarPermissionsAsync();
  return r.granted;
}
export async function hasCalendarPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  return (await Calendar.getCalendarPermissionsAsync()).granted;
}

/** Calendars the phone lets this app write to (Outlook, Google, on the phone). */
export async function writableCalendars(): Promise<DeviceCalendar[]> {
  const all = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  return all.filter((c) => c.allowsModifications).map((c) => ({ id: c.id, title: c.title, account: c.source?.name ?? '' }));
}

async function deleteAll(written: Written) {
  for (const w of Object.values(written)) await Calendar.deleteEventAsync(w.id).catch(() => undefined);
  setSetting(WRITTEN, {});
}

/**
 * Brings the calendar in line with the settings (idempotent): creates the coming blocks, replaces moved
 * ones, deletes the rest; switched off → deletes every block this app wrote. Never throws.
 */
let chain: Promise<void> = Promise.resolve();

/** Runs one after another: two overlapping syncs would both create the same events. */
export function syncCalendarBlocks(days: DayTimes[], lang: 'ar' | 'en', now = Date.now()): Promise<void> {
  chain = chain.then(() => runSync(days, lang, now));
  return chain;
}

async function runSync(days: DayTimes[], lang: 'ar' | 'en', now: number) {
  try {
    if (Platform.OS !== 'android') return;
    const s = loadBlocks();
    const written = getSetting<Written>(WRITTEN, {});
    if (!(await hasCalendarPermission())) return;
    if (!s.on || !s.calendarId) {
      if (Object.keys(written).length) await deleteAll(written);
      return;
    }
    const { create, remove } = diffBlocks(plannedBlocks(days, s, now), written, now);
    const next = { ...written };
    for (const r of remove) {
      await Calendar.deleteEventAsync(r.id).catch(() => undefined);
      delete next[r.key];
    }
    const title = i18n.getFixedT(lang)(s.title === 'busy' ? 'calendar.busyTitle' : 'calendar.prayerTitle');
    for (const b of create) {
      const id = await Calendar.createEventAsync(s.calendarId, {
        title,
        startDate: new Date(b.start),
        endDate: new Date(b.end),
        availability: Calendar.Availability.BUSY,
        alarms: [],
      }).catch(() => null);
      if (id) next[b.key] = { id, start: b.start, end: b.end };
    }
    setSetting(WRITTEN, next);
  } catch {
    // The calendar is a convenience: a failure never blocks the prayer times.
  }
}

const EVENTS = 'calEventMap';

/**
 * M9 (optional): the Islamic occasions as all-day events (free, not «busy») in the calendar chosen for the prayer
 * blocks, for the next 60 days. Switched off → deleted. Serialized with the prayer blocks.
 */
export function syncEventDays(lang: 'ar' | 'en', now = Date.now()): Promise<void> {
  chain = chain.then(() => runEvents(lang, now));
  return chain;
}

async function runEvents(lang: 'ar' | 'en', now: number) {
  try {
    if (Platform.OS !== 'android' || !(await hasCalendarPermission())) return;
    const map = getSetting<Record<string, string>>(EVENTS, {});
    const calendarId = loadBlocks().calendarId;
    const want = new Map<string, string>();
    if (loadReminders().addToCalendar && calendarId) {
      const t = i18n.getFixedT(lang);
      const shift = calendarShift();
      for (let i = 0; i < 60; i++) {
        const d = dayKeyOf(new Date(now + i * 86_400_000));
        const info = dayInfo(d, shift);
        if (info?.events.length) want.set(d, info.events.map((e) => t(`calendar.ev_${e}`)).join(' · '));
      }
    }
    const next = { ...map };
    for (const [d, id] of Object.entries(map)) {
      if (!want.has(d)) {
        await Calendar.deleteEventAsync(id).catch(() => undefined);
        delete next[d];
      }
    }
    for (const [d, title] of want) {
      if (next[d] || !calendarId) continue;
      const [y, m, day] = d.split('-').map(Number);
      const id = await Calendar.createEventAsync(calendarId, {
        title,
        allDay: true,
        startDate: new Date(y, m - 1, day),
        endDate: new Date(y, m - 1, day + 1),
        availability: Calendar.Availability.FREE,
        alarms: [],
      }).catch(() => null);
      if (id) next[d] = id;
    }
    setSetting(EVENTS, next);
  } catch {
    // A convenience only.
  }
}
