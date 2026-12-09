import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { distanceKm } from '@/features/location/travel';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { useTravelStore } from '@/state/travelStore';
import { AppText } from '@/ui/components/AppText';
import { PlaneIcon } from '@/ui/components/Icons';
import { colors, fonts, gradients, makeStyles } from '@/ui/theme';

/** «هل أنت في … الآن؟» (design §٤٢): shown on Today when travel mode finds the phone far from the saved city. Asks before anything changes. */
export function TravelCard() {
  const { t } = useTranslation();
  const offer = useTravelStore((s) => s.offer);
  const place = usePrayerStore((s) => s.place);
  const digits = useAppStore((s) => s.digits);
  if (!offer) return null;
  const km = place ? Math.round(distanceKm(place, offer)) : 0;
  const city = offer.name || t('travel.newPlace');
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.icon}>
          <PlaneIcon size={18} color={colors.gold} />
        </View>
        <View style={styles.text}>
          <AppText style={styles.title}>{t('travel.ask', { city })}</AppText>
          <AppText style={styles.sub}>{t('travel.askSub', { km: localizeDigits(km, digits), from: place?.name || t('travel.home') })}</AppText>
        </View>
      </View>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" onPress={() => void useTravelStore.getState().accept()} style={styles.yesWrap}>
          <LinearGradient colors={gradients.gold} style={styles.yes}>
            <AppText style={styles.yesText}>{t('travel.update')}</AppText>
          </LinearGradient>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => useTravelStore.getState().dismiss()} style={styles.no}>
          <AppText style={styles.noText} numberOfLines={1}>
            {t('travel.stay', { city: place?.name || t('travel.home') })}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    card: { padding: 14, gap: 12, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(240,207,133,0.5)', backgroundColor: 'rgba(16,33,27,0.96)' },
    top: { flexDirection: 'row', gap: 10, alignItems: 'center' },
    icon: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(240,207,133,0.4)', alignItems: 'center', justifyContent: 'center' },
    text: { flex: 1 },
    title: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 26, color: colors.textStrong },
    sub: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    row: { flexDirection: 'row', gap: 8 },
    yesWrap: { flex: 1.2 },
    yes: { minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    yesText: { fontFamily: fonts.bold, fontSize: 14.5, color: colors.onGold },
    no: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.borderMuted, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
    noText: { fontSize: 13, color: colors.textMuted },
  }),
);
