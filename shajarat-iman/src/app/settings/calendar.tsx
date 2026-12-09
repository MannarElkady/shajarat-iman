import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEFAULT_BLOCKS, type BlockSettings } from '@/features/calendar/blocks';
import { hasCalendarPermission, loadBlocks, requestCalendar, saveBlocks, writableCalendars, type DeviceCalendar } from '@/features/calendar/calendarRepo';
import { PRAYERS } from '@/features/prayer/types';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { Toggle } from '@/ui/components/Toggle';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** M8: «احجز وقت الصلاة في تقويمي». An event of N minutes at each adhan; a calendar synced to Outlook/Teams shows you busy. */
export default function CalendarBlocksScreen() {
  const { t } = useTranslation();
  const [s, setS] = useState<BlockSettings>(() => loadBlocks());
  const [calendars, setCalendars] = useState<DeviceCalendar[]>([]);
  const [denied, setDenied] = useState(false);

  const save = useCallback((next: BlockSettings) => {
    setS(next);
    saveBlocks(next);
    usePrayerStore.getState().refreshSoon(); // the sync runs after every refresh
  }, []);

  useEffect(() => {
    if (!s.on) return;
    void hasCalendarPermission().then((ok) => (ok ? writableCalendars().then(setCalendars) : undefined));
  }, [s.on]);

  const turnOn = async (on: boolean) => {
    if (!on) {
      setDenied(false);
      save({ ...s, on: false });
      return;
    }
    // The permission is asked only now (owner: no permission until the feature is enabled).
    if (!(await requestCalendar().catch(() => false))) {
      setDenied(true);
      return;
    }
    setDenied(false);
    const list = await writableCalendars();
    setCalendars(list);
    save({ ...s, on: true, calendarId: s.calendarId && list.some((c) => c.id === s.calendarId) ? s.calendarId : (list[0]?.id ?? null) });
  };

  const chips = <T extends string | number>(values: readonly T[], value: T, label: (v: T) => string, onPick: (v: T) => void) => (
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

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('calendar.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.flex}>
                <AppText style={styles.label}>{t('calendar.toggle')}</AppText>
                <AppText style={styles.hint}>{t('calendar.hint')}</AppText>
              </View>
              <Toggle value={s.on} onChange={(v) => void turnOn(v)} label={t('calendar.toggle')} />
            </View>
            {denied ? <AppText style={styles.warn}>{t('calendar.denied')}</AppText> : null}
          </View>

          {s.on ? (
            <>
              <View style={styles.card}>
                <AppText style={styles.label}>{t('calendar.which')}</AppText>
                {calendars.length ? (
                  chips(
                    calendars.map((c) => c.id),
                    s.calendarId ?? '',
                    (id) => {
                      const c = calendars.find((x) => x.id === id);
                      return c ? (c.account && c.account !== c.title ? `${c.title} · ${c.account}` : c.title) : id;
                    },
                    (id) => save({ ...s, calendarId: id }),
                  )
                ) : (
                  <AppText style={styles.hint}>{t('calendar.none')}</AppText>
                )}
                <AppText style={styles.label}>{t('calendar.length')}</AppText>
                {chips(
                  [5, 10, 15] as const,
                  s.minutes,
                  (m) => t('calendar.minutes', { n: m }),
                  (m) => save({ ...s, minutes: m }),
                )}
                <AppText style={styles.label}>{t('calendar.seen')}</AppText>
                {chips(
                  ['busy', 'prayer'] as const,
                  s.title,
                  (v) => t(`calendar.${v}Title`),
                  (v) => save({ ...s, title: v }),
                )}
                <AppText style={styles.hint}>{t('calendar.ahead')}</AppText>
              </View>

              <View style={styles.card}>
                {PRAYERS.map((p) => (
                  <View key={p} style={styles.row}>
                    <AppText style={[styles.label, styles.flex]}>{t(`prayers.${p}`)}</AppText>
                    <Toggle
                      value={s.prayers[p] ?? DEFAULT_BLOCKS.prayers[p]}
                      onChange={(v) => save({ ...s, prayers: { ...s.prayers, [p]: v } })}
                      label={t(`prayers.${p}`)}
                    />
                  </View>
                ))}
              </View>
            </>
          ) : null}
          <AppText style={styles.note}>{t('calendar.note')}</AppText>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 14, paddingBottom: 24 },
    card: { borderRadius: 22, backgroundColor: colors.glass, borderWidth: 1, borderColor: 'rgba(169,181,174,0.18)', padding: 16, gap: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
    flex: { flex: 1 },
    label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23, color: colors.text },
    hint: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    warn: { fontSize: 13.5, lineHeight: 21, color: colors.qadaText },
    note: { fontSize: 12.5, lineHeight: 19, color: colors.textSubtle, textAlign: 'center' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(169,181,174,0.3)', justifyContent: 'center' },
    chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
    chipText: { fontSize: 14, lineHeight: 21, color: colors.text },
    chipTextOn: { fontFamily: fonts.bold, color: colors.onGold },
  }),
);
