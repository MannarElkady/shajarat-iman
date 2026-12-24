/**
 * `&prayer=isha` picks the prayer and `&day=1` previews tomorrow. Over apps, `excused` and `hadith` show their real content.
 * Development only, for screenshots: shajaratiman://dev-card?kind=followup. On Android it shows the real card over apps;
 * with `&inapp=1` (and on iPhone) it draws the in-app card.
 */
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { PrayerOverlay, type OverlayEntry } from '../../modules/prayer-overlay';
import { TASBEEH_IDS } from '@/features/azkar/text';
import { toAzkarEntry, toTasbeehEntry } from '@/notifications/azkar';
import { dailyHadithEntries, dailyHadithPlan, loadDailyRecords } from '@/notifications/dailyHadith';
import { excusedAskEntries } from '@/notifications/excusedAsk';
import type { DayTimes, Prayer } from '@/features/prayer/types';
import { defaultDigitsFor } from '@/lib/digits';
import { liveNextEntries } from '@/notifications/liveNext';
import { useAppStore } from '@/state/appStore';
import { GentleCard } from '@/ui/components/prayerCard/GentleCard';
import { answeredKeys, trackingSince } from '@/features/prayer/log';
import { previewCard, toEntry } from '@/notifications/cards';
import type { PlannedCard } from '@/notifications/schedule';
import { cardContext, usePrayerStore } from '@/state/prayerStore';
import { PrayerCard } from '@/ui/components/prayerCard/PrayerCard';
import { localDayKey } from '@/lib/dates';

const HADITH: OverlayEntry = {
  id: 'h', key: 'h', date: '2026-12-25', prayer: 'fajr', kind: 'hadith', atMs: 0, windowEndMs: 0, rtl: true, prayedStatus: 'prayed',
  s: { eyebrow: 'معاينة', title: 'حديث اليوم', text: 'نص المعاينة', source: 'المصدر', note: 'ملاحظة', read: 'اقرأ الشرح', ok: 'حسنًا' },
};
const azkarEntry = (kind: 'azkar' | 'tasbeeh') =>
  kind === 'azkar'
    ? toAzkarEntry({ id: 'a', key: 'a', date: '2026-12-25', time: 'morning', atMs: 0, windowEndMs: 0 }, { lang: 'ar', sound: 'silent' })
    : toTasbeehEntry({ id: 't', key: 't', date: '2026-12-25', atMs: 0, windowEndMs: 0, phraseId: TASBEEH_IDS[0] }, { lang: 'ar', holdSec: 30 });

export default function DevCard() {
  const { kind = 'adhan', inapp, comeback, prayer = 'asr', day = '0', min = '18' } = useLocalSearchParams<{ kind?: PlannedCard['kind'] | 'azkar' | 'hadith' | 'tasbeeh' | 'excused' | 'live'; inapp?: string; comeback?: string; prayer?: Prayer; day?: string; min?: string }>();
  const router = useRouter();
  const overApps = __DEV__ && Platform.OS === 'android' && !inapp;
  const days = usePrayerStore((s) => s.days);
  const [closed, setClosed] = useState(false);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    if (!overApps || !days.length) return;
    const lang = useAppStore.getState().language;
    if (kind === 'live') {
      // The lock screen notification, `&min=18` minutes before the prayer.
      const at = Date.now() + Number(min) * 60_000;
      const e = liveNextEntries(Date.now(), [{ date: localDayKey(new Date()), fajr: at, sunrise: at, dhuhr: at, asr: at, maghrib: at, isha: at } as DayTimes], true, lang, defaultDigitsFor(lang)).find((x) => x.prayer === prayer);
      if (e) PrayerOverlay.preview(e);
    } else if (kind === 'azkar' || kind === 'tasbeeh') PrayerOverlay.preview(azkarEntry(kind));
    else if (kind === 'excused') PrayerOverlay.preview(excusedAskEntries(Date.now(), true, lang, '21:00')[0]);
    else if (kind === 'hadith') {
      const plan = dailyHadithPlan(Date.now(), { on: true, time: '10:00' }, false);
      void loadDailyRecords(plan).then((recs) => PrayerOverlay.preview(dailyHadithEntries(plan, recs, lang)[0] ?? HADITH));
    } else {
      // The planned-time card needs a time; the preview supplies one.
      const ctx = cardContext(days, answeredKeys(trackingSince()));
      previewCard(prayer, kind, localDayKey(new Date(Date.now() + Number(day) * 86_400_000)), kind === 'anchor' ? { ...ctx, anchors: [{ prayer, cue: 'sleep', time: '20:30' }] } : ctx, !!comeback);
    }
    router.replace('/');
  }, [overApps, days, kind, comeback, prayer, day, min, router]);
  if (!__DEV__ || closed) return <Redirect href="/" />;
  if (!days.length || overApps) return null;
  if (kind === 'azkar' || kind === 'hadith' || kind === 'tasbeeh') {
    const g = kind === 'hadith' ? HADITH : azkarEntry(kind);
    return <GentleCard entry={g} onRead={() => undefined} onOpen={() => setClosed(true)} onClose={() => setClosed(true)} />;
  }
  const date = localDayKey(new Date());
  const entry = toEntry({ id: 'preview', key: `${date}|asr`, date, prayer: 'asr', kind: kind as PlannedCard['kind'], atMs: now, windowEndMs: now + 3_600_000 }, cardContext(days, answeredKeys(trackingSince())));
  entry.s.close = 'x';
  const nothing = () => undefined;
  return (
    <PrayerCard entry={entry} comeback={false} progress={kind === 'adhan' ? 0.4 : null} onStop={nothing} onClose={() => setClosed(true)} onAnswer={nothing} onUndo={nothing} onSunnah={nothing} makeUp={null} story={null} />
  );
}
