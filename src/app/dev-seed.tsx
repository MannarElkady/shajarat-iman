import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { JUZ_STARTS, SURAHS } from '@/features/quran/content';
import { markSeen } from '@/features/quran/readingRepo';
import { DEFAULT_WEEKEND } from '@/features/quran/weekend';
import { revealPart, setAyahRead } from '@/features/story/storyRepo';
import { getUnit, partAyat } from '@/features/story/units';
import { useAppStore } from '@/state/appStore';
import { ayahRead, ayahSeen, growthSeen, ladderState, milestone, prayerLog, qadaTask, reflection, unitProgress } from '@/db/schema';
import { setSetting } from '@/db/settingsRepo';
import { recordAzkarDone } from '@/features/azkar/azkarRepo';
import { saveAwake } from '@/features/habit/planRepo';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { addDays, localDayKey } from '@/lib/dates';
import { usePrayerStore } from '@/state/prayerStore';
import { hijriOf } from '@/lib/hijri';
import { saveRamadanYears, setFast } from '@/features/ramadan/ramadanRepo';

/**
 * Development only: fills history so the ladder can be tested without waiting weeks.
 * `shajaratiman://dev-seed?reset=1&awake=all&days=14&prayers=maghrib,isha,dhuhr:4`
 * - reset=1: clears records, qada, milestones, unlocked sunnah, the invitation wait, the season and the weekly reflections.
 * - awake=all (or a list): sets the awake limbs.
 * - days + prayers: records those prayers as prayed on the past `days` days («:n» = only n days).
 * - clearQada=1: removes the make-up tasks (their records stay, so they are not re-created).
 * The tracking start moment is not moved, so seeded days never create qada.
 * Stories: journey=reset clears reading and reveals · reveal=fil.1,yusuf.all finishes parts ·
 * weekend=1 makes today a weekend day, weekend=0 restores Friday and Saturday ·
 * today=maghrib,isha records those prayers as prayed today.
 * Free reading: readJuz=1,30 marks those juz as read (yesterday), petalDays=3 adds 12 mushaf ayat on each of the last 3 days.
 * Tree: with days, missed=asr:3 leaves the past 3 days of asr unmade; revived=dhuhr:2 makes them up.
 * azkar=morning,evening finishes those lists today, azkar=0 clears them all · sunnah=sunnah_duha,sunnah_qiyam records them today ·
 * forget=1: the tree forgets what it has shown (tools/anim-shots.mjs uses these).
 */
