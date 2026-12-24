import { Fragment, memo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { dayNameKey, type DayInfo } from '@/features/calendar/events';
import { AppText } from '@/ui/components/AppText';
import { CheckIcon } from '@/ui/components/Icons';
import { Sheet } from '@/ui/components/Sheet';
import { Toggle } from '@/ui/components/Toggle';
import { colors, fonts, makeStyles } from '@/ui/theme';

import { NodeIcon } from './NodeIcon';
import type { CalFormat } from './useCalFormat';

type Props = {
  info: DayInfo | null;
  today: string;
  reminded: boolean;
  onToggleRemind: (date: string) => void;
  onClose: () => void;
  f: CalFormat;
  /** On a Friday with known times: «٣:٥٥ – ٤:٥٥ م». */
  hour: string | null;
  hourOn: boolean;
  onHour: (on: boolean) => void;
};

/** The day in a bottom sheet (D150): name, both dates, badges, the day's Sunnah with sources, and «remind me» for this day only. */
export const DaySheet = memo(function DaySheet({ info, today, reminded, onToggleRemind, onClose, f, hour, hourOn, onHour }: Props) {
  const { t, num } = f;
  const key = info ? dayNameKey(info) : null;
  // «Remind me» only for days that have something to remind of (an occasion, a fast, a season or Friday).
  const future = !!info && info.date > today && !!key;
  const name = !info ? '' : info.events.length ? info.events.map((e) => t(`calendar.ev_${e}`)).join(' · ') : key ? t(key) : t('calendar.plainDay');
  const days = info ? Math.round((new Date(`${info.date}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86_400_000) : 0;
  return (
    <Sheet visible={!!info} onClose={onClose}>
      {info ? (
        <ScrollView nestedScrollEnabled style={styles.scroll} contentContainerStyle={styles.sheet} showsVerticalScrollIndicator={false}>
          <AppText accessibilityRole="header" style={styles.title}>
            {name}
          </AppText>
          <AppText style={styles.hint}>{`${f.hijriLabel(info.hijri)} · ${f.gregorian(info.date)}${future ? ` · ${t('calendar.inDays', { n: num(days) })}` : ''}`}</AppText>
          <View style={styles.badges}>
            {info.fast === 'recommended' ? (
              <View style={[styles.badge, styles.badgeLeaf]}>
                <AppText style={styles.badgeLeafText}>{t('calendar.legendFast')}</AppText>
              </View>
            ) : null}
            {info.fast === 'forbidden' ? (
              <View style={[styles.badge, styles.badgeNo]}>
                <AppText style={styles.badgeNoText}>{t('calendar.legendNo')}</AppText>
              </View>
            ) : null}
            {info.season ? (
              <View style={[styles.badge, styles.badgeGold]}>
                <AppText style={styles.badgeGoldText}>{t(`calendar.season_${info.season}`)}</AppText>
              </View>
            ) : null}
          </View>
          {info.season ? <AppText style={styles.body}>{t(`calendar.seasond_${info.season}`)}</AppText> : null}
          {info.events.map((e) => (
            <AppText key={e} style={styles.body}>
              {t(`calendar.evd_${e}`)}
            </AppText>
          ))}
          {info.fast === 'recommended' ? <AppText style={styles.body}>{t('calendar.fastRecommended')}</AppText> : null}
          {info.fast === 'forbidden' ? <AppText style={[styles.body, styles.warn]}>{t('calendar.fastForbidden')}</AppText> : null}
          {info.sunnah.length ? (
            <View style={styles.sunnah}>
              <AppText style={styles.sunnahTitle}>{t('calendar.sunnahTitle')}</AppText>
              {info.sunnah.map((s) => (
                <Fragment key={s}>
                  <View style={styles.sunnahRow}>
                    <NodeIcon icon={s === 'fridayNoFast' ? 'moon' : 'leaf'} size={11} />
                    <AppText style={[styles.sunnahText, s === 'fridayNoFast' && styles.warn]}>{t(`calendar.sn_${s}`)}</AppText>
                  </View>
                  {s === 'fridayHour' ? (
                    <View style={styles.hour}>
                      {hour ? (
                        <View style={styles.hourTime}>
                          <AppText style={styles.hourLabel}>{t('ijaba.thisFriday')}</AppText>
                          <AppText style={styles.hourValue}>{hour}</AppText>
                        </View>
                      ) : null}
                      <View style={styles.hourSwitch}>
                        <AppText style={styles.hourText}>{t('ijaba.every')}</AppText>
                        <Toggle value={hourOn} onChange={onHour} label={t('ijaba.every')} />
                      </View>
                    </View>
                  ) : null}
                </Fragment>
              ))}
            </View>
          ) : null}
          <View style={styles.actions}>
            {future ? (
              <Pressable accessibilityRole="button" accessibilityState={{ selected: reminded }} onPress={() => onToggleRemind(info.date)} style={[styles.btn, styles.btnGold, reminded && styles.btnOn]}>
                <View style={styles.btnRow}>
                  {reminded ? <CheckIcon size={16} color={colors.gold} strokeWidth={2.6} /> : null}
                  <AppText style={reminded ? styles.btnSetText : styles.btnGoldText}>{reminded ? t('calendar.remindSet') : t('calendar.remindMe')}</AppText>
                </View>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.btn}>
              <AppText style={styles.btnText}>{t('common.close')}</AppText>
            </Pressable>
          </View>
        </ScrollView>
      ) : null}
    </Sheet>
  );
});

const styles = makeStyles(() =>
  StyleSheet.create({
    scroll: { maxHeight: 520 },
    sheet: { gap: 10, paddingBottom: 8 },
    title: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 30, color: colors.textStrong },
    hint: { fontSize: 12.5, lineHeight: 19, color: colors.textSubtle },
    badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    badge: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, minHeight: 26, justifyContent: 'center' },
    badgeLeaf: { borderColor: 'rgba(143,211,174,0.55)' },
    badgeLeafText: { fontSize: 12, lineHeight: 18, color: colors.leafLight },
    badgeGold: { borderColor: 'rgba(240,207,133,0.55)' },
    badgeGoldText: { fontSize: 12, lineHeight: 18, color: colors.gold },
    badgeNo: { borderColor: '#E9A27A' },
    badgeNoText: { fontSize: 12, lineHeight: 18, color: '#E9A27A' },
    body: { fontSize: 15, lineHeight: 25, color: colors.text },
    warn: { color: '#E9A27A' },
    sunnah: { gap: 6, marginTop: 2 },
    sunnahTitle: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, color: colors.gold },
    sunnahRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    sunnahText: { flex: 1, fontSize: 14, lineHeight: 22, color: colors.text },
    hour: { marginStart: 19, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(240,207,133,0.35)', backgroundColor: 'rgba(240,207,133,0.08)' },
    hourTime: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    hourLabel: { fontSize: 12.5, lineHeight: 19, color: colors.textMuted },
    hourValue: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, color: colors.gold },
    hourSwitch: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    hourText: { fontSize: 13, lineHeight: 20, color: colors.text },
    actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
    btn: { flex: 1, minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(169,181,174,0.35)', alignItems: 'center', justifyContent: 'center' },
    btnGold: { flex: 1.6, backgroundColor: colors.gold, borderColor: colors.gold },
    btnOn: { backgroundColor: 'rgba(240,207,133,0.2)', borderColor: 'rgba(240,207,133,0.7)' },
    btnRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    btnSetText: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 22, color: colors.gold },
    btnGoldText: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 22, color: colors.onGold },
    btnText: { fontSize: 14.5, lineHeight: 22, color: colors.text },
  }),
);
