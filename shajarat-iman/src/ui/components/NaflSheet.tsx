import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { NaflKey, NaflWindow } from '@/features/prayer/nafl';
import { hhmmOf } from '@/lib/clock';
import { formatHM } from '@/notifications/cards';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { SunIcon, MoonIcon } from '@/ui/components/Icons';
import { Sheet } from '@/ui/components/Sheet';
import { colors, fonts, makeStyles } from '@/ui/theme';

type Props = {
  nafl: NaflKey | null;
  window: NaflWindow | null;
  done: boolean;
  onRecord: () => void;
  onUndo: () => void;
  onClose: () => void;
};

/** Tap on the Duha / Qiyam pill: its window, what it grows on the tree, «صليت ✓» (or «تراجع»). */
export function NaflSheet({ nafl, window: w, done, onRecord, onUndo, onClose }: Props) {
  const { t } = useTranslation();
  const { language } = useAppStore();
  const duha = nafl === 'sunnah_duha';
  const Icon = duha ? SunIcon : MoonIcon;
  return (
    <Sheet visible={!!nafl} onClose={onClose}>
      {nafl && w ? (
        <>
          <View style={styles.head}>
            <Icon size={40} color={colors.gold} strokeWidth={1.5} />
            <View style={styles.headText}>
              <AppText accessibilityRole="header" style={styles.title}>
                {t(duha ? 'nafl.duhaTitle' : 'nafl.qiyamTitle')}
              </AppText>
              <AppText style={styles.sub}>
                {t('nafl.window', {
                  from: formatHM(hhmmOf(w.start), language, useAppStore.getState().digits),
                  to: formatHM(hhmmOf(w.end), language, useAppStore.getState().digits),
                })}
              </AppText>
            </View>
          </View>
          <AppText style={styles.body}>{t(duha ? 'nafl.duhaBody' : 'nafl.qiyamBody')}</AppText>
          {done ? (
            <>
              <AppText style={styles.done}>{t('nafl.done')}</AppText>
              <TextButton label={t('nafl.undo')} onPress={onUndo} />
            </>
          ) : (
            <GoldButton label={t('nafl.prayed')} onPress={onRecord} />
          )}
        </>
      ) : null}
    </Sheet>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    headText: { flex: 1 },
    title: {
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 33,
      color: colors.textStrong,
    },
    sub: { fontSize: 14, lineHeight: 21, color: colors.textMuted },
    body: { fontSize: 16, lineHeight: 28, color: colors.text },
    done: {
      fontSize: 15,
      lineHeight: 24,
      color: '#9BE3B8',
      textAlign: 'center',
    },
  }),
);
