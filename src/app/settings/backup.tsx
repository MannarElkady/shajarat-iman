import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { backupFileName, parseBackup, type Parsed, type Summary } from '@/features/backup/backup';
import { liveSummary, readBackup, restoreBackup } from '@/features/backup/backupRepo';
import { localDayKey } from '@/lib/dates';
import { reloadApp } from '@/lib/direction';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton } from '@/ui/components/Buttons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { Sheet } from '@/ui/components/Sheet';
import { colors, fonts, makeStyles } from '@/ui/theme';

type Ok = Extract<Parsed, { ok: true }>;

/**
 * «النسخة الاحتياطية» (design §٤٢): the tree and the progress as one small file the person keeps (Files, Drive, WhatsApp…).
 * No account and no server. A restore shows what is on the phone next to what is in the file, then replaces it in one step.
 */
export default function BackupScreen() {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const num = (n: number) => localizeDigits(n, digits);
  const [now] = useState(liveSummary);
  const [last, setLast] = useState(() => getSetting<number | null>('backupLast', null));
  const [busy, setBusy] = useState<'save' | 'restore' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Ok | null>(null);
  const [done, setDone] = useState<Summary | null>(null);
  const [asking, setAsking] = useState(false);

  const saved = () => {
    const at = Date.now();
    setSetting('backupLast', at);
    setLast(at);
    setAsking(false);
  };

  const stats = (s: Summary) => [
    [s.prayers, t('backup.prayers')],
    [s.stories, t('backup.stories')],
    [s.fruits, t('backup.fruits')],
    [s.readDays, t('backup.readDays')],
  ] as const;
  const line = (s: Summary) => t('backup.line', { prayers: num(s.prayers), stories: num(s.stories), fruits: num(s.fruits) });

  const save = async () => {
    setError(null);
    setBusy('save');
    try {
      // Answers still waiting in the native queue count too.
      useHabitStore.getState().sync(usePrayerStore.getState().days);
      const file = new File(Paths.cache, backupFileName(localDayKey(new Date())));
      if (file.exists) file.delete();
      file.create();
      file.write(JSON.stringify(readBackup()));
      if (!(await Sharing.isAvailableAsync())) {
        setError(t('backup.noShare'));
        return;
      }
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: t('backup.shareTitle') });
      // The phone does not say whether the file was kept or the window just closed: ask.
      setAsking(true);
    } catch {
      setError(t('backup.saveFailed'));
    } finally {
      setBusy(null);
    }
  };

  const pick = async () => {
    setError(null);
    setBusy('restore');
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const parsed = parseBackup(await new File(res.assets[0].uri).text());
      if (!parsed.ok) {
        setError(t(`backup.err_${parsed.error}`));
        return;
      }
      setPicked(parsed);
    } catch {
      setError(t('backup.err_broken'));
    } finally {
      setBusy(null);
    }
  };

  const restore = () => {
    if (!picked) return;
    const target = picked;
    setPicked(null);
    setBusy('restore');
    try {
      restoreBackup(target.file);
      setDone(target.summary);
      // Everything is read again from the restored records.
      setTimeout(() => void reloadApp(), 1800);
    } catch {
      setBusy(null);
      setError(t('backup.restoreFailed'));
    }
  };

  const when = last ? new Date(last) : null;
  const whenText = when ? t('backup.last', { date: `${num(when.getDate())}/${num(when.getMonth() + 1)}/${num(when.getFullYear())}` }) : t('backup.never');

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('backup.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.hero}>
            <View style={styles.stats}>
              {stats(now).map(([n, label]) => (
                <View key={label} style={styles.stat}>
                  <AppText style={styles.statN}>{num(n)}</AppText>
                  <AppText style={styles.statL}>{label}</AppText>
                </View>
              ))}
            </View>
            <AppText style={styles.when}>{whenText}</AppText>
            <GoldButton label={t('backup.save')} onPress={() => void save()} busy={busy === 'save'} disabled={busy !== null} />
            <Pressable accessibilityRole="button" disabled={busy !== null} onPress={() => void pick()} style={[styles.outline, busy !== null && styles.off]}>
              <AppText style={styles.outlineText}>{t('backup.restore')}</AppText>
            </Pressable>
            {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
          </View>
          <AppText style={styles.section}>{t('backup.includes')}</AppText>
          <View style={styles.card}>
            <AppText style={styles.cardText}>{t('backup.includesText')}</AppText>
          </View>
          <AppText style={styles.foot}>{t('backup.footer')}</AppText>
        </ScrollView>

        <Sheet visible={!!picked} onClose={() => setPicked(null)}>
          {picked ? (
            <View style={styles.sheet}>
              <AppText style={styles.sheetTitle}>{t('backup.confirmTitle', { date: picked.file.createdAt ? `${num(new Date(picked.file.createdAt).getDate())}/${num(new Date(picked.file.createdAt).getMonth() + 1)}` : '' })}</AppText>
              <View style={styles.cmp}>
                <View style={styles.cmpBox}>
                  <AppText style={styles.cmpLabel}>{t('backup.onPhone')}</AppText>
                  <AppText style={styles.cmpValue}>{line(now)}</AppText>
                </View>
                <View style={[styles.cmpBox, styles.cmpGold]}>
                  <AppText style={styles.cmpLabel}>{t('backup.inFile')}</AppText>
                  <AppText style={[styles.cmpValue, styles.gold]}>{line(picked.summary)}</AppText>
                </View>
              </View>
              <AppText style={styles.note}>{t('backup.confirmNote')}</AppText>
              <GoldButton label={t('backup.confirm')} onPress={restore} />
              <Pressable accessibilityRole="button" onPress={() => setPicked(null)} style={styles.outline}>
                <AppText style={styles.outlineText}>{t('common.cancel')}</AppText>
              </Pressable>
            </View>
          ) : null}
        </Sheet>

        <Sheet visible={asking} onClose={() => setAsking(false)}>
          <View style={styles.sheet}>
            <AppText style={styles.sheetTitle}>{t('backup.askTitle')}</AppText>
            <AppText style={styles.note}>{t('backup.askNote')}</AppText>
            <GoldButton label={t('backup.askYes')} onPress={saved} />
            <Pressable accessibilityRole="button" onPress={() => setAsking(false)} style={styles.outline}>
              <AppText style={styles.outlineText}>{t('backup.askNo')}</AppText>
            </Pressable>
          </View>
        </Sheet>

        {done ? (
          <View pointerEvents="none" style={styles.toast}>
            <AppText style={styles.toastTitle}>{t('backup.restored')}</AppText>
            <AppText style={styles.toastText}>{line(done)}</AppText>
          </View>
        ) : null}
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 14, paddingBottom: 30 },
    hero: { padding: 16, gap: 12, borderRadius: 24, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    stats: { flexDirection: 'row', justifyContent: 'space-around' },
    stat: { alignItems: 'center' },
    statN: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 34, color: colors.gold },
    statL: { fontSize: 12.5, color: colors.textSubtle },
    when: { textAlign: 'center', fontSize: 13, color: colors.textSubtle },
    outline: { minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(240,207,133,0.5)', alignItems: 'center', justifyContent: 'center' },
    outlineText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.gold },
    off: { opacity: 0.5 },
    error: { textAlign: 'center', fontSize: 14, lineHeight: 22, color: '#E9A27A' },
    section: { fontFamily: fonts.semibold, fontSize: 14, color: colors.gold, marginHorizontal: 4 },
    card: { padding: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    cardText: { fontSize: 14, lineHeight: 23, color: colors.textMuted },
    foot: { fontSize: 12.5, lineHeight: 20, color: colors.textFaint, marginHorizontal: 4 },
    sheet: { gap: 14, padding: 4 },
    sheetTitle: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 30, color: colors.textStrong },
    cmp: { flexDirection: 'row', gap: 8 },
    cmpBox: { flex: 1, padding: 10, gap: 4, borderRadius: 14, borderWidth: 1, borderColor: colors.borderMuted },
    cmpGold: { borderColor: 'rgba(240,207,133,0.55)' },
    cmpLabel: { fontSize: 11.5, color: colors.textSubtle },
    cmpValue: { fontSize: 13, lineHeight: 20, color: colors.text },
    gold: { color: colors.gold },
    note: { fontSize: 13, lineHeight: 21, color: colors.textMuted },
    toast: { position: 'absolute', left: 16, right: 16, top: 90, padding: 14, gap: 2, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(240,207,133,0.55)', backgroundColor: 'rgba(15,31,26,0.96)' },
    toastTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.gold },
    toastText: { fontSize: 13, color: colors.textMuted },
  }),
);
