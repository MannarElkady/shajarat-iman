import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';

import { alertsFor, FOLLOW_CHOICES, REASK_CHOICES, SOUND_CHOICES, UNDO_CHOICES, type UndoSec, type AlertSettings as Settings, type PrayerAlerts } from '@/features/prayer/alerts';
import { getAlerts, setAlerts } from '@/features/prayer/alertsRepo';
import { findDay } from '@/features/prayer/times';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { localDayKey } from '@/lib/dates';
import { formatClock } from '@/lib/format';
import { getLiveNext, setLiveNext } from '@/notifications/liveNext';
import { buildCardPlan } from '@/notifications/schedule';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { PrayerOverlay } from '../../../modules/prayer-overlay';
import { AppText } from '@/ui/components/AppText';
import { Toggle } from '@/ui/components/Toggle';
import { WheelMinutes } from '@/ui/components/WheelTime';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** Settings → «التذكيرات وصوت الأذان» → the follow-up and re-ask cards (D101), for all prayers or each one. */
export function AlertSettings() {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const days = usePrayerStore((s) => s.days);
  const [s, setS] = useState<Settings>(getAlerts);
  const [open, setOpen] = useState<Prayer | null>(null);

  const save = (next: Settings) => {
    setAlerts(next);
    setS(next);
    usePrayerStore.getState().refreshSoon(); // re-plan the cards
  };
  const setAll = (patch: Partial<PrayerAlerts>) => save({ ...s, all: { ...s.all, ...patch } });
  const setOne = (p: Prayer, patch: Partial<PrayerAlerts> | null) => {
    const per = { ...s.per };
    if (patch === null) delete per[p];
    else per[p] = { ...per[p], ...patch };
    save({ ...s, per });
  };

  // The day it gives, for Asr today: «الأذان ٢:٣٦ · تذكير ٢:٥٦ ٣:١٦ … · متابعة ٤:٢٥».
  const day = findDay(days, localDayKey(new Date()));
  const preview = (() => {
    if (!day) return null;
    const cards = buildCardPlan(day.fajr - 60_000, [day], {
      logged: new Set(),
      alerts: (p) => alertsFor(s, p),
    }).filter((c) => c.prayer === 'asr');
    const at = (k: string) => cards.filter((c) => c.kind === k).map((c) => formatClock(c.atMs, digits));
    const reasks = at('reask');
    const follow = at('followup')[0];
    const parts = [t('alerts.previewAdhan', { time: at('adhan')[0] ?? '' })];
    if (reasks.length)
      parts.push(
        t('alerts.previewReask', {
          times: (reasks.length > 4 ? [...reasks.slice(0, 4), '…'] : reasks).join(' '),
        }),
      );
    if (follow) parts.push(t('alerts.previewFollow', { time: follow }));
    return `${t('prayers.asr')}: ${parts.join(' · ')}`;
  })();

  const controls = (a: PrayerAlerts, set: (patch: Partial<PrayerAlerts>) => void) => (
    <>
      <View style={styles.row}>
        <AppText style={styles.label}>{t('alerts.followOn')}</AppText>
        <Toggle value={a.followOn} onChange={(v) => set({ followOn: v })} label={t('alerts.followOn')} />
      </View>
      {a.followOn ? (
        <>
          <AppText style={styles.small}>{t('alerts.followMin')}</AppText>
          <WheelMinutes value={a.followMin} choices={FOLLOW_CHOICES} onChange={(m) => set({ followMin: m })} label={t('alerts.followMin')} />
          <AppText style={styles.small}>{t('alerts.sound')}</AppText>
          <Chips values={SOUND_CHOICES} value={a.followSound} label={(v) => t(`alerts.sound_${v}`)} onPick={(v) => set({ followSound: v })} />
        </>
      ) : null}
      <View style={[styles.row, styles.gapTop]}>
        <View style={styles.flex}>
          <AppText style={styles.label}>{t('alerts.reaskOn')}</AppText>
          <AppText style={styles.hint}>{t('alerts.reaskHint')}</AppText>
        </View>
        <Toggle value={a.reaskOn} onChange={(v) => set({ reaskOn: v })} label={t('alerts.reaskOn')} />
      </View>
      {a.reaskOn ? (
        <>
          <AppText style={styles.small}>{t('alerts.every')}</AppText>
          <WheelMinutes value={a.reaskEvery} choices={REASK_CHOICES} onChange={(m) => set({ reaskEvery: m })} label={t('alerts.every')} />
        </>
      ) : null}
    </>
  );

  return (
    <View style={styles.card}>
      <AppText accessibilityRole="header" style={styles.title}>
        {t('alerts.title')}
      </AppText>
      {controls(s.all, setAll)}
      <View style={styles.undoBlock}>
        <AppText style={styles.label}>{t('alerts.undoTitle')}</AppText>
        <AppText style={styles.hint}>{t('alerts.undoHint')}</AppText>
        <Chips values={UNDO_CHOICES} value={s.undoSec} label={(v) => t(`alerts.undo_${v}`)} onPick={(v: UndoSec) => save({ ...s, undoSec: v })} />
      </View>
      {preview ? <AppText style={styles.preview}>{preview}</AppText> : null}

      <AppText style={[styles.label, styles.gapTop]}>{t('alerts.perPrayer')}</AppText>
      {PRAYERS.map((p) => {
        const own = s.per[p];
        const a = alertsFor(s, p);
        return (
          <View key={p} style={styles.prayer}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open === p }}
              onPress={() => setOpen(open === p ? null : p)}
              style={styles.row}
            >
              <AppText style={[styles.label, styles.flex]}>{t(`prayers.${p}`)}</AppText>
              <AppText numberOfLines={1} style={[styles.state, own && styles.stateOwn]}>
                {!own ? t('alerts.asAll') : !a.followOn && !a.reaskOn ? t('alerts.allOff') : t('alerts.custom')}
              </AppText>
            </Pressable>
            {open === p ? (
              <View style={styles.inner}>
                {controls(a, (patch) => setOne(p, patch))}
                {own ? (
                  <Pressable accessibilityRole="button" onPress={() => setOne(p, null)} style={styles.reset}>
                    <AppText style={styles.resetText}>{t('alerts.reset')}</AppText>
                  </Pressable>
                ) : null}
                {p === 'maghrib' ? <AppText style={styles.hint}>{t('alerts.shortNote')}</AppText> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function Chips<T extends string | number>({
  values,
  value,
  label,
  onPick,
}: {
  values: readonly T[];
  value: T;
  label: (v: T) => string;
  onPick: (v: T) => void;
}) {
  return (
    <View style={styles.chips}>
      {values.map((v) => (
        <Pressable
          key={String(v)}
          accessibilityRole="radio"
          accessibilityState={{ checked: v === value }}
          onPress={() => onPick(v)}
          style={[styles.chip, v === value && styles.chipOn]}
        >
          <AppText style={[styles.chipText, v === value && styles.chipTextOn]}>{label(v)}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

/** Android 16 shows Live Updates on the always-on display; older phones would only get an ongoing notification. */
export const liveNextSupported = Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) >= 36);
/** On iPhone it is a Live Activity: no permission of its own to show or ask for. */
const ios = Platform.OS === 'ios';

/** «الصلاة القادمة على الشاشة الدائمة» (design §٤٤): one switch, off by default. */
export function LiveNextCard() {
  const { t } = useTranslation();
  const [on, setOn] = useState(getLiveNext);
  // Whether Android lets this app post Live Updates; re-read when coming back from the system page.
  const [allowed, setAllowed] = useState(() => PrayerOverlay.liveUpdatesAllowed());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setAllowed(PrayerOverlay.liveUpdatesAllowed());
    });
    return () => sub.remove();
  }, []);
  if (!liveNextSupported) return null;
  const change = (v: boolean) => {
    setLiveNext(v);
    setOn(v);
    usePrayerStore.getState().refreshSoon(); // re-plan: the native side shows or removes it
  };
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText style={styles.label}>{t(ios ? 'live.nameIos' : 'live.name')}</AppText>
          <AppText style={styles.hint}>{t(ios ? 'live.hintIos' : 'live.hint')}</AppText>
        </View>
        <Toggle value={on} onChange={change} label={t(ios ? 'live.nameIos' : 'live.name')} />
      </View>
      {on && !ios ? (
        <>
          <AppText style={styles.hint}>{allowed ? t('live.allowed') : t('live.notAllowed')}</AppText>
          <Pressable accessibilityRole="button" onPress={() => PrayerOverlay.openLiveSettings()} style={styles.chip}>
            <AppText style={styles.chipText}>{t('live.open')}</AppText>
          </Pressable>
          <AppText style={styles.hint}>{t('live.samsung')}</AppText>
        </>
      ) : null}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    card: {
      borderRadius: 22,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.2)',
      padding: 16,
      gap: 10,
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 17,
      lineHeight: 26,
      color: colors.gold,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      minHeight: 44,
    },
    flex: { flex: 1 },
    gapTop: { marginTop: 6 },
    undoBlock: { gap: 6, marginTop: 6 },
    label: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      lineHeight: 23,
      color: colors.text,
    },
    small: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    hint: { fontSize: 12.5, lineHeight: 19, color: colors.textSubtle },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      minHeight: 40,
      paddingHorizontal: 14,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.3)',
      justifyContent: 'center',
    },
    chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
    chipText: { fontSize: 14, lineHeight: 21, color: colors.text },
    chipTextOn: { fontFamily: fonts.bold, color: colors.onGold },
    preview: {
      fontSize: 13,
      lineHeight: 21,
      color: colors.gold,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: 'rgba(240,207,133,0.5)',
      borderRadius: 12,
      padding: 10,
    },
    prayer: { borderTopWidth: 1, borderTopColor: colors.hairline },
    state: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.textSubtle,
      flexShrink: 0,
    },
    stateOwn: { color: colors.gold },
    inner: { gap: 8, paddingBottom: 12 },
    reset: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' },
    resetText: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textSubtle,
      textDecorationLine: 'underline',
    },
  }),
);
