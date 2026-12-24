/**
 * What shows when the app or a screen fails: words a person can read, «حاول مجددًا», and the technical detail small
 * below. It may show before anything is loaded, so it uses the system font and finds the language itself.
 */
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getSetting } from '@/db/settingsRepo';
import i18n, { deviceLanguage, initI18n } from '@/i18n';
import type { Language } from '@/lib/direction';
import { useThemeStore } from '@/state/themeStore';
import { Medal } from '@/ui/components/prayerCard/Medal';
import { colors, makeStyles } from '@/ui/theme';

function words() {
  if (!i18n.isInitialized) {
    let language = deviceLanguage();
    try {
      language = getSetting<Language>('language', language);
    } catch {
      /* the database itself may be what failed */
    }
    initI18n(language);
  }
  return i18n.t.bind(i18n);
}

export function FailPage({ what, detail, onRetry }: { what: 'app' | 'page'; detail: string; onRetry: () => void }) {
  const t = words();
  const scheme = useThemeStore((s) => s.scheme);
  return (
    <View style={styles.page}>
      {/* The layout that normally sets this is what failed. */}
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <Medal icon="sprout" />
      <Text accessibilityRole="header" style={styles.title}>
        {t(what === 'app' ? 'fail.app' : 'fail.page')}
      </Text>
      <Text style={styles.safe}>{t('fail.safe')}</Text>
      <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}>
        <Text style={styles.buttonText}>{t('fail.retry')}</Text>
      </Pressable>
      <Text style={styles.detail}>{detail}</Text>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.groundTop, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
    title: { fontSize: 21, fontWeight: '700', color: colors.textStrong, textAlign: 'center' },
    safe: { fontSize: 14, lineHeight: 22, color: colors.textMuted, textAlign: 'center' },
    button: { minHeight: 52, paddingHorizontal: 36, borderRadius: 26, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
    buttonText: { fontSize: 16, fontWeight: '700', color: colors.groundTop },
    detail: { fontSize: 12, color: colors.textFaint, textAlign: 'center', writingDirection: 'ltr' },
  }),
);
