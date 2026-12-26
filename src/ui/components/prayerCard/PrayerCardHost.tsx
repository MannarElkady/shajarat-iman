/**
 * Puts the prayer card on screen on iPhone: when the app opens or comes back during an unanswered
 * prayer's time, and at each card's own time while it is open. The adhan plays with it, from where
 * it would be by now (the alarm or the notification that brought the person here has stopped).
 */
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { OverlayEntry } from '../../../../modules/prayer-overlay';
import { gainFor, soundFor } from '@/features/habit/sound';
import { alertsFor } from '@/features/prayer/alerts';
import { cardOf, shownAs, DEFAULT_CARD_PREFS } from '@/features/prayer/cardPrefs';
import { currentCard } from '@/features/prayer/currentCard';
import { getAzkar, getAzkarDone, getTasbeeh, recordAzkarDone } from '@/features/azkar/azkarRepo';
import { DEFAULT_PAUSE_ASK, PAUSE_ASK_KEY } from '@/features/habit/pauseAsk';
import { getDailyHadith } from '@/features/hadith/dailySettings';
import { getSetting } from '@/db/settingsRepo';
import { currentGentle } from '@/features/prayer/currentGentle';
import { answeredKeys, ingestAnswers, prayedKeys, trackingSince, undoAnswer } from '@/features/prayer/log';
import { azkarEntries } from '@/notifications/azkar';
import { toEntry, type CardContext } from '@/notifications/cards';
import { dailyHadithEntries, dailyHadithPlan, loadDailyRecords } from '@/notifications/dailyHadith';
import { excusedAskEntries } from '@/notifications/excusedAsk';
import { fastAskEntries } from '@/notifications/fastAsk';
import { naflCards, toNaflEntry } from '@/notifications/nafl';
import { cardContext, usePrayerStore } from '@/state/prayerStore';
import { useSoundStore } from '@/state/soundStore';

import { playAdhan } from './adhanPlayer';
import { GentleCard } from './GentleCard';
import { PrayerCard, type CardStatus } from './PrayerCard';
import { markSeen, wasSeen } from './seen';

type Shown = { entry: OverlayEntry; comeback: boolean; logged: Set<string>; round: number };

/** Cards closed or answered in this run of the app: not shown again. */
const done = new Set<string>();

const DAY = 24 * 60 * 60_000;

/** The gentle cards from a day back, so those already due are among them. */
async function gentleEntries(now: number, ctx: CardContext, logged: Set<string>) {
  const paused = !!ctx.paused;
  const excused = excusedAskEntries(now - DAY, paused, ctx.lang, getSetting<string>(PAUSE_ASK_KEY, DEFAULT_PAUSE_ASK));
  if (paused) return excused;
  const days = ctx.days ?? [];
  const plan = dailyHadithPlan(now - DAY / 8, getDailyHadith(), false);
  const hadith = dailyHadithEntries(plan, await loadDailyRecords(plan).catch(() => ({})), ctx.lang);
  const done = new Set(getAzkarDone());
  const azkar = azkarEntries(now - DAY / 8, days, ctx.lang, ctx.azkar ?? getAzkar(), ctx.tasbeeh ?? getTasbeeh()).filter((e) => e.kind !== 'azkar' || !done.has(`${e.date}|${e.s.time}`));
  const nafl = naflCards(now - DAY, days, ctx.sunnah ?? [], logged).map((c) => toNaflEntry(c, ctx));
  const fasting = fastAskEntries(now - DAY / 2, ctx.lang, getSetting<string>(PAUSE_ASK_KEY, DEFAULT_PAUSE_ASK));
  return [...excused, ...fasting, ...hadith, ...azkar, ...nafl];
}

async function lookNow(now: number): Promise<{ shown: Shown | null; nextAt: number | null }> {
  const { days } = usePrayerStore.getState();
  const logged = answeredKeys(trackingSince());
  const ctx = cardContext(days, logged);
  if (!days.length) return { shown: null, nextAt: null };
  const alerts = ctx.alerts;
  const { card, nextAt: nextPrayer } = currentCard(now, days, {
    logged,
    anchorTimes: Object.fromEntries((ctx.anchors ?? []).map((a) => [a.prayer, a.time])),
    jumuahTime: ctx.jumuahTime,
    alerts: alerts ? (p) => alertsFor(alerts, p) : undefined,
  });
  const prefs = ctx.cards ?? DEFAULT_CARD_PREFS;
  // Set to «notification only»: the notification still comes, the card in the app does not.
  const inApp = (kind: OverlayEntry['kind']) => {
    const id = cardOf(kind);
    return !id || shownAs(prefs, id) === 'card';
  };
  const gentle = currentGentle(now, (await gentleEntries(now, ctx, logged)).filter((e) => inApp(e.kind) && !(e.kind === 'nafl' && prefs.naflOff)), wasSeen);
  const times = [nextPrayer, gentle.nextAt].filter((t): t is number => !!t);
  const nextAt = times.length ? Math.min(...times) : null;
  if (ctx.paused || !card || done.has(card.id) || !inApp(card.kind)) return { shown: gentle.entry ? { entry: gentle.entry, comeback: false, logged, round: 0 } : null, nextAt };
  const entry = toEntry(card, ctx);
  const comeback = card.kind === 'adhan' && !!entry.s.prevKey && !prayedKeys(trackingSince()).has(entry.s.prevKey);
  return { shown: { entry, comeback, logged, round: 0 }, nextAt };
}

