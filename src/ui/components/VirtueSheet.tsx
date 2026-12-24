/**
 * «فضل سورة …» (D172, design §٥٦): each authentic hadith on the surah's virtue in its own card, word for word, with the
 * narrator, source and number, the grade, and a link to its page (Dorar.net, or the hadith page in the app's library).
 * In English the Arabic text stays, with the English source line; a library hadith also shows HadeethEnc's translation.
 */
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Virtue } from '@/features/quran/virtues';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { Sheet } from '@/ui/components/Sheet';
import { colors, fonts, makeStyles } from '@/ui/theme';

export function VirtueSheet({ visible, onClose, surahName, virtues }: { visible: boolean; onClose: () => void; surahName: string; virtues: Virtue[] }) {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const en = language === 'en';

  const sourceLine = (v: Virtue) => {
    const src = en ? (v.sourceEn ?? v.source) : v.source;
    const num = v.number ? ` (${localizeDigits(Number(v.number), digits)})` : '';
    const grade = en ? (v.gradeEn ?? v.grade) : v.grade;
    const who = v.narrator && !en ? `${t('virtue.narrator', { name: v.narrator })} · ` : '';
    return `${who}${src}${num} · ${grade}`;
  };
  const open = (v: Virtue) => {
    if (v.heen) {
      onClose();
      router.push({ pathname: '/hadith/h/[id]', params: { id: v.heen } });
    } else if (v.url) void Linking.openURL(v.url);
  };

  return (
    <Sheet visible={visible} onClose={onClose}>
      <AppText accessibilityRole="header" style={styles.title}>
        {t('virtue.title', { name: surahName })}
      </AppText>
      <ScrollView nestedScrollEnabled style={styles.scroll} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {virtues.map((v, i) => (
          <View key={i} style={styles.card}>
            {v.part ? <AppText style={styles.part}>{en ? v.partEn : v.part}</AppText> : null}
            <AppText style={styles.text}>{v.ar}</AppText>
            {en && v.en ? <AppText style={styles.textEn}>{v.en}</AppText> : null}
            <View style={styles.foot}>
              <AppText style={styles.source}>{sourceLine(v)}</AppText>
              <Pressable accessibilityRole="link" hitSlop={10} onPress={() => open(v)}>
                <AppText style={styles.link}>{v.heen ? t('virtue.openHadith') : t('virtue.openSource')}</AppText>
              </Pressable>
            </View>
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    title: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 28, color: colors.gold, marginBottom: 10 },
    scroll: { maxHeight: 520 },
    list: { gap: 10, paddingBottom: 6 },
    card: { gap: 6, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(169,181,174,0.2)', backgroundColor: 'rgba(255,255,255,0.035)' },
    part: { alignSelf: 'flex-start', fontSize: 11.5, lineHeight: 18, color: colors.gold },
    text: { fontSize: 16, lineHeight: 30, color: colors.text, writingDirection: 'rtl', textAlign: 'right' },
    textEn: { fontSize: 14, lineHeight: 22, color: colors.textMuted },
    foot: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    source: { flex: 1, fontSize: 11.5, lineHeight: 18, color: colors.textSubtle },
    link: { fontSize: 12, lineHeight: 18, color: colors.gold },
  }),
);
