import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import privacy from '../../../content/privacy.json';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** Settings → More → «الخصوصية» (F09, D96): the same text as docs/privacy-policy.*.md. */
export default function PrivacyScreen() {
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const doc = privacy[language];
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('privacy.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          {doc.sections.map((s) => (
            <View key={s.h} style={styles.section}>
              <AppText accessibilityRole="header" style={styles.h}>
                {s.h}
              </AppText>
              {s.p.map((p) => (
                <AppText key={p} style={styles.p}>
                  {p}
                </AppText>
              ))}
            </View>
          ))}
          <AppText style={styles.updated}>{doc.updated}</AppText>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 16, paddingBottom: 24 },
    section: { gap: 6 },
    h: {
      fontFamily: fonts.bold,
      fontSize: 17,
      lineHeight: 26,
      color: colors.textStrong,
    },
    p: { fontSize: 15, lineHeight: 26, color: colors.textMuted },
    updated: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
  }),
);
