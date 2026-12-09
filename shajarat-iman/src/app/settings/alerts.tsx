import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlertSettings, LiveNextCard } from '@/ui/components/AlertSettings';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';

/** The follow-up and re-ask cards (D101), split from the adhan sound screen (M6). */
export default function AlertsScreen() {
  const { t } = useTranslation();
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('alerts.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <AlertSettings />
          <LiveNextCard />
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
  scroll: { gap: 14, paddingBottom: 24 },
});
