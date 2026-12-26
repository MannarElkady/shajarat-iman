import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { usePermissions } from '@/features/permissions/usePermissions';
import { AlertSettings } from '@/ui/components/AlertSettings';
import { DetailRow } from '@/ui/components/DetailRow';
import { PermissionIcon } from '@/ui/components/PermissionIcon';
import { useSideways } from '@/ui/components/prayerCard/CardFrame';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader, SettingsCard } from '@/ui/components/SettingsList';

/** The follow-up and re-ask cards (D101), split from the adhan sound screen (M6). */
export default function AlertsScreen() {
  const { t } = useTranslation();
  const side = useSideways();
  // Android only: a phone that may stop the app in the background may stop the adhan.
  const { list, request } = usePermissions();
  const battery = list.find((p) => p.id === 'battery');
  return (
    <ScreenBackground stars={false} wide={side}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('alerts.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={[styles.scroll, side && styles.cols]} showsVerticalScrollIndicator={false}>
          <View style={side ? styles.col : undefined}>
            <AlertSettings />
          </View>
          {battery ? (
            <View style={side ? styles.col : undefined}>
              <SettingsCard>
                <DetailRow
                  icon={<PermissionIcon id="battery" />}
                  title={t('perm.batteryRow')}
                  sub={battery.ok ? t('perm.allowed') : t('perm.batterySub')}
                  onPress={() => void request('battery')}
                  last
                />
              </SettingsCard>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
  scroll: { gap: 14, paddingBottom: 24 },
  cols: { flexDirection: 'row', alignItems: 'flex-start' },
  col: { flex: 1 },
});