export function PrayerCardHost() {
  const router = useRouter();
  const days = usePrayerStore((s) => s.days);
  const [shown, setShown] = useState<Shown | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const stopSound = useRef<() => void>(() => undefined);
  const current = useRef<Shown | null>(null);
  const answered = useRef(false);

  const show = useCallback((next: Shown | null) => {
    current.current = next;
    answered.current = false;
    setShown(next);
    stopSound.current();
    setProgress(null);
    const e = next?.entry;
    if (!e || e.kind !== 'adhan') return;
    const sound = useSoundStore.getState();
    const chosen = soundFor(e.prayer as Parameters<typeof soundFor>[0], sound);
    stopSound.current = playAdhan({
      sound: chosen.sound,
      customPath: chosen.customPath,
      from: (Date.now() - e.atMs) / 1000,
      onSilent: sound.onSilent,
      volume: gainFor(e.prayer as Parameters<typeof gainFor>[0], sound),
      onProgress: setProgress,
    }).stop;
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let live = true;
    const look = async () => {
      if (timer) clearTimeout(timer);
      // An answered card stays until it closes itself: its «تراجع» is still open.
      if (answered.current) return;
      const { shown: next, nextAt } = await lookNow(Date.now());
      if (!live || answered.current) return;
      if (timer) clearTimeout(timer);
      if (next?.entry.id !== current.current?.entry.id) show(next);
      if (nextAt) timer = setTimeout(look, Math.min(nextAt - Date.now() + 500, 60 * 60_000));
    };
    void look();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void look();
    });
    return () => {
      live = false;
      sub.remove();
      if (timer) clearTimeout(timer);
    };
  }, [days, show]);

  useEffect(() => () => stopSound.current(), []);

  if (!shown) return null;
  const e = shown.entry;
  const s = e.s;
  const close = () => {
    done.add(e.id);
    if (e.kind === 'nafl') markSeen(e.id);
    show(null);
  };
  const changed = () => void usePrayerStore.getState().refresh();

  if (e.kind === 'azkar' || e.kind === 'hadith' || e.kind === 'excused' || e.kind === 'fastback' || e.kind === 'tasbeeh') {
    const leave = () => {
      markSeen(e.id);
      show(null);
    };
    return (
      <GentleCard
        key={e.id}
        entry={e}
        onClose={leave}
        onRead={() => {
          recordAzkarDone(e.date, e.s.time === 'evening' ? 'evening' : 'morning');
          changed();
        }}
        onOpen={() => {
          leave();
          router.push(e.s.link.replace('shajaratiman:/', '') as never);
        }}
      />
    );
  }
  const answer = (status: CardStatus) => {
    answered.current = true;
    ingestAnswers([{ date: e.date, prayer: e.prayer, status, source: 'app', atMs: Date.now() }]);
    changed();
  };

  // The make-up and story lines name only what is still open.
  const go = (path: '/makeup' | '/tonight') => () => {
    close();
    router.push(path);
  };
  const open = (JSON.parse(s.makeUpKeys || '[]') as string[]).filter((k) => !shown.logged.has(k));
  const makeUpText = open.length === 1 ? (JSON.parse(s.makeUpOne || '{}') as Record<string, string>)[open[0]] : (JSON.parse(s.makeUpMany || '[]') as string[])[open.length];
  const need = (JSON.parse(s.storyNeed || '[]') as { key: string; text: string }[]).find((n) => n.key !== e.key && !shown.logged.has(n.key));

  return (
    <PrayerCard
      key={`${e.id}|${shown.round}`}
      entry={e}
      comeback={shown.comeback}
      progress={progress}
      onStop={() => stopSound.current()}
      onClose={close}
      onAnswer={answer}
      onUndo={() => {
        answered.current = false;
        undoAnswer(e.date, e.prayer);
        setShown({ ...shown, round: shown.round + 1 });
        changed();
      }}
      onSunnah={(key) => {
        ingestAnswers([{ date: e.date, prayer: key, status: 'prayed', source: 'app', atMs: Date.now() }]);
        changed();
      }}
      makeUp={open.length && makeUpText ? { text: makeUpText, open: go('/makeup') } : null}
      story={s.storyReady ? { missing: need?.text ?? null, open: go(need ? '/makeup' : '/tonight') } : null}
    />
  );
}
