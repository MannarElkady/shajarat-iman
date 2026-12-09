import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AT_TIME, CUES_FOR, isCueKey, isInWindow, isPlanComplete, type Anchor } from '@/features/habit/anchors';
import { saveAnchor } from '@/features/habit/planRepo';
import { mosqueTimeValid } from '@/features/prayer/jumuah';
import { getJumuahTime, setJumuahTime } from '@/features/prayer/jumuahRepo';
import { findDay, windowEnd } from '@/features/prayer/times';
import type { Prayer } from '@/features/prayer/types';
import { hhmmOf, roundTo5 } from '@/lib/clock';
import { localDayKey } from '@/lib/dates';
import { formatHM } from '@/notifications/cards';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton } from '@/ui/components/Buttons';
import { CheckText } from '@/ui/components/CheckText';
import { Sheet } from '@/ui/components/Sheet';
import { WheelTime } from '@/ui/components/WheelTime';
import { colors, fonts, gradients, makeStyles } from '@/ui/theme';

const OTHER = '__other__';

type Props = {
  prayer: Prayer | null;
  anchor: Anchor | null;
  onClose: () => void;
  onSaved: () => void;
};

/** «خطتي» → one awake limb: its cue and its time (required, inside the window; D65). */
export function PlanEditSheet({ prayer, anchor, onClose, onSaved }: Props) {
  return (
    <Sheet visible={!!prayer} onClose={onClose}>
      {prayer ? <PlanEditor key={prayer} prayer={prayer} anchor={anchor} onSaved={onSaved} /> : null}
    </Sheet>
  );
}

