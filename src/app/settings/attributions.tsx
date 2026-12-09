import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import attributions from '../../../content/attributions.json';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** Settings → More → «المصادر والتراخيص» (F09, 07): every source, its licence and link (selectable text). */
export default function AttributionsScreen() {
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('attrib.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <AppText style={styles.intro}>{t('attrib.intro')}</AppText>
          {attributions.map((a) => (
            <View key={a.id} style={styles.row}>
              <AppText style={styles.what}>{a.what[language]}</AppText>
              <AppText style={styles.source}>{a.source[language]}</AppText>
              <AppText style={styles.licence}>{a.licence[language]}</AppText>
              {a.url ? (
                <AppText selectable style={styles.url}>
                  {a.url}
                </AppText>
              ) : null}
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 10, paddingBottom: 24 },
    intro: { fontSize: 14, lineHeight: 23, color: colors.textMuted },
    row: {
      padding: 14,
      borderRadius: 18,
      backgroundColor: 'rgba(255,255,255,0.04)',
      borderWidth: 1,
      borderColor: colors.hairline,
      gap: 2,
    },
    what: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 24,
      color: colors.text,
    },
    source: { fontSize: 14, lineHeight: 22, color: colors.textMuted },
    licence: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    url: {
      fontSize: 13,
      lineHeight: 20,
      color: colors.gold,
      writingDirection: 'ltr',
      textAlign: 'left',
    },
  }),
);