export default function DevSeed() {
  const p = useLocalSearchParams<{
    reset?: string;
    onboarded?: string;
    awake?: string;
    days?: string;
    prayers?: string;
    clearQada?: string;
    journey?: string;
    reveal?: string;
    weekend?: string;
    today?: string;
    missed?: string;
    trackHours?: string;
    readJuz?: string;
    petalDays?: string;
    reading?: string;
    revived?: string;
    ramadan?: string;
    fasts?: string;
    azkar?: string;
    sunnah?: string;
    forget?: string;
  }>();
  const { reading, reset, onboarded, awake, days, prayers, clearQada, journey, reveal, weekend, today, missed, revived, readJuz, petalDays, ramadan, fasts, trackHours, azkar, sunnah, forget } = p;
  useEffect(() => {
    if (!__DEV__) return;
    // onboarded=1 skips the onboarding screens (a city must already be chosen).
    if (onboarded === '1') useAppStore.getState().finishOnboarding();
    if (journey === 'reset') {
      db.delete(ayahRead).run();
      db.delete(ayahSeen).run();
      db.delete(unitProgress).run();
      db.delete(milestone).run();
      db.delete(reflection).run();
    }
    for (const item of reveal ? reveal.split(',') : []) {
      const [id, which] = item.split('.');
      const unit = getUnit(id);
      if (!unit) continue;
      const parts = which === 'all' ? unit.parts.map((_, i) => i + 1) : [Number(which)];
      for (const part of parts) {
        // Dated yesterday, so a seeded reading does not use up today's new part.
        const yesterday = Date.now() - 86_400_000;
        for (const ayah of partAyat(unit, part)) setAyahRead(unit, part, ayah, true, yesterday);
        revealPart(unit, part, yesterday);
      }
    }
    // reading=fil.1: that part is open for reading (not yet revealed), so the reader screen can be tested.
    for (const item of reading ? reading.split(',') : []) {
      const [id, which] = item.split('.');
      const unit = getUnit(id);
      if (unit) db.insert(unitProgress).values({ unitId: unit.id, part: Number(which), status: 'reading', availableOn: localDayKey(new Date()) }).onConflictDoNothing().run();
    }
    // Ramadan: ramadan=12 makes today day 12 (a start date for this Hijri year), ramadan=0 clears it, fasts=5 lights 5 past lanterns.
    if (ramadan !== undefined) {
      const y = String(hijriOf(localDayKey(new Date()))?.year ?? 0);
      saveRamadanYears(ramadan === '0' ? {} : { [y]: { start: localDayKey(addDays(new Date(), -(Number(ramadan) - 1))) } });
    }
    if (fasts === '0') setSetting('fasts', []);
    else if (fasts !== undefined) for (let i = 1; i <= Number(fasts); i++) setFast(localDayKey(addDays(new Date(), -i)), true);
    if (weekend) {
      const value = weekend === '1' ? { days: [new Date().getDay()] } : DEFAULT_WEEKEND;
      setSetting('weekendDays', value);
      useAppStore.setState({ weekend: value });
    }
    if (reset === '1') {
      db.delete(prayerLog).run();
      db.delete(qadaTask).run();
      db.delete(milestone).run();
      db.update(ladderState).set({ lastInviteAt: null, sunnahUnlocked: '[]', stage: 'fard' }).where(eq(ladderState.id, 1)).run();
      setSetting('seasonSeen', null);
    }
    // trackHours=30: tracking began 30 hours ago, so today's past prayers that were not answered become qada.
    if (trackHours) {
      const from = Date.now() - Number(trackHours) * 3600_000;
      setSetting('trackingStartMs', from);
      setSetting('trackingSince', localDayKey(new Date(from)));
    }
    if (awake) saveAwake(awake === 'all' ? [...PRAYERS] : (awake.split(',') as Prayer[]));
    const n = Number(days ?? 0);
    if (n > 0 && prayers) {
      const day = (back: number) => localDayKey(addDays(new Date(), -back));
      setSetting('trackingSince', day(n));
      for (const [list, doneAt] of [
        [missed, null],
        [revived, Date.now()],
      ] as const) {
        for (const item of list ? list.split(',') : []) {
          const [prayer, only] = item.split(':');
          for (let i = 1; i <= Number(only ?? 1); i++) {
            db.insert(prayerLog)
              .values({
                date: day(i),
                prayer,
                status: 'qada_pending',
                source: 'auto',
                loggedAt: Date.now(),
              })
              .onConflictDoNothing()
              .run();
            db.insert(qadaTask)
              .values({ date: day(i), prayer, createdAt: Date.now(), doneAt })
              .run();
          }
        }
      }
      for (const item of prayers.split(',')) {
        const [prayer, only] = item.split(':');
        for (let i = 1; i <= Number(only ?? n); i++) {
          db.insert(prayerLog)
            .values({
              date: day(i),
              prayer,
              status: 'prayed',
              source: 'overlay',
              loggedAt: Date.now(),
            })
            .onConflictDoNothing()
            .run();
        }
      }
    }
    if (clearQada === '1') db.delete(qadaTask).run();
    for (const prayer of today ? today.split(',') : []) {
      db.insert(prayerLog)
        .values({
          date: localDayKey(new Date()),
          prayer,
          status: 'prayed',
          source: 'overlay',
          loggedAt: Date.now(),
        })
        .onConflictDoUpdate({
          target: [prayerLog.date, prayerLog.prayer],
          set: { status: 'prayed' },
        })
        .run();
    }
    const dayMs = 86_400_000;
    for (const j of readJuz ? readJuz.split(',').map(Number) : []) {
      const from = JUZ_STARTS[j - 1];
      const to = JUZ_STARTS[j];
      const keys: string[] = [];
      SURAHS.forEach((surah, i) => {
        for (let a = 1; a <= surah.ayahs; a++) {
          const after = i + 1 > from.surah || (i + 1 === from.surah && a >= from.ayah);
          const before = !to || i + 1 < to.surah || (i + 1 === to.surah && a < to.ayah);
          if (after && before) keys.push(`${i + 1}:${a}`);
        }
      });
      markSeen(keys, 'mushaf', Date.now() - dayMs);
    }
    for (let i = 1; i <= Number(petalDays ?? 0); i++) {
      markSeen(
        Array.from({ length: 12 }, (_, k) => `36:${(i - 1) * 12 + k + 1}`),
        'mushaf',
        Date.now() - i * dayMs,
      );
    }
    if (azkar === '0') setSetting('azkarDone', []);
    else for (const time of azkar ? azkar.split(',') : []) recordAzkarDone(localDayKey(new Date()), time as 'morning' | 'evening');
    for (const key of sunnah ? sunnah.split(',') : []) {
      db.insert(prayerLog)
        .values({ date: localDayKey(new Date()), prayer: key, status: 'prayed', source: 'app', loggedAt: Date.now() })
        .onConflictDoNothing()
        .run();
    }
    if (forget === '1') db.delete(growthSeen).run();
    void usePrayerStore.getState().refresh();
  }, [reading, reset, onboarded, awake, days, prayers, clearQada, journey, reveal, weekend, today, missed, revived, readJuz, petalDays, ramadan, fasts, trackHours, azkar, sunnah, forget]);
  return <Redirect href="/" />;
}
