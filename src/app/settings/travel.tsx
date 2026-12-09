import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isAway } from '@/features/location/travel';
import { usePrayerStore } from '@/state/prayerStore';
import { useTravelStore } from '@/state/travelStore';
import { AppText } from '@/ui/components/AppText';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader, SettingsCard, SettingsRow } from '@/ui/components/SettingsList';
import { Toggle } from '@/ui/components/Toggle';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** «وضع السفر» (design §٤٢): follow the phone's city when it moves far; the main city and the one now; a way back. */
export default function TravelScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const settings = useTravelStore((s) => s.settings);
  const place = usePrayerStore((s) => s.place);
  const [denied, setDenied] = useState(false);
  const away = isAway(settings, place);
  const home = away ? settings.home : place;
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('travel.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <SettingsCard>
            <SettingsRow
              label={t('travel.follow')}
              right={
                <Toggle
                  label={t('travel.follow')}
                  value={settings.on}
                  onChange={(v) => {
                    void useTravelStore.getState().setOn(v).then((ok) => setDenied(!ok));
                  }}
                />
              }
            />
            <SettingsRow label={t('travel.home')} value={home?.name || undefined} chevron={!away} onPress={away ? undefined : () => router.push('/city')} />
            <SettingsRow label={t('travel.now')} value={place?.name || undefined} chevron={away} last onPress={away ? () => router.push('/city') : undefined} />
          </SettingsCard>
          {denied ? <AppText style={styles.warn}>{t('travel.denied')}</AppText> : null}
          {away ? (
            <Pressable accessibilityRole="button" onPress={() => void useTravelStore.getState().goHome()} style={styles.back}>
              <AppText style={styles.backText}>{t('travel.backTo', { city: settings.home?.name || t('travel.home') })}</AppText>
            </Pressable>
          ) : null}
          <AppText style={styles.foot}>{t('travel.footer')}</AppText>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 14, paddingBottom: 30 },
    warn: { fontSize: 14, lineHeight: 22, color: '#E9A27A', marginHorizontal: 4 },
    back: { minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(240,207,133,0.5)', alignItems: 'center', justifyContent: 'center' },
    backText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.gold },
    foot: { fontSize: 12.5, lineHeight: 20, color: colors.textFaint, marginHorizontal: 4 },
  }),
);
