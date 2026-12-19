import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { pickContextCard } from '@/features/habit/contextCard';
import { answerQuestion, isOddNight, missedFastDays, pendingQuestion, ramadanDays, ramadanState, tonightNumber } from '@/features/ramadan/ramadan';
import { getFasts, getFastsMadeUp, loadRamadanCtx, saveRamadanYears, setFast, setFastsMadeUp } from '@/features/ramadan/ramadanRepo';
import { pausePeriods } from '@/features/habit/pause';
import { RamadanCard } from '@/ui/components/RamadanCard';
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
import { getAzkarDone } from '@/features/azkar/azkarRepo';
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
import { TravelCard } from '@/ui/components/TravelCard';
import { PrayerRing, RING_HEIGHT, RING_WIDTH, type NaflTag, type PillRecord } from '@/ui/components/PrayerRing';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { colors, fonts, type, makeStyles, lc } from '@/ui/theme';

/** Outside Ramadan the tree has no lanterns: one shared empty list, so the tree is not rebuilt every second. */
const NO_FASTS: never[] = [];

/** Where the text under the ring starts, and the room kept for the floating tab bar (D102). */
const BELOW_TOP = 528;
const TAB_BAR_ROOM = 96;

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
  // On a short screen the ring, the tree and the cards need more than the screen: the page scrolls (the gear stays on top).
  const [belowH, setBelowH] = useState(0);
  // Tablets (M6): the whole scene (ring, tree, cards) is laid out at the 390-wide design size and scaled up
  // as one picture, so the tree is never small on a big screen. Phones keep their own width at scale 1.
  const wide = width >= 600;
  const designH = BELOW_TOP + belowH + TAB_BAR_ROOM;
  const tabletScale = Math.max(1, Math.min((width * 0.92) / 390, (height - insets.top - insets.bottom) / designH, 2.2));
  const frameW = wide ? 390 : width;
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
  const scale = wide ? tabletScale : 1;
  const contentH = Math.max(height, insets.top + designH * scale + insets.bottom);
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
  const fastDue = ram.phase === 'ramadan' && !fasts.includes(dayKey) && !!day && now >= day.asr && !paused;
  const iftarDue = ram.phase === 'ramadan' && !!day && now >= day.maghrib - 10 * 60_000 && now <= day.maghrib + 30 * 60_000;
  const eidDue = ram.phase === 'eid' && !!day && now >= day.fajr && now <= day.dhuhr;
  // Make-up fasts: Ramadan days spent in a pause and not fasted, offered after Ramadan (no pressure, no loss).
  const [madeUp, setMadeUp] = useState(getFastsMadeUp);
  const fastsLeft = ram.phase !== 'none' ? 0 : Math.max(0, missedFastDays(ramadanDays(dayKey, ramCtx), pausePeriods(), fasts).length - madeUp);
  const fastQadaDue = fastsLeft > 0 && !paused;
  const nightNo = ram.phase === 'ramadan' ? tonightNumber(ram.day, afterMaghrib) : 0;
  const answerRamadan = (seen: boolean) => {
    if (!ramQuestion) return;
    const next = answerQuestion(ramQuestion, dayKey, seen, ramCtx);
    saveRamadanYears(next.years);
    setRamCtx(next);
  };
  // At most one context card (08 §Today).
  const card = pickContextCard({
    qada: !!nextQada,
    ramadanAsk: !!ramQuestion,
    iftar: iftarDue,
    eid: eidDue,
    fast: fastDue,
    fastQada: fastQadaDue,
    weekly: !!week,
    invite: !!invitation,
    season: seasonDue,
  });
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
  // On Friday the countdown runs to Jumu'ah (the mosque time if set, D94).
  const nextAt = state.next && state.next.prayer === 'dhuhr' && friday ? friday.at : state.next?.at;
  const remaining = nextAt !== undefined ? Math.round((nextAt - now) / 1000) : null;
  const countdown = remaining !== null ? formatCountdown(remaining, digits) : null;

  return (
    <ScreenBackground narrow={false}>
      <ScrollView showsVerticalScrollIndicator={false} overScrollMode="never" bounces={false} contentContainerStyle={{ height: contentH }}>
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
            top: insets.top,
            left: (width - frameW) / 2,
            width: frameW,
            height: designH,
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
                nafl={naflTag}
                onNaflPress={setNaflOpen}
              />
            ) : null}
          </View>

          {/* The text under the ring, then the one context card: stacked, so a two-line week line never hides under it. */}
          <View style={[styles.below, { top: BELOW_TOP }]} pointerEvents="box-none" onLayout={(e) => setBelowH(Math.ceil(e.nativeEvent.layout.height))}>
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
              {status === 'ready' && !paused && awake.length ? (
                <View style={styles.target}>
                  <View style={styles.plate}>
                    <CheckText style={styles.targetLine} color={colors.text} size={15}>
                      {leftLine}
                    </CheckText>
                  </View>
                  {ram.phase === 'ramadan' && ram.lastTen && isOddNight(nightNo) ? (
                    <AppText style={styles.weekLine}>{t('ramadan.qadr', { n: localizeDigits(nightNo, digits) })}</AppText>
                  ) : null}
                </View>
              ) : null}
            </View>

            <TravelCard />
            {status === 'ready' ? <StoryCard onMakeUp={makeUpForStory} /> : null}

            {card === 'qada' && nextQada ? (
              // D145: ONE card that exists only while a prayer is waiting for make-up; it opens the make-up sheet.
              <View style={styles.qadaCard}>
                <View style={styles.qadaTextCol}>
                  <AppText style={styles.qadaTitle}>{t('today.qadaRecord')}</AppText>
                  <AppText style={styles.qadaSub}>{qadaCardSub()}</AppText>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('today.qadaRecord')}
                  onPress={() => setMakeUp({ hot: nextQada.id, gate: false })}
                  style={styles.qadaBtnWrap}
                >
                  <LinearGradient colors={[colors.goldLight, colors.goldDeep]} style={styles.qadaBtn}>
                    <AppText style={styles.qadaBtnText}>{t('today.qadaRecordBtn')}</AppText>
                  </LinearGradient>
                </Pressable>
              </View>
            ) : null}

            {card === 'ramadanAsk' && ramQuestion ? (
              <RamadanCard
                title={t(ramQuestion.kind === 'start' ? 'ramadan.askStart' : 'ramadan.askEnd')}
                actions={[
                  { label: t('ramadan.seen'), primary: true, onPress: () => answerRamadan(true) },
                  { label: t('ramadan.notSeen'), onPress: () => answerRamadan(false) },
                ]}
              />
            ) : null}

            {card === 'iftar' ? <RamadanCard title={t('ramadan.iftarTitle')} sub={t('ramadan.iftarDua')} actions={[]} /> : null}

            {card === 'eid' ? (
              <RamadanCard
                title={t('ramadan.eidTitle')}
                sub={t('ramadan.eidSub', { n: localizeDigits(fasts.filter((d) => d >= dayKeyBack(dayKey, 31)).length, digits) })}
                actions={[]}
              />
            ) : null}

            {card === 'fastQada' ? (
              <RamadanCard
                title={t('ramadan.qadaTitle', { n: localizeDigits(fastsLeft, digits) })}
                sub={t('ramadan.qadaSub')}
                actions={[
                  {
                    label: t('ramadan.qadaDone'),
                    primary: true,
                    onPress: () => {
                      setFastsMadeUp(madeUp + 1);
                      setMadeUp(madeUp + 1);
                    },
                  },
                ]}
              />
            ) : null}

            {card === 'fast' ? (
              <RamadanCard
                title={t('ramadan.fastTitle')}
                sub={t('ramadan.fastSub')}
                actions={[
                  {
                    label: t('ramadan.fasted'),
                    primary: true,
                    onPress: () => {
                      setFast(dayKey, true);
                      setFasts(getFasts());
                    },
                  },
                ]}
              />
            ) : null}

            {card === 'weekly' && week ? (
              // D-Weekly (priority 2, D90): one card on Friday after Dhuhr; ✕ skips this week.
              <View style={styles.weeklyCard}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('weekly.skipWeek')}
                  hitSlop={10}
                  onPress={() => closeWeek([], null)}
                  style={styles.weeklyX}
                >
                  <AppText style={styles.weeklyXText}>✕</AppText>
                </Pressable>
                {seasonDue ? <AppText style={styles.weeklySeason}>{t('season.card')}</AppText> : null}
                <AppText style={styles.cardText}>{weeklyLine(t, week.numbers, week.lighter, language, digits)}</AppText>
                <Pressable accessibilityRole="button" onPress={() => setWeeklyOpen(true)} style={[styles.qadaBtnWrap, styles.weeklyBtnWrap]}>
                  <LinearGradient colors={[colors.goldLight, colors.goldDeep]} style={[styles.qadaBtn, styles.weeklyBtn]}>
                    <AppText numberOfLines={1} style={styles.qadaBtnText}>
                      {t('weekly.button')}
                    </AppText>
                  </LinearGradient>
                </Pressable>
              </View>
            ) : null}
            {thanks && !card ? (
              <View style={styles.weeklyCard}>
                <AppText style={styles.cardText}>{t('weekly.thanks')}</AppText>
              </View>
            ) : null}
            {card === 'invite' && invitation ? (
              // D2 context card (priority 2): the growth loop.
              <Pressable accessibilityRole="button" onPress={() => setInviteOpen(true)} style={styles.inviteCard}>
                <AppText style={styles.cardText}>
                  {invitation.kind === 'fard'
                    ? t('invite.card', { prayer: name(invitation.prayer) })
                    : t('invite.sunnahCard', {
                        name: t(`sunnah.name.${invitation.key}`),
                      })}
                </AppText>
              </Pressable>
            ) : null}
            {card === 'season' ? (
              <Pressable accessibilityRole="button" onPress={() => router.push('/season')} style={styles.seasonCard}>
                <AppText style={styles.cardText}>{t('season.card')}</AppText>
              </Pressable>
            ) : null}
          </View>
        </View>
      </ScrollView>

      {ram.phase === 'ramadan' ? <RamadanSky width={width} top={insets.top - 6} /> : null}
      <View style={[styles.header, { paddingTop: insets.top + 18 }]} pointerEvents="box-none">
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
      </View>
      {excusedShown ? <ExcusedSheet visible={excusedOpen} onClose={() => setExcusedOpen(false)} /> : null}
      <TodayChips top={insets.top + 18 + 52} />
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
    inviteCard: {
      minHeight: 60,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 20,
      backgroundColor: 'rgba(31,41,32,0.95)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.5)',
      justifyContent: 'center',
    },
    seasonCard: {
      minHeight: 60,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 20,
      backgroundColor: 'rgba(18,34,28,0.94)',
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.3)',
      justifyContent: 'center',
    },
    weeklyCard: {
      minHeight: 60,
      paddingVertical: 12,
      paddingHorizontal: 18,
      borderRadius: 20,
      backgroundColor: 'rgba(31,41,32,0.95)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.5)',
      gap: 8,
      alignItems: 'center',
    },
    weeklyX: {
      position: 'absolute',
      top: 2,
      start: 6,
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
    },
    weeklyXText: { fontSize: 14, color: colors.textSubtle },
    weeklySeason: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.gold,
      textAlign: 'center',
    },
    cardText: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.text,
      textAlign: 'center',
    },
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
    qadaCard: {
      minHeight: 60,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 20,
      backgroundColor: 'rgba(30,30,20,0.94)',
      borderWidth: 1,
      borderColor: 'rgba(199,168,106,0.38)',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    qadaTextCol: { flex: 1 },
    qadaTitle: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24, color: colors.qadaText },
    qadaSub: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    qadaBtnWrap: { borderRadius: 22 },
    qadaBtn: {
      minWidth: 76,
      height: 44,
      paddingHorizontal: 14,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    weeklyBtnWrap: { alignSelf: 'stretch' },
    weeklyBtn: { paddingHorizontal: 24 },
    qadaBtnText: {
      fontFamily: fonts.bold,
      fontSize: 15,
      lineHeight: 22,
      color: '#1A1F18',
    },
  }),
);