/** Cue chips + the time wheel. Also the awakening sheet (D-Awaken), which saves through `persist`. */
export function PlanEditor({
  prayer,
  anchor,
  onSaved,
  saveLabel,
  persist = saveAnchor,
  requireTime = false,
}: {
  prayer: Prayer;
  anchor: Anchor | null;
  onSaved: () => void;
  saveLabel?: string;
  persist?: (a: Anchor) => void;
  /** D-Awaken: no time until the user adds one, so «تم» starts disabled. */
  requireTime?: boolean;
}) {
  const { t } = useTranslation();
  const { language, digits } = useAppStore();
  const days = usePrayerStore((s) => s.days);
  const today = findDay(days, localDayKey(new Date()));
  const [cue, setCue] = useState<string>(() => (anchor ? (isCueKey(anchor.cue) ? anchor.cue : OTHER) : CUES_FOR[prayer][0]));
  const [custom, setCustom] = useState(() => (anchor && !isCueKey(anchor.cue) ? anchor.cue : ''));
  const defaultTime = () => roundTo5(anchor?.time ?? (today ? hhmmOf(today[prayer] + 30 * 60_000) : '20:30'));
  const [time, setTime] = useState<string | null>(() => (requireTime ? null : defaultTime()));
  // Dhuhr only (D94): the mosque's Jumu'ah time, optional; it must fall inside Dhuhr time.
  const withMosque = prayer === 'dhuhr' && !requireTime;
  const [mosque, setMosque] = useState<string | null>(() => (withMosque ? getJumuahTime() : null));
  const mosqueOk = !mosque || !today || mosqueTimeValid(today, mosque);

  const name = t(`prayers.${prayer}`);
  const cueText = cue === OTHER ? custom.trim() : cue;
  const valid = isPlanComplete(today, prayer, cueText, time) && mosqueOk;
  const inWin = today && time ? isInWindow(today, prayer, time) : true;
  const from = today ? formatHM(hhmmOf(today[prayer]), language, digits) : '';
  const to = today ? (prayer === 'isha' ? t('planEdit.midnight') : formatHM(hhmmOf(windowEnd(today, prayer)), language, digits)) : '';

  const atTime = cue === AT_TIME;
  const save = () => {
    if (!valid) return;
    if (atTime) {
      persist({ prayer, cue: AT_TIME, time: null });
      if (withMosque) setJumuahTime(mosque);
      onSaved();
      return;
    }
    if (!time) return;
    persist({ prayer, cue: cueText, time });
    if (withMosque) setJumuahTime(mosque);
    onSaved();
  };

  return (
    <>
      <AppText accessibilityRole="header" style={styles.title}>
        {t('plan.when', { prayer: name })}
      </AppText>
      <View style={styles.chips}>
        {[AT_TIME, ...CUES_FOR[prayer], OTHER].map((c) => {
          const on = cue === c;
          return (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setCue(c)}
              style={[styles.cue, !on && (c === OTHER ? styles.otherChip : styles.chipOff)]}
            >
              {on ? <LinearGradient colors={gradients.gold} style={styles.cueFill} /> : null}
              <AppText style={on ? styles.cueTextOn : styles.chipText}>{c === OTHER ? t('plan.other') : t(`cue.${c}`)}</AppText>
            </Pressable>
          );
        })}
      </View>
      {cue === OTHER ? (
        <TextInput
          value={custom}
          onChangeText={setCustom}
          placeholder={t('plan.otherPlaceholder')}
          placeholderTextColor={colors.textFaint}
          style={styles.input}
        />
      ) : null}

      {atTime ? (
        <AppText style={styles.explain}>{t('plan.atTimeHint')}</AppText>
      ) : time === null ? (
        <Pressable accessibilityRole="button" onPress={() => setTime(defaultTime())} style={styles.addTime}>
          <AppText style={styles.addTimeText}>{t('plan.addTime')}</AppText>
        </Pressable>
      ) : (
        <>
          <View style={styles.timeBox}>
            <AppText style={styles.timeLabel}>{t('planEdit.time')}</AppText>
            <WheelTime value={time} onChange={setTime} />
            {inWin ? (
              <View style={styles.center}>
                <CheckText style={styles.inWin} color={colors.leafGlow} size={12}>
                  {t('planEdit.inWindow', { prayer: name, from, to })}
                </CheckText>
              </View>
            ) : (
              <AppText style={styles.outWin}>{t('plan.outWindow', { prayer: name })}</AppText>
            )}
          </View>
          {mosque === null ? <AppText style={styles.explain}>{t('planEdit.explain', { prayer: name })}</AppText> : null}
        </>
      )}
      {withMosque ? (
        mosque === null ? (
          <Pressable accessibilityRole="button" onPress={() => setMosque(roundTo5(today ? hhmmOf(today.dhuhr + 60 * 60_000) : '13:00'))} style={styles.addTime}>
            <AppText style={styles.addTimeText}>{t('jumuah.addMosque')}</AppText>
          </Pressable>
        ) : (
          <View style={styles.timeBox}>
            <View style={styles.mosqueHead}>
              <AppText style={styles.timeLabel}>{t('jumuah.mosqueTime')}</AppText>
              <Pressable accessibilityRole="button" hitSlop={12} onPress={() => setMosque(null)}>
                <AppText style={styles.remove}>{t('jumuah.remove')}</AppText>
              </Pressable>
            </View>
            <WheelTime value={mosque} onChange={setMosque} />
            {mosqueOk ? (
              <View style={styles.center}>
                <CheckText style={styles.inWin} color={colors.leafGlow} size={12}>
                  {t('jumuah.inWindow')}
                </CheckText>
              </View>
            ) : (
              <AppText style={styles.outWin}>{t('jumuah.outWindow')}</AppText>
            )}
          </View>
        )
      ) : null}
      <GoldButton label={saveLabel ?? t('planEdit.save')} onPress={save} disabled={!valid} />
    </>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    title: {
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 33,
      color: colors.textStrong,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    cue: {
      height: 44,
      paddingHorizontal: 14,
      borderRadius: 22,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    cueFill: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
    chipOff: { borderWidth: 1, borderColor: 'rgba(169,181,174,0.35)' },
    otherChip: {
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: 'rgba(169,181,174,0.45)',
    },
    chipText: { fontSize: 15, lineHeight: 22, color: '#DCE3DE' },
    cueTextOn: {
      fontFamily: fonts.bold,
      fontSize: 15,
      lineHeight: 22,
      color: colors.onGold,
    },
    input: {
      height: 48,
      borderRadius: 14,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: colors.borderMuted,
      color: colors.text,
      fontFamily: fonts.regular,
      fontSize: 15,
      textAlign: 'auto',
    },
    addTime: {
      alignSelf: 'flex-start',
      height: 44,
      paddingHorizontal: 12,
      borderRadius: 22,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: 'rgba(240,207,133,0.8)',
      justifyContent: 'center',
    },
    addTimeText: { fontSize: 15, lineHeight: 22, color: colors.gold },
    timeBox: {
      borderRadius: 20,
      backgroundColor: 'rgba(18,34,28,0.75)',
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.2)',
      padding: 14,
      gap: 10,
    },
    timeLabel: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23 },
    center: { alignItems: 'center' },
    inWin: { fontSize: 13, lineHeight: 20 },
    outWin: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.qadaText,
      textAlign: 'center',
    },
    mosqueHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    remove: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.textSubtle,
      textDecorationLine: 'underline',
    },
    explain: { fontSize: 13, lineHeight: 22, color: colors.textSubtle },
  }),
);
