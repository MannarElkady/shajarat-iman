import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { loadReminders, saveReminders } from '@/features/calendar/remindRepo';
import { showsExcused } from '@/features/profile/gender';
import { runs, sourceOf, type Reason } from '@/features/ramadan/owed';
import { addExtra, loadFastLog, loadSummary, makeUp, payFidya, removeExtra } from '@/features/ramadan/owedRepo';
import { loadRamadanCtx } from '@/features/ramadan/ramadanRepo';
import { localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { hijriOf } from '@/lib/hijri';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { FastMonth } from '@/ui/components/FastMonth';
import { FastSheet } from '@/ui/components/FastSheet';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { Sheet } from '@/ui/components/Sheet';
import { Toggle } from '@/ui/components/Toggle';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

const EARLIER: Reason[] = ['ill', 'travel', 'need', 'old'];

/** «قضاء رمضان»: what is owed, each Ramadan with its reasons, days from earlier years and the Monday/Thursday reminder. */
export default function MakeUpFastsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const women = showsExcused(useAppStore((s) => s.gender));
  const [today] = useState(() => localDayKey(new Date()));
  const [ctx] = useState(loadRamadanCtx);
  const read = () => ({ sum: loadSummary(today, ctx), log: loadFastLog() });
  const [{ sum, log }, setData] = useState(read);
  const [remind, setRemind] = useState(() => loadReminders().monThu);
  const [editing, setEditing] = useState<string[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [last, setLast] = useState<'qada' | null>(null);
  const [rulings, setRulings] = useState(false);
  const reload = () => {
    setData(read());
    usePrayerStore.getState().refreshSoon();
  };
  // Back from another screen: the day may have been answered there.
  useFocusEffect(useCallback(() => setData({ sum: loadSummary(today, ctx), log: loadFastLog() }), [today, ctx]));

  const num = (n: number) => localizeDigits(n, digits);
  const thisYear = hijriOf(today)?.year ?? 1447;
  const tile = (n: number, title: string, sub: string) => (
    <View style={styles.sum}>
      <AppText style={[styles.sumNum, !n && styles.zero]}>{num(n)}</AppText>
      <AppText style={styles.sumTitle}>{title}</AppText>
      <AppText style={styles.sumSub}>{sub}</AppText>
    </View>
  );
  const label = (text: string) => <AppText style={styles.label}>{text}</AppText>;

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('fasting.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.list}>
          <View style={styles.sums}>
            {tile(sum.qada, t('fasting.qada'), t('fasting.days'))}
            {tile(sum.fidya, t('fasting.fidya'), t('fasting.meals'))}
          </View>
          {sum.qada ? (
            <GoldButton
              label={t('fasting.madeUp')}
              onPress={() => {
                makeUp(1);
                setLast('qada');
                reload();
              }}
            />
          ) : null}
          {last ? (
            <View style={styles.toast}>
              <AppText style={styles.toastText}>{t('fasting.madeUpDone')}</AppText>
              <TextButton
                label={t('fasting.undo')}
                onPress={() => {
                  makeUp(-1);
                  setLast(null);
                  reload();
                }}
              />
            </View>
          ) : null}
          {sum.fidya ? (
            <View style={styles.row}>
              <View style={styles.rowText}>
                <AppText style={styles.rowTitle}>{t('fasting.fidyaLine', { n: num(sum.fidya) })}</AppText>
                <AppText style={styles.rowSub}>{t('fasting.fidyaHow')}</AppText>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  payFidya(sum.fidya);
                  reload();
                }}
                style={styles.paid}
              >
                <AppText style={styles.paidText}>{t('fasting.paid')}</AppText>
              </Pressable>
            </View>
          ) : null}
          {log.fidyaPaid ? (
            <TextButton
              label={t('fasting.undoPaid')}
              onPress={() => {
                payFidya(-log.fidyaPaid);
                reload();
              }}
            />
          ) : null}

          {sum.years.map(({ year, days }) => (
            <View key={year} style={styles.block}>
              {label(t('fasting.ramadanOf', { y: num(year) }))}
              <FastMonth days={days} onDay={(d) => (d.status === 'excused' ? router.push('/settings/plan' as Href) : setEditing([d.date]))} />
              {runs(days).map((r) => (
                <Pressable key={r.dates[0]} accessibilityRole="button" disabled={r.reason === 'excused'} onPress={() => setEditing(r.dates)} style={styles.row}>
                  <View style={styles.rowText}>
                    <AppText style={styles.rowTitle}>
                      {t('fasting.range', { days: r.from.day === r.to.day ? num(r.from.day) : `${num(r.from.day)}–${num(r.to.day)}` })}
                    </AppText>
                    <AppText style={styles.rowSub}>{t(`fasting.r_${r.reason}`)}</AppText>
                  </View>
                  <AppText style={styles.owed}>{t(r.reason === 'old' || r.reason === 'lasting' ? 'fasting.fidya' : 'fasting.qada')}</AppText>
                </Pressable>
              ))}
            </View>
          ))}

          {label(t('fasting.earlier'))}
          {log.extra.map((e, i) => (
            <View key={i} style={styles.row}>
              <View style={styles.rowText}>
                <AppText style={styles.rowTitle}>{t('fasting.extraLine', { n: num(e.n), y: num(e.year) })}</AppText>
                <AppText style={styles.rowSub}>{t(`fasting.r_${e.reason}`)}</AppText>
              </View>
              <TextButton
                label={t('fasting.remove')}
                onPress={() => {
                  removeExtra(i);
                  reload();
                }}
              />
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={styles.row}>
            <AppText style={[styles.rowTitle, styles.rowText]}>{t('fasting.addEarlier')}</AppText>
          </Pressable>

          {label(t('fasting.reminder'))}
          <View style={styles.row}>
            <View style={styles.rowText}>
              <AppText style={styles.rowTitle}>{t('fasting.remind')}</AppText>
              <AppText style={styles.rowSub}>{t('fasting.remindSub')}</AppText>
            </View>
            <Toggle
              value={remind}
              label={t('fasting.remind')}
              onChange={(on) => {
                setRemind(on);
                saveReminders({ ...loadReminders(), monThu: on });
                usePrayerStore.getState().refreshSoon();
              }}
            />
          </View>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: rulings }} onPress={() => setRulings(!rulings)} style={styles.row}>
            <AppText style={[styles.rowTitle, styles.rowText]}>{t('fasting.rulings')}</AppText>
            <AppText style={styles.owed}>{rulings ? '−' : '+'}</AppText>
          </Pressable>
          {rulings ? (
            <View style={styles.rulings}>
              <AppText style={styles.verse}>{t('fasting.verse')}</AppText>
              <AppText style={styles.rowSub}>{language === 'en' ? sourceOf('old')?.en : sourceOf('old')?.ar}</AppText>
              <AppText style={styles.rowSub}>{t('fasting.differ')}</AppText>
            </View>
          ) : null}
          <AppText style={styles.note}>{t(women ? 'fasting.private' : 'fasting.privatePray')}</AppText>
        </ScrollView>
      </SafeAreaView>
      <FastSheet dates={editing} today={today} ctx={ctx} onClose={() => setEditing(null)} onSaved={reload} />
      <Earlier
        visible={adding}
        year={thisYear - 1}
        onClose={() => setAdding(false)}
        onAdd={(e) => {
          addExtra(e);
          reload();
        }}
      />
    </ScreenBackground>
  );
}

