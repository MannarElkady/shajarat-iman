import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { GestureDetector, useNativeGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { backupDue } from '@/features/backup/reminder';
import { loadReminders, calendarShift, loadDayReminders } from '@/features/calendar/remindRepo';
import { dayInfo, dayNameKey } from '@/features/calendar/events';
import { centerOrder, timedCards } from '@/features/habit/center';
import { removedToday, removeToday } from '@/features/habit/centerRepo';
import { DEFAULT_PAUSE_ASK, PAUSE_ASK_KEY } from '@/features/habit/pauseAsk';
import { getDailyHadith } from '@/features/hadith/dailySettings';
import { getHadith, type HeenRecord } from '@/features/hadith/heen';
import { label } from '@/features/hadith/text';
import { hadithOfDay } from '@/features/hadith/today';
import { getCardPrefs } from '@/features/prayer/cardPrefsRepo';
import { setExcused } from '@/state/excused';
import { useCenterPan } from '@/ui/components/center/CenterDrawer';
import { centerProgress, useCenterStore, type CenterCard } from '@/ui/components/center/store';
import { useTravelCard } from '@/ui/components/center/useTravelCard';
import type { SceneKind } from '@/features/rewards/living/scenes';
import { FRIDAY_HADITH } from '@/notifications/fridayHour';
import { firstMissed } from '@/features/habit/makeup';
import { getSetting, setSetting } from '@/db/settingsRepo';

import { fitToday, LOW_GUESS, SCENE_HEIGHT, TAB_BAR_HEIGHT, useTodaySides } from '@/ui/components/todayLayout';
import { forTheMonth, openSpell } from '@/features/ramadan/owed';
import { endSpell, fasted as recordFasted, loadFastLog, loadSummary, reviewedYear } from '@/features/ramadan/owedRepo';
import { answerQuestion, isOddNight, next as nextDay, pendingQuestion, ramadanState, tonightNumber } from '@/features/ramadan/ramadan';
import { getFasts, getSuhoorMin, loadRamadanCtx, saveRamadanYears } from '@/features/ramadan/ramadanRepo';
import { pausePeriods } from '@/features/habit/pause';
import { RamadanSky } from '@/ui/components/RamadanSky';
import { nextInvitation } from '@/features/habit/invite';
import { loadAnchors } from '@/features/habit/planRepo';
import { isLighterWeek, isWeeklyDue, suggestSteps, weekKey, weekNumbers, type StepChip } from '@/features/habit/weekly';
import { fruitDates, reflectionDone, saveReflection } from '@/features/habit/weeklyRepo';
import { trackingSince } from '@/features/prayer/log';
import { isFriday, jumuahAt, jumuahEnds, nameKey } from '@/features/prayer/jumuah';
import { getJumuahTime } from '@/features/prayer/jumuahRepo';
import { recKey, remainingToday, toRecords } from '@/features/habit/ladder';
import { seasonKey } from '@/features/habit/season';
import type { Anchor } from '@/features/habit/anchors';
import { findDay, prayerState } from '@/features/prayer/times';
import { getAzkar, getAzkarDone } from '@/features/azkar/azkarRepo';
import { buildHistory } from '@/features/rewards/history';
import { syncMilestones, treeExtras } from '@/features/rewards/milestonesRepo';
import { blossomRows } from '@/features/story/storyRepo';
import { storyClock } from '@/features/story/gate';
import { useStoryStore } from '@/state/storyStore';
import type { Prayer } from '@/features/prayer/types';
import { addDays, localDayKey } from '@/lib/dates';
import { formatCountdown, localizeDigits } from '@/lib/digits';
import { useHabitStore } from '@/state/habitStore';
import { formatClock } from '@/lib/format';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { CheckText } from '@/ui/components/CheckText';
import { DayPill } from '@/ui/components/DayPill';
import { GlassIconButton } from '@/ui/components/GlassIconButton';
import { ExcusedIcon, GearIcon } from '@/ui/components/Icons';
import { EXCUSED_ROSE, ExcusedSheet } from '@/ui/components/ExcusedSheet';
import { RoseGlow } from '@/ui/components/RoseGlow';
import { showsExcused } from '@/features/profile/gender';
import { FastSheet } from '@/ui/components/FastSheet';
import { InvitationFlow } from '@/ui/components/InvitationFlow';
import { LivingTree } from '@/ui/components/LivingTree';
import { MemoryCard } from '@/ui/components/MemoryCard';
import { NaflSheet } from '@/ui/components/NaflSheet';
import { naflWindow, NAFL, type NaflKey } from '@/features/prayer/nafl';
import { PillInfoSheet } from '@/ui/components/PillInfoSheet';
import { PlanEditSheet } from '@/ui/components/PlanEditSheet';
import { WeeklySheet, weeklyLine } from '@/ui/components/WeeklySheet';
import { pluralForm } from '@/lib/plural';
import { MakeUpSheet } from '@/ui/components/MakeUpSheet';
import { StoryCard } from '@/ui/components/StoryCard';
import { TodayChips } from '@/ui/components/TodayChips';
import { PrayerRing, RING_HEIGHT, RING_WIDTH, type NaflTag, type PillRecord } from '@/ui/components/PrayerRing';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { colors, fonts, type, makeStyles, lc } from '@/ui/theme';

/** Outside Ramadan the tree has no lanterns: one shared empty list, so the tree is not rebuilt every second. */
const NO_FASTS: never[] = [];

/** The room kept for the floating tab bar (D102). */
const TAB_BAR_ROOM = 96;
/** The handle of «ما ينتظرك» on top of the tab bar. */
const HANDLE_ROOM = 12;
/** Sideways the handle sits over the end of the column of cards, which stops above it. */
const HANDLE_ROOM_SIDE = 34;
/** Sideways: the part of the 390-wide scene that must be on screen, from the top of the ring to the roots. */
const SCENE_TOP = 100;
const SCENE_BOTTOM = 565;

/** The tree's content, rebuilt only when one of its inputs changes. */
const dayKeyBack = (d: string, n: number) => localDayKey(addDays(new Date(`${d}T12:00:00`), -n));

function useTreeHistory({
  records,
  awake,
  sunnahDone,
  blossoms,
  fruits,
  petals,
  fasts,
  azkarDone,
  day,
  dayKey,
  now,
  current,
  paused,
}: Parameters<typeof buildHistory>[0]) {
  return useMemo(
    () =>
      buildHistory({
        records,
        awake,
        sunnahDone,
        blossoms,
        fruits,
        petals,
        fasts,
        azkarDone,
        day,
        dayKey,
        now,
        current,
        paused,
      }),
    [records, awake, sunnahDone, blossoms, fruits, petals, fasts, azkarDone, day, dayKey, now, current, paused],
  );
}

/**
 * Today (D2). M2: the header with the Hijri date, the prayer ring with the 5 times, the elapsed
 * arc and the countdown chip. The living tree (M5) and the roots cards (M3/M4) come later.
 */
export default function TodayScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // A phone held upright fits Today to its height; only a very small screen scrolls (the gear stays on top).
  const [belowH, setBelowH] = useState(0);
  // Tablets (M6): the whole scene (ring, tree, cards) is laid out at the 390-wide design size and scaled up
  // as one picture, so the tree is never small on a big screen. Phones keep their own width at scale 1.
  const { side, column, edge } = useTodaySides();
  const wide = width >= 600;
  const designH = SCENE_HEIGHT + belowH + TAB_BAR_ROOM + HANDLE_ROOM;
  const tabletScale = Math.max(1, Math.min((width * 0.92) / 390, (height - insets.top - insets.bottom) / designH, 2.2));
  const frameW = wide || side ? 390 : width;
  // Sideways the scene keeps its own drawing and is scaled into the space beside the column.
  const beside = width - column - edge;
  const sideScale = Math.min((height - insets.top - insets.bottom) / (SCENE_BOTTOM - SCENE_TOP), beside / 390, 1.6);
  const digits = useAppStore((s) => s.digits);
  // «أيام العذر» (D169): a bud icon beside the gear, for women only; it opens its sheet.
  const excusedShown = showsExcused(useAppStore((s) => s.gender));
  const [excusedOpen, setExcusedOpen] = useState(false);
  const { days, status, stale, refresh } = usePrayerStore();
  const [now, setNow] = useState(() => Date.now());
  // The header pill (D173) gets one Date per calendar day, so the per-second clock does not redraw it.
  const dayStamp = new Date(now).toDateString();
  const headerDate = useMemo(() => new Date(dayStamp), [dayStamp]);
  const openCalendar = useCallback(() => router.push('/calendar'), [router]);
  // The story blossoms on the tree; re-read when coming back from the reader.
  const [blossoms, setBlossoms] = useState(blossomRows);
  // Fruit (milestones) and petal days, re-read with the blossoms.
  const [extras, setExtras] = useState(treeExtras);
  // Finished azkar lists (dew drops and firefly lights), re-read when coming back from the azkar screen.
  const [azkarDone, setAzkarDone] = useState(getAzkarDone);
  // A tapped blossom or fruit opens its memory card (D-Memory).
  const [memory, setMemory] = useState<string | null>(null);
  // The Friday reflection (D89): weeks already answered, the sheet, the thanks line and the plan editor it may open.
  const [weeksDone, setWeeksDone] = useState(reflectionDone);
  const [weeklyOpen, setWeeklyOpen] = useState(false);
  const [thanks, setThanks] = useState(false);
  const [adjusting, setAdjusting] = useState<{
    prayer: Prayer;
    anchor: Anchor | null;
  } | null>(null);

  // Tick every second while Today is visible (F02 rule 6).
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      // Coming back from the reader or a card: tonight's story may have changed.
      useStoryStore.getState().refresh(usePrayerStore.getState().days);
      syncMilestones();
      setBlossoms(blossomRows());
      setExtras(treeExtras());
      setAzkarDone(getAzkarDone());
      const id = setInterval(() => setNow(Date.now()), 1000);
      return () => clearInterval(id);
    }, []),
  );

  // A new day (midnight) → make sure the needed months are there and reschedule.
  const dayKey = localDayKey(new Date(now));
  useEffect(() => {
    void refresh();
  }, [dayKey, refresh]);

  const day = findDay(days, dayKey);
  const state = prayerState(now, days);
  const name = (p: Prayer) => t(`prayers.${p}`);
  // Friday (D92, D94): the Dhuhr pill is «الجمعة» at the mosque time until Jumu'ah is over unanswered.
  const [jumuahTime, setJumuahTime] = useState(getJumuahTime);
  useFocusEffect(useCallback(() => setJumuahTime(getJumuahTime()), []));
  // The rose halo breathes only while Today is in front.
  const [inFront, setInFront] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setInFront(true);
      return () => setInFront(false);
    }, []),
  );
  const friday = day && isFriday(day.date) ? { at: jumuahAt(day, jumuahTime), ends: jumuahEnds(day, jumuahTime) } : null;

  // Today's records (F03): the pill states, the target and the 5-of-7 lines.
  const { records, awake, qada, paused, sunnahDone, sunnahUnlocked, lastInviteAt, seasonSeen } = useHabitStore();
  // Tonight's story: re-read at Isha, on a new day and whenever the records change (live unlock).
  const clock = storyClock(now, days);
  const tonight = useStoryStore((s) => s.tonight);
  const refreshStory = useStoryStore((s) => s.refresh);
  useEffect(() => {
    refreshStory(days);
  }, [refreshStory, days, clock.day, clock.afterIsha, records, awake, paused]);
  const language = useAppStore((s) => s.language);
  const qadaRequest = useHabitStore((s) => s.qadaRequest);
  const requestQada = useHabitStore((s) => s.requestQada);
  const [inviteOpen, setInviteOpen] = useState(false);
  // The sheets (D-Qada, D-PillInfo).
  // The make-up list: which row to highlight, and whether the story gate asked for it.
  const [makeUp, setMakeUp] = useState<{
    hot: number | null;
    gate: boolean;
  } | null>(null);
  const [infoFor, setInfoFor] = useState<Prayer | null>(null);
  // Duha / Qiyam (M2): the pills show only when enabled in «خطتي» or accepted by invitation.
  const recordNafl = useHabitStore((s) => s.recordNafl);
  const [naflOpen, setNaflOpen] = useState<NaflKey | null>(null);
  const [ramCtx, setRamCtx] = useState(loadRamadanCtx);
  const [fasts, setFasts] = useState(getFasts);
  useFocusEffect(
    useCallback(() => {
      setRamCtx(loadRamadanCtx());
      setFasts(getFasts());
    }, []),
  );
  const ramPhase = ramadanState(dayKey, ramCtx).phase;
  const inRamadan = ramPhase === 'ramadan';
  const naflInfo = (k: NaflKey) => {
    // After midnight the night prayer still belongs to yesterday's Isha.
    const yesterdayNight = k === 'sunnah_qiyam' && day && now < day.fajr;
    const prev = yesterdayNight ? findDay(days, localDayKey(addDays(new Date(`${dayKey}T12:00:00`), -1))) : undefined;
    const base = prev ?? day;
    if (!base) return null;
    const next = prev ? day : findDay(days, localDayKey(addDays(new Date(`${dayKey}T12:00:00`), 1)));
    const w0 = naflWindow(k, base, next?.fajr);
    // Ramadan: Taraweeh and the night prayer share this tag, from Isha on.
    const w = k === 'sunnah_qiyam' && inRamadan ? { ...w0, remindAt: Math.min(w0.remindAt, base.isha) } : w0;
    return { w, date: base.date, done: sunnahDone.has(`${base.date}|${k}`) };
  };
  // Option C (D110): a small tag under the countdown chip, only inside the prayer's window.
  const naflTag: NaflTag | null =
    NAFL.filter((k) => sunnahUnlocked.includes(k))
      .map((k) => ({ k, n: naflInfo(k) }))
      .filter(({ n }) => n !== null && now >= n.w.remindAt && now <= n.w.end)
      .map(({ k, n }): NaflTag => ({
        key: k,
        done: !!n?.done,
        label: (() => {
          const nm = k === 'sunnah_qiyam' && inRamadan ? t('ramadan.taraweeh') : t(`sunnah.line.${k}`);
          return n?.done ? nm : t('nafl.tagNow', { name: nm });
        })(),
      }))[0] ?? null;
  const naflSel = naflOpen ? naflInfo(naflOpen) : null;
  const onPill = (p: Prayer) => {
    const open = qada.find((q) => q.date === dayKey && q.prayer === p);
    if (open) setMakeUp({ hot: open.id, gate: false });
    else setInfoFor(p);
  };
  const recs = toRecords(records);
  const recordOf = (p: Prayer): PillRecord => {
    const r = recs.get(recKey(dayKey, p));
    if (!r) return undefined;
    if (r.status === 'qada_pending') return r.qadaDoneOn ? 'revived' : 'qada';
    return r.status;
  };
  // D145: the tree and ring keep their size on phones; a missed prayer is only marked (↺ badge) and the bottom card
  // opens the make-up sheet.
  const phone = !side && !wide;
  const fit = fitToday({ width, height, top: insets.top, bottom: insets.bottom, low: belowH || LOW_GUESS });
  const scale = side ? sideScale : wide ? tabletScale : fit.scale;
  const contentH = side ? height : wide ? Math.max(height, insets.top + designH * scale + insets.bottom) : fit.contentHeight;
  /** The ring's name for a prayer: «الجمعة» for Friday's Dhuhr while it applies (no qada for Jumu'ah). */
  const ringName = (p: Prayer) => t(`prayers.${nameKey(p, dayKey, { status: recs.get(recKey(dayKey, p))?.status, now, endsAt: friday?.ends })}`);
  // D139: one short line of what is left today (no numbers that grow with five prayers); the week count lives in the
  // prayer's sheet (tap its pill).
  const left = remainingToday(recs, awake, dayKey);
  const leftLine =
    left.length === 0
      ? t('today.allDone')
      : left.length === 1
        ? t('today.leftOne', { prayer: name(left[0]) })
        : t(`today.left_${pluralForm(left.length, language)}`, { n: localizeDigits(left.length, digits) });
  const nextQada = qada[0];
  /** «٢ صلاتان لم تُسجَّل · الفجر، العصر»: how many make-ups are open and which prayers (D145). */
  const qadaCardSub = () => {
    const names = [...new Set(qada.map((q) => name(q.prayer)))];
    const count = t(`today.qadaPending_${pluralForm(qada.length, language)}`, { n: localizeDigits(qada.length, digits) });
    return names.length <= 3 ? `${count} · ${names.join(language === 'ar' ? '، ' : ', ')}` : count;
  };
  // A make-up asked for from elsewhere («اقضِ الآن» on the Isha card or the Journey): the screen
  // that is in front takes the request and clears it, so the next request opens again.
  useFocusEffect(
    useCallback(() => {
      if (qadaRequest === null) return;
      // -1: the reminder strip or notification (no row asked for); otherwise the row the gate or Journey wants.
      const asked = qada.find((q) => q.id === qadaRequest);
      if (qadaRequest !== -1 && !asked) return;
      setMakeUp({ hot: asked ? asked.id : null, gate: !!asked });
      requestQada(null);
    }, [qada, qadaRequest, requestQada, setMakeUp]),
  );
  /** «اقضِ الآن» of the story gate: the open make-up of a prayer missing for tonight. */
  const makeUpForStory = () => {
    if (tonight?.kind !== 'gated') return;
    const open = qada.find((q) => q.date === tonight.day && tonight.missing.some((m) => m.prayer === q.prayer));
    if (open) setMakeUp({ hot: open.id, gate: true });
  };
  const invitation = nextInvitation({
    records: recs,
    sunnahDone,
    awake,
    unlocked: sunnahUnlocked,
    today: dayKey,
    now,
    lastInviteAt,
    paused,
  });
  const season = seasonKey(day?.hijri);
  // The tree changes at most once a minute (wilting), not with the countdown.
  const minute = Math.floor(now / 60_000);
  const current = state.current;
  const history = useTreeHistory({
    records,
    awake,
    sunnahDone,
    blossoms,
    fruits: extras.fruits,
    petals: extras.petals,
    // The lanterns belong to Ramadan (and Eid morning): they leave the tree after it (design D-Ramadan).
    fasts: ramPhase === 'none' ? NO_FASTS : fasts,
    azkarDone,
    day,
    dayKey,
    now: minute * 60_000,
    current,
    paused,
  });
  const seasonDue = !!season && season !== seasonSeen && !paused;
  // The Friday reflection: due from Dhuhr, once per week (D89). The numbers are read only while it is due.
  const weeklyDue = isWeeklyDue({
    now,
    today: dayKey,
    dhuhrAt: day?.dhuhr,
    done: weeksDone,
    paused,
  });
  const week = useMemo(() => {
    if (!weeklyDue) return null;
    const numbers = weekNumbers({
      records: recs,
      awake,
      blossomDates: blossoms.map((b) => b.date),
      fruitDates: fruitDates(),
      today: dayKey,
      since: trackingSince(),
    });
    const awakenPrayer = invitation?.kind === 'fard' ? invitation.prayer : null;
    return {
      numbers,
      lighter: isLighterWeek(numbers),
      chips: suggestSteps({
        missed: numbers.missed,
        awake,
        awakenPrayer,
        season: seasonDue,
      }),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weeklyDue, records, awake, blossoms, dayKey, seasonDue]);
  // Ramadan (M7): the state of today, the yearly question and the day's fast (a lantern on the tree).
  const ram = ramadanState(dayKey, ramCtx);
  const afterMaghrib = !!day && now >= day.maghrib;
  const ramQuestion = pendingQuestion(dayKey, afterMaghrib, ramCtx);
  // What is owed is worked out from the record each time it changes (`fastTick`).
  const [fastTick, setFastTick] = useState(0);
  const [fastSheet, setFastSheet] = useState<string[] | null>(null);
  const [fastSkip, setFastSkip] = useState(() => getSetting<string>('fastSkip', ''));
  const fasting = useMemo(
    () => ({ sum: loadSummary(dayKey, ramCtx), log: loadFastLog() }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dayKey, ramCtx, fastTick, paused, fasts],
  );
  const fastChanged = () => {
    setFasts(getFasts());
    setFastTick((n) => n + 1);
    usePrayerStore.getState().refreshSoon();
  };
  const month = fasting.sum.years[0];
  const todayFast = month?.days.find((d) => d.date === dayKey);
  const yesterday = nextDay(dayKey, -1);
  const yesterdayFast = month?.days.find((d) => d.date === yesterday);
  const spell = openSpell(dayKey, fasting.log, ramCtx);
  const spellDue = !!spell && !forTheMonth(spell.spell.reason) && !paused && !fasts.includes(dayKey);
  const fastDue = ram.phase === 'ramadan' && todayFast?.status === null && !!day && now >= day.asr;
  const yesterdayDue = !fastDue && !paused && yesterdayFast?.status === null && fastSkip !== yesterday;
  const iftarDue = ram.phase === 'ramadan' && !!day && now >= day.maghrib - 10 * 60_000 && now <= day.maghrib + 30 * 60_000;
  const eidDue = ram.phase === 'eid' && !!day && now >= day.fajr && now <= day.dhuhr;
  // After the month: the days never answered (once, and only for someone who answered some), then what is owed.
  const [reviewSeen, setReviewSeen] = useState(() => getSetting<string>('fastReviewSeen', ''));
  const unanswered = month?.days.filter((d) => d.status === null).length ?? 0;
  const lastDay = month?.days[month.days.length - 1]?.date ?? '';
  const reviewDue =
    ram.phase !== 'ramadan' && unanswered > 0 && unanswered < (month?.days.length ?? 0) && lastDay >= nextDay(dayKey, -10) && reviewedYear() !== month?.year && reviewSeen !== dayKey;
  const owedDue = ram.phase !== 'ramadan' && fasting.sum.qada + fasting.sum.fidya > 0;
  const nightNo = ram.phase === 'ramadan' ? tonightNumber(ram.day, afterMaghrib) : 0;
  const answerRamadan = (seen: boolean) => {
    if (!ramQuestion) return;
    const next = answerQuestion(ramQuestion, dayKey, seen, ramCtx);
    saveRamadanYears(next.years);
    setRamCtx(next);
  };
  const [backupClosed, setBackupClosed] = useState(() => getSetting<number | null>('backupClosed', null));
  const backupRemind = backupDue(
    [...recs.values()].filter((r) => r.status !== 'qada_pending' || r.qadaDoneOn).length,
    getSetting<number | null>('backupLast', null),
    backupClosed,
    now,
  );
  const reviewOpen = reviewDue || (reviewSeen === dayKey && ram.phase !== 'ramadan' && unanswered > 0 && reviewedYear() !== month?.year);
  /** ✕ or «تم»: the week gets its row and the card goes away for this week. */
  const closeWeek = (helped: Parameters<typeof saveReflection>[0]['helped'], step: StepChip | null) => {
    saveReflection({
      weekKey: weekKey(dayKey),
      helped,
      nextStep: step ? (step.kind === 'adjust' || step.kind === 'awaken' ? `${step.kind}:${step.prayer}` : step.kind) : null,
    });
    if (season && seasonDue) useHabitStore.getState().markSeasonSeen(season);
    setWeeksDone(reflectionDone());
    setWeeklyOpen(false);
  };
  const onWeeklyDone = (helped: Parameters<typeof closeWeek>[0], step: StepChip) => {
    closeWeek(helped, step);
    setThanks(true);
    setTimeout(() => setThanks(false), 6000);
    if (step.kind === 'review') router.push('/season');
    else if (step.kind === 'awaken') setInviteOpen(true);
    else if (step.kind === 'adjust')
      setAdjusting({
        prayer: step.prayer,
        anchor: loadAnchors().find((a) => a.prayer === step.prayer) ?? null,
      });
  };
  // The timed cards: each comes when its notification is due, and is put away for today with ✕.
  const [removedTick, setRemovedTick] = useState(0);
  useFocusEffect(useCallback(() => setRemovedTick((n) => n + 1), []));
  const timed = useMemo(
    () => {
      const reminders = loadReminders();
      return timedCards({
        now: minute * 60_000,
        today: dayKey,
        day,
        paused,
        azkar: getAzkar(),
        azkarDone,
        hadith: getDailyHadith(),
        askTime: getSetting<string>(PAUSE_ASK_KEY, DEFAULT_PAUSE_ASK),
        nafl: getCardPrefs().naflOff
          ? []
          : NAFL.filter((k) => sunnahUnlocked.includes(k)).flatMap((key) => {
              const n = naflInfo(key);
              return n ? [{ key, from: n.w.remindAt, to: n.w.end, done: n.done }] : [];
            }),
        ramadan: inRamadan,
        suhoorMin: getSuhoorMin(),
        mosque: jumuahTime,
        jumuahAnswered: recs.has(recKey(dayKey, 'dhuhr')),
        reminders,
        shift: calendarShift(),
        myDays: loadDayReminders(dayKey),
        removed: removedToday(dayKey),
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minute, day, paused, azkarDone, sunnahDone, sunnahUnlocked, records, jumuahTime, inRamadan, removedTick, dayKey],
  );
  const hadithId = timed.due.hadith ? hadithOfDay(dayKey).id : null;
  const [hadith, setHadith] = useState<{ id: string; rec: HeenRecord } | null>(null);
  useEffect(() => {
    if (!hadithId) return;
    let live = true;
    void getHadith(hadithId).then((rec) => live && rec && setHadith({ id: hadithId, rec }));
    return () => {
      live = false;
    };
  }, [hadithId]);
  const remove = (key: SceneKind) => {
    removeToday(dayKey, key);
    setRemovedTick((n) => n + 1);
  };
  const travel = useTravelCard();

  /** What each card of «ما ينتظرك» says and does. */
  const cardProps = (kind: SceneKind): Omit<CenterCard, 'kind'> | null => {
    const putAway = () => remove(kind);
    switch (kind) {
      case 'qada':
        // D145: ONE card that exists only while a prayer is waiting for make-up; it opens the make-up sheet.
        return nextQada
          ? {
              title: t('today.qadaRecord'),
              sub: qadaCardSub(),
              acts: [{ label: t('today.qadaRecordBtn'), a11y: t('today.qadaRecord'), opens: true, onPress: () => setMakeUp({ hot: firstMissed(qada)!.id, gate: false }) }],
            }
          : null;
      case 'backup':
        return {
          title: t('backup.remindTitle'),
          sub: t('backup.remindSub'),
          onClose: () => {
            setSetting('backupClosed', now);
            setBackupClosed(now);
          },
          acts: [{ label: t('backup.save'), opens: true, onPress: () => router.push('/settings/backup') }],
        };
      case 'ramadanAsk':
        return ramQuestion
          ? {
              title: t(ramQuestion.kind === 'start' ? 'ramadan.askStart' : 'ramadan.askEnd'),
              acts: [
                { label: t('ramadan.seen'), onPress: () => answerRamadan(true) },
                { label: t('ramadan.notSeen'), onPress: () => answerRamadan(false) },
              ],
            }
          : null;
      case 'iftar':
        return { title: t('ramadan.iftarTitle'), sub: t('ramadan.iftarDua'), onClose: putAway };
      case 'eid':
        return { title: t('ramadan.eidTitle'), sub: t('ramadan.eidSub', { n: localizeDigits(fasts.filter((d) => d >= dayKeyBack(dayKey, 31)).length, digits) }), onClose: putAway };
      case 'spell':
        return spell
          ? {
              title: t('fasting.spellTitle', { n: localizeDigits(spell.day, digits) }),
              sub: t('fasting.spellSub', { n: localizeDigits(spell.day, digits) }),
              acts: [
                {
                  label: t('fasting.spellBack'),
                  onPress: () => {
                    endSpell(dayKey);
                    fastChanged();
                  },
                },
              ],
            }
          : null;
      case 'fast':
      case 'fastYesterday': {
        const date = kind === 'fast' ? dayKey : yesterday;
        return {
          title: t(kind === 'fast' ? 'ramadan.fastTitle' : 'fasting.yesterday'),
          sub: kind === 'fast' ? t('ramadan.fastSub') : t('fasting.yesterdaySub', { n: localizeDigits(yesterdayFast?.day ?? 0, digits) }),
          onClose:
            kind === 'fast'
              ? undefined
              : () => {
                  setSetting('fastSkip', yesterday);
                  setFastSkip(yesterday);
                },
          acts: [
            {
              label: t('ramadan.fasted'),
              onPress: () => {
                recordFasted(date);
                fastChanged();
              },
            },
            { label: t('fasting.didNot'), opens: true, onPress: () => setFastSheet([date]) },
          ],
          foot: kind === 'fast' ? t('fasting.ate') : undefined,
        };
      }
      case 'fastReview':
        return {
          title: t('fasting.reviewCard'),
          sub: t('fasting.reviewCardSub', { n: localizeDigits(unanswered, digits) }),
          onPress: () => {
            setSetting('fastReviewSeen', dayKey);
            setReviewSeen(dayKey);
            router.push('/fasting/review' as never);
          },
        };
      case 'fastQada':
        return {
          title: fasting.sum.qada
            ? t(fasting.sum.qada === 1 ? 'fasting.leftOne' : 'fasting.leftTitle', { n: localizeDigits(fasting.sum.qada, digits) })
            : t('fasting.fidyaTitle', { n: localizeDigits(fasting.sum.fidya, digits) }),
          sub: t('fasting.leftSub'),
          onPress: () => router.push('/fasting' as never),
        };
      case 'weekly':
        // D-Weekly (priority 2, D90): one card on Friday after Dhuhr; ✕ skips this week.
        return week
          ? {
              title: weeklyLine(t, week.numbers, week.lighter, language, digits),
              sub: seasonDue ? t('season.card') : undefined,
              onClose: () => closeWeek([], null),
              closeLabel: t('weekly.skipWeek'),
              acts: [{ label: t('weekly.button'), opens: true, onPress: () => setWeeklyOpen(true) }],
            }
          : null;
      case 'invite':
        // D2 context card (priority 2): the growth loop.
        return invitation
          ? {
              title: invitation.kind === 'fard' ? t('invite.card', { prayer: name(invitation.prayer) }) : t('invite.sunnahCard', { name: t(`sunnah.name.${invitation.key}`) }),
              onPress: () => setInviteOpen(true),
            }
          : null;
      case 'season':
        return { title: t('season.card'), onPress: () => router.push('/season') };
      case 'suhoor':
        return day ? { title: t('ramadan.suhoorTitle'), sub: t('ramadan.suhoorBody', { min: localizeDigits(Math.max(1, Math.ceil((day.fajr - now) / 60_000)), digits) }), onClose: putAway } : null;
      case 'fridayHour':
        return day
          ? {
              title: t('ijaba.name'),
              sub: t('center.untilMaghrib', { time: formatClock(day.maghrib, digits) }),
              acts: [{ label: t('ijaba.read'), opens: true, onPress: () => router.push(`/hadith/h/${FRIDAY_HADITH}` as never) }],
              onClose: putAway,
            }
          : null;
      case 'duha':
      case 'qiyam': {
        const key: NaflKey = kind === 'duha' ? 'sunnah_duha' : 'sunnah_qiyam';
        const n = naflInfo(key);
        if (!n) return null;
        const taraweeh = kind === 'qiyam' && inRamadan;
        return {
          title: t(taraweeh ? 'ramadan.taraweeh' : kind === 'duha' ? 'nafl.duhaTitle' : 'nafl.qiyamTitle'),
          sub: taraweeh ? t('center.now') : t(kind === 'duha' ? 'center.duhaSub' : 'center.qiyamSub'),
          onPress: () => setNaflOpen(key),
          acts: [{ label: t('nafl.prayed'), onPress: () => recordNafl(key, n.date, true) }],
          onClose: putAway,
        };
      }
      case 'travel':
        return travel;
      case 'excused':
        return {
          title: t('excusedCard.title'),
          sub: t('excusedCard.note'),
          acts: [
            {
              label: t('excusedCard.yes'),
              onPress: () => {
                setExcused(false);
                putAway();
              },
            },
            { label: t('excusedCard.no'), onPress: putAway },
          ],
        };
      case 'azkarMorning':
      case 'azkarEvening': {
        const time = kind === 'azkarMorning' ? 'morning' : 'evening';
        return { title: t(`azkar.${time}`), sub: t(`azkar.${time}Title`), onPress: () => router.push(`/azkar?time=${time}` as never), onClose: putAway };
      }
      case 'hadith': {
        if (!hadith || hadith.id !== hadithId) return null;
        const rec = language === 'en' && hadith.rec.en?.x ? hadith.rec.en : hadith.rec;
        return { title: t('dailyHadith.title'), text: rec.x, sub: label(rec.k), onPress: () => router.push(`/hadith/h/${hadith.id}` as never), onClose: putAway };
      }
      case 'jumuah':
        return { title: t('center.jumuahTitle'), sub: t('jumuah.reminderBody'), onPress: () => router.push('/mushaf/18' as never), onClose: putAway };
      case 'tomorrowFast': {
        if (!timed.tomorrow) return null;
        const info = dayInfo(timed.tomorrow.date, calendarShift());
        const name = info ? dayNameKey(info) : null;
        const what = timed.tomorrow.ids.length ? t(`calendar.fast_${timed.tomorrow.ids[0]}`) : name ? t(name) : null;
        if (!what) return null;
        const sunnah = timed.tomorrow.ids.length ? undefined : info?.sunnah[0];
        return { title: t('calendar.remindTitle', { what }), sub: sunnah ? t(`calendar.sn_${sunnah}`) : t('calendar.remindBody'), onPress: openCalendar, onClose: putAway };
      }
      case 'occasion':
        return timed.occasion ? { title: t(`calendar.occT_${timed.occasion}`), sub: t(`calendar.occB_${timed.occasion}`), onPress: openCalendar, onClose: putAway } : null;
    }
  };

  // What is due, in the drawer's order. The timed ones are decided above; the others by what is waiting.
  const centerCards = (): CenterCard[] =>
    centerOrder({
      ...timed.due,
      travel: !!travel,
      qada: !!nextQada,
      ramadanAsk: !!ramQuestion,
      iftar: iftarDue && !removedToday(dayKey).includes('iftar'),
      eid: eidDue && !removedToday(dayKey).includes('eid'),
      spell: spellDue,
      fast: fastDue,
      fastYesterday: yesterdayDue,
      fastReview: reviewOpen,
      fastQada: owedDue,
      weekly: !!week,
      invite: !!invitation,
      season: seasonDue,
      backup: backupRemind,
    }).flatMap((kind) => {
      const p = cardProps(kind);
      return p ? [{ kind, ...p }] : [];
    });

  // The drawer is drawn above the tab bar; a swipe up on Today (from the end of a tall page) opens it too.
  const setCenter = useCenterStore((s) => s.set);
  useLayoutEffect(() => {
    setCenter(inFront ? { cards: centerCards() } : null);
  });
  const atEnd = useSharedValue(true);
  const pageScroll = useNativeGesture({});
  const pageSwipe = useCenterPan({ height, ready: atEnd, simultaneousWith: pageScroll });
  const pageGesture = useSimultaneousGestures(pageScroll, pageSwipe);
  // The tree lifts and settles back as the drawer rises.
  const lift = useAnimatedStyle(() => {
    const p = side ? 0 : centerProgress.get();
    return { transform: [{ translateY: -70 * p }, { scale: 1 - 0.07 * p }] };
  });
  // On Friday the countdown runs to Jumu'ah (the mosque time if set, D94).
  const nextAt = state.next && state.next.prayer === 'dhuhr' && friday ? friday.at : state.next?.at;
  const remaining = nextAt !== undefined ? Math.round((nextAt - now) / 1000) : null;
  const countdown = remaining !== null ? formatCountdown(remaining, digits) : null;

  // Only the story stays under the tree (design «بطاقة خاصة لكل شيء»); everything else waits in «ما ينتظرك».
  const statusAndStory = (
    <>
      <View style={styles.status}>
        {status === 'loading' ? <AppText style={styles.statusText}>{t('today.loading')}</AppText> : null}
        {status === 'offline' ? (
          <View style={styles.offline}>
            <AppText style={styles.offlineText}>{t('today.offline')}</AppText>
            <Pressable accessibilityRole="button" onPress={() => void refresh()} style={styles.retry}>
              <AppText style={styles.retryText}>{t('today.retry')}</AppText>
            </Pressable>
          </View>
        ) : null}
        {status === 'ready' && stale ? <AppText style={styles.staleText}>{t('today.stale')}</AppText> : null}
        {status === 'ready' && paused ? <AppText style={styles.weekLine}>{t('today.paused')}</AppText> : null}
        {thanks || (status === 'ready' && !paused && awake.length) ? (
          <View style={styles.target}>
            <View style={styles.plate}>
              <CheckText style={styles.targetLine} color={colors.text} size={15}>
                {thanks ? t('weekly.thanks') : leftLine}
              </CheckText>
            </View>
            {ram.phase === 'ramadan' && ram.lastTen && isOddNight(nightNo) ? (
              <AppText style={styles.weekLine}>{t('ramadan.qadr', { n: localizeDigits(nightNo, digits) })}</AppText>
            ) : null}
          </View>
        ) : null}
      </View>

      {status === 'ready' ? <StoryCard onMakeUp={makeUpForStory} /> : null}
    </>
  );
  const headerParts = (
    <>
      <DayPill date={headerDate} hijri={day?.hijri} t={t} digits={digits} onPress={openCalendar} />
      {excusedShown ? (
        <View style={styles.excused}>
          {paused ? <RoseGlow size={120} active={inFront} /> : null}
          <GlassIconButton label={t('excused.title')} onPress={() => setExcusedOpen(true)} style={paused ? styles.excusedOn : null}>
            <ExcusedIcon color={paused ? lc(EXCUSED_ROSE) : lc('#DCE3DE')} />
            {paused ? <View style={styles.excusedDot} /> : null}
          </GlassIconButton>
        </View>
      ) : null}
      <GlassIconButton label={t('common.settings')} onPress={() => router.push('/settings')}>
        <GearIcon color={lc('#DCE3DE')} />
      </GlassIconButton>
    </>
  );

  return (
    <ScreenBackground narrow={false}>
      <GestureDetector gesture={pageGesture}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        bounces={false}
        contentContainerStyle={{ height: contentH }}
        scrollEventThrottle={32}
        onScroll={(e) => atEnd.set(e.nativeEvent.contentOffset.y >= contentH - e.nativeEvent.layoutMeasurement.height - 4)}
        onLayout={(e) => atEnd.set(contentH <= e.nativeEvent.layout.height + 4)}
      >
        <Animated.View style={[StyleSheet.absoluteFill, lift]} pointerEvents="box-none">
        {season ? (
          // The soft morning light of a season day (D-Season).
          <Svg width="100%" height={420} style={styles.seasonLight} pointerEvents="none">
            <Defs>
              <RadialGradient id="todaySeason" cx="50%" cy="25%" r="65%">
                <Stop offset="0" stopColor={lc('#FFD696')} stopOpacity={0.24} />
                <Stop offset="1" stopColor={lc('#FFD696')} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#todaySeason)" />
          </Svg>
        ) : null}
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            top: side ? insets.top - SCENE_TOP * scale : phone ? fit.sceneTop : insets.top,
            start: side ? edge / 2 + (beside - frameW) / 2 : (width - frameW) / 2,
            width: frameW,
            height: phone ? SCENE_HEIGHT : designH,
            transform: [{ scale }],
            transformOrigin: '50% 0%',
          }}
        >
          <LivingTree input={history} width={frameW} top={0} onElement={setMemory} />

          <View style={[styles.ring, { top: 0, left: (frameW - RING_WIDTH) / 2 }]} pointerEvents="box-none">
            {days.length > 0 ? (
              <PrayerRing
                day={day}
                state={state}
                now={now}
                prayerName={ringName}
                formatTime={(ms) => formatClock(ms, digits)}
                timeOf={friday ? (p) => (p === 'dhuhr' && ringName(p) === t('prayers.jumuah') ? friday.at : day![p]) : undefined}
                nowLabel={t('today.now')}
                countdown={countdown}
                untilLabel={
                  state.next
                    ? ram.phase === 'ramadan' && state.next.prayer === 'maghrib'
                      ? t('ramadan.untilIftar')
                      : t('today.until', { prayer: ringName(state.next.prayer) })
                    : null
                }
                countdownA11y={
                  state.next && countdown
                    ? t('today.remaining', {
                        prayer: ringName(state.next.prayer),
                        time: countdown,
                      })
                    : null
                }
                recordOf={recordOf}
                awake={awake}
                qadaLabel={t('qada.chip')}
                onPillPress={onPill}
                nameScale={phone ? 1 / scale : 1}
                nafl={naflTag}
                onNaflPress={setNaflOpen}
              />
            ) : null}
          </View>

          {/* The text under the ring, then the one context card: stacked, so a two-line week line never hides under it. */}
          {wide && !side ? (
            <View style={[styles.below, { top: SCENE_HEIGHT }]} pointerEvents="box-none" onLayout={(e) => setBelowH(Math.ceil(e.nativeEvent.layout.height))}>
              {statusAndStory}
            </View>
          ) : null}
        </View>
        {/* On a phone the words keep their size while the scene above them is fitted to the screen. */}
        {phone ? (
          <View style={[styles.below, { top: fit.lowTop }]} pointerEvents="box-none" onLayout={(e) => setBelowH(Math.ceil(e.nativeEvent.layout.height))}>
            {statusAndStory}
          </View>
        ) : null}
        </Animated.View>
      </ScrollView>
      </GestureDetector>

      {ram.phase === 'ramadan' ? <RamadanSky width={width} top={insets.top - 6} /> : null}
      {side ? (
        // The column beside the scene: date, chips, goal line, the cards (they scroll on their own); the tab bar is under it.
        <View style={[styles.column, { width: column, end: edge, top: insets.top + 8, bottom: insets.bottom + TAB_BAR_HEIGHT + 14 + HANDLE_ROOM_SIDE }]}>
          <View style={styles.columnHeader}>
            {headerParts}
          </View>
          <TodayChips inline />
          <ScrollView showsVerticalScrollIndicator={false} overScrollMode="never" contentContainerStyle={styles.columnCards}>
            {statusAndStory}
          </ScrollView>
        </View>
      ) : (
        <View style={[styles.header, { paddingTop: insets.top + 18 }]} pointerEvents="box-none">
          {headerParts}
        </View>
      )}
      <FastSheet
        dates={fastSheet}
        today={dayKey}
        ctx={ramCtx}
        onClose={() => setFastSheet(null)}
        onSaved={fastChanged}
        // One sheet closes before the next opens.
        onExcused={() => setTimeout(() => setExcusedOpen(true), 350)}
      />
      {excusedShown ? <ExcusedSheet visible={excusedOpen} onClose={() => setExcusedOpen(false)} /> : null}
      {side ? null : <TodayChips top={insets.top + 18 + 52} />}
      {week ? (
        <WeeklySheet
          visible={weeklyOpen}
          numbers={week.numbers}
          lighter={week.lighter}
          season={seasonDue}
          chips={week.chips}
          onClose={() => setWeeklyOpen(false)}
          onDone={onWeeklyDone}
        />
      ) : null}
      <PlanEditSheet
        prayer={adjusting?.prayer ?? null}
        anchor={adjusting?.anchor ?? null}
        onClose={() => setAdjusting(null)}
        onSaved={() => {
          setAdjusting(null);
          void usePrayerStore.getState().refresh();
        }}
      />
      {inviteOpen && invitation ? <InvitationFlow invitation={invitation} onClose={() => setInviteOpen(false)} /> : null}

      <MemoryCard
        id={memory}
        onClose={() => setMemory(null)}
        onRead={(unitId, part) => {
          setMemory(null);
          router.push({
            pathname: '/story/[unitId]/[part]',
            params: { unitId, part: String(part) },
          });
        }}
      />
      <MakeUpSheet visible={makeUp !== null} hot={makeUp?.hot ?? null} gate={makeUp?.gate ?? false} today={dayKey} onClose={() => setMakeUp(null)} />
      <NaflSheet
        nafl={naflOpen}
        window={naflSel?.w ?? null}
        done={!!naflSel?.done}
        onRecord={() => naflSel && naflOpen && recordNafl(naflOpen, naflSel.date, true)}
        onUndo={() => naflSel && naflOpen && recordNafl(naflOpen, naflSel.date, false)}
        onClose={() => setNaflOpen(null)}
      />
      <PillInfoSheet
        prayer={infoFor}
        day={day}
        now={now}
        isNow={infoFor !== null && state.current === infoFor}
        onClose={() => setInfoFor(null)}
        title={infoFor ? ringName(infoFor) : undefined}
        at={infoFor === 'dhuhr' && friday && ringName('dhuhr') === t('prayers.jumuah') ? friday.at : undefined}
      />
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    seasonLight: { position: 'absolute', top: 0, left: 0, right: 0 },
    ring: { position: 'absolute', width: RING_WIDTH, height: RING_HEIGHT },
    header: {
      position: 'absolute',
      top: 0,
      start: 0,
      end: 0,
      paddingHorizontal: 20,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    excused: { marginEnd: 10 },
    // On: the rose rim and a small dot (design §٥١); the breathing halo behind it is `RoseGlow` (§٥٧, both platforms).
    excusedOn: { borderColor: 'rgba(244,182,168,0.75)', backgroundColor: 'rgba(70,40,38,0.75)' },
    excusedDot: { position: 'absolute', top: 3, end: 3, width: 9, height: 9, borderRadius: 4.5, backgroundColor: EXCUSED_ROSE },
    below: { position: 'absolute', start: 22, end: 22, gap: 10 },
    column: { position: 'absolute', gap: 8 },
    columnHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    columnCards: { gap: 10 },
    status: { minHeight: 50, alignItems: 'center' },
    statusText: { ...type.small, color: colors.textMuted },
    staleText: { ...type.caption, color: colors.textFaint },
    offline: {
      alignSelf: 'stretch',
      minHeight: 60,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 20,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.borderMuted,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    offlineText: { flex: 1, fontSize: 15, lineHeight: 24, color: colors.text },
    retry: {
      height: 44,
      paddingHorizontal: 16,
      borderRadius: 22,
      backgroundColor: 'rgba(46,74,63,0.95)',
      justifyContent: 'center',
    },
    retryText: {
      fontFamily: fonts.semibold,
      fontSize: 14,
      lineHeight: 22,
      color: colors.textStrong,
    },
    target: { alignItems: 'center', gap: 6 },
    // The line sits on the roots, so it rests on a soft plate (dark glass at night, dawn paper in light: only the colours differ).
    plate: { paddingHorizontal: 14, borderRadius: 18, backgroundColor: 'rgba(10,20,16,0.78)' },
    targetLine: {
      fontFamily: fonts.semibold,
      fontSize: 17,
      lineHeight: 27,
      color: colors.text,
      textShadowColor: 'rgba(0,0,0,0.85)',
      textShadowRadius: 10,
    },
    weekLine: {
      textAlign: 'center',
      fontSize: 14,
      lineHeight: 22,
      color: colors.textMuted,
      textShadowColor: 'rgba(0,0,0,0.85)',
      textShadowRadius: 10,
      overflow: 'hidden',
      alignSelf: 'center',
      paddingHorizontal: 14,
      borderRadius: 11,
      backgroundColor: 'rgba(10,20,16,0.78)',
    },
  }),
);
