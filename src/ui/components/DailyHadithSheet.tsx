/**
 * «حديث اليوم» settings (D172, design §٥٤): opened from Settings › الذكر. The switch (on by default), the time on the same
 * wheel as «أيام العذر» (10:00 by default) and three short lines: no effect on the tree, stops during «أيام العذر», the same
 * hadith as the library and «البستان». Every change re-plans the cards.
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { getDailyHadith, setDailyHadith, type DailyHadith } from '@/features/hadith/dailySettings';
import { formatHM } from '@/notifications/cards';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { ExcusedIcon, HadithIcon, LeafIcon, SearchIcon } from '@/ui/components/Icons';
import { Sheet } from '@/ui/components/Sheet';
import { Toggle } from '@/ui/components/Toggle';
import { WheelTime } from '@/ui/components/WheelTime';
import { colors, fonts, lc, makeStyles, type } from '@/ui/theme';

export function DailyHadithSheet({ visible, onClose, onChange }: { visible: boolean; onClose: () => void; onChange?: (v: DailyHadith) => void }) {
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const [cfg, setCfg] = useState(getDailyHadith);
  const [timeOpen, setTimeOpen] = useState(false);
  const save = (v: DailyHadith) => {
    setCfg(v);
    setDailyHadith(v);
    onChange?.(v);
    usePrayerStore.getState().refreshSoon();
  };
  const lines = [
    { key: 'l1', icon: <LeafIcon size={13} color={lc('#8FD3AE')} /> },
    { key: 'l2', icon: <ExcusedIcon size={13} color={lc('#F4B6A8')} strokeWidth={1.8} /> },
    { key: 'l3', icon: <SearchIcon size={13} color={colors.textMuted} /> },
  ];
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.head}>
        <View style={styles.bigIcon}>
          <HadithIcon size={26} color={colors.gold} />
        </View>
        <View style={styles.headText}>
          <AppText accessibilityRole="header" style={styles.title}>
            {t('dailyHadith.title')}
          </AppText>
          <AppText style={styles.sub}>{t(Platform.OS === 'ios' ? 'dailyHadith.subIos' : 'dailyHadith.sub')}</AppText>
        </View>
        <Toggle value={cfg.on} onChange={(on) => save({ ...cfg, on })} label={t('dailyHadith.title')} />
      </View>
      {cfg.on ? (
        <View style={styles.timeBox}>
          <Pressable accessibilityRole="button" onPress={() => setTimeOpen(!timeOpen)} style={styles.timeRow}>
            <AppText style={styles.timeLabel}>{t('dailyHadith.time')}</AppText>
            <AppText style={styles.time}>{formatHM(cfg.time, language, digits)}</AppText>
          </Pressable>
          {timeOpen ? <WheelTime value={cfg.time} onChange={(time) => save({ ...cfg, time })} /> : null}
        </View>
      ) : null}
      <View style={styles.lines}>
        {lines.map((l) => (
          <View key={l.key} style={styles.line}>
            <View style={styles.lineIcon}>{l.icon}</View>
            <AppText style={styles.lineText}>{t(`dailyHadith.${l.key}`)}</AppText>
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    bigIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(240,207,133,0.55)', backgroundColor: 'rgba(62,58,34,0.55)' },
    headText: { flex: 1 },
    title: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 30, color: colors.textStrong },
    sub: { ...type.caption, color: colors.textSubtle },
    timeBox: { marginTop: 14, gap: 6 },
    timeRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(240,207,133,0.45)' },
    timeLabel: { ...type.small, color: colors.textMuted },
    time: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24, color: colors.gold },
    lines: { gap: 9, marginTop: 14 },
    line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    lineIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(169,181,174,0.3)' },
    lineText: { flex: 1, ...type.small, color: colors.text },
  }),
);