/** «أضف أيامًا من رمضان سابق»: which Ramadan, how many days, and why. */
function Earlier({ visible, year, onClose, onAdd }: { visible: boolean; year: number; onClose: () => void; onAdd: (e: { year: number; reason: Reason; n: number }) => void }) {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const [y, setY] = useState(year);
  const [n, setN] = useState(1);
  const [reason, setReason] = useState<Reason>('ill');
  const step = (title: string, value: number, set: (v: number) => void, min: number, max: number) => (
    <View style={styles.row}>
      <AppText style={[styles.rowTitle, styles.rowText]}>{title}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title} −`} onPress={() => set(Math.max(min, value - 1))} style={styles.step}>
        <AppText style={styles.owed}>−</AppText>
      </Pressable>
      <AppText style={styles.stepNum}>{localizeDigits(value, digits)}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${title} +`} onPress={() => set(Math.min(max, value + 1))} style={styles.step}>
        <AppText style={styles.owed}>+</AppText>
      </Pressable>
    </View>
  );
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.block}>
        {step(t('fasting.year'), y, setY, year - 30, year)}
        {step(t('fasting.howMany'), n, setN, 1, 30)}
        <View style={styles.chips}>
          {EARLIER.map((r) => (
            <Pressable key={r} accessibilityRole="radio" accessibilityState={{ checked: r === reason }} onPress={() => setReason(r)} style={[styles.chip, r === reason && styles.chipOn]}>
              <AppText style={[styles.rowSub, r === reason && styles.chipTextOn]}>{t(`fasting.r_${r}`)}</AppText>
            </Pressable>
          ))}
        </View>
        <GoldButton
          label={t('fasting.add')}
          onPress={() => {
            onAdd({ year: y, reason, n });
            onClose();
          }}
        />
      </View>
    </Sheet>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
    list: { gap: 10, paddingBottom: 40 },
    block: { gap: 10 },
    sums: { flexDirection: 'row', gap: 10 },
    sum: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(240,207,133,0.45)', backgroundColor: colors.glass },
    sumNum: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 42, color: colors.gold },
    zero: { color: colors.textMuted },
    sumTitle: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 23, color: colors.textStrong },
    sumSub: { fontSize: 12, lineHeight: 18, color: colors.textMuted },
    label: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 24, color: colors.gold, marginTop: 6 },
    row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    rowText: { flex: 1 },
    rowTitle: { fontFamily: fonts.semibold, fontSize: 14.5, lineHeight: 23, color: colors.textStrong },
    rowSub: { fontSize: 12.5, lineHeight: 20, color: colors.textMuted },
    owed: { fontSize: 13, lineHeight: 20, color: colors.gold },
    paid: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 20, backgroundColor: '#E9C373' },
    paidText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 20, color: '#14201B' },
    toast: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(240,207,133,0.45)' },
    toastText: { flex: 1, fontSize: 14, lineHeight: 22, color: colors.textStrong },
    rulings: { gap: 6, paddingHorizontal: 6 },
    verse: { fontFamily: fonts.quran, fontSize: 19, lineHeight: 36, color: colors.textStrong, textAlign: 'center' },
    note: { fontSize: 12, lineHeight: 19, color: colors.textFaint, textAlign: 'center', marginTop: 8 },
    step: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.borderMuted, alignItems: 'center', justifyContent: 'center' },
    stepNum: { minWidth: 44, textAlign: 'center', fontFamily: fonts.bold, fontSize: 16, lineHeight: 24, color: colors.textStrong },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.borderMuted },
    chipOn: { backgroundColor: lc('#E9C373'), borderColor: colors.gold },
    chipTextOn: { color: colors.onGold },
  }),
);
