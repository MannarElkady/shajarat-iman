import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { PrayerOverlay } from '../../../modules/prayer-overlay';
import { isAway } from '@/features/location/travel';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { useTravelStore } from '@/state/travelStore';
import { AppText } from '@/ui/components/AppText';
import { PlaneIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** What `muteUntil` says now: 0, or the time the phone is kept quiet until. Re-read on focus, on return, and when it ends. */
function useMuteUntil() {
  const [until, setUntil] = useState(0);
  const read = useCallback(() => setUntil(PrayerOverlay.muteUntil()), []);
  useFocusEffect(read);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && read());
    return () => sub.remove();
  }, [read]);
  useEffect(() => {
    if (!until) return;
    const timer = setTimeout(read, Math.max(1000, until - Date.now() + 500));
    return () => clearTimeout(timer);
  }, [until, read]);
  return { until, read };
}

/** Small chips under the date on Today (design §٤٢): «مسافر · …» and «الهاتف صامت حتى … · أعِده الآن». Nothing when neither applies. */
/** `inline`: in the side column of Today sideways, in the flow instead of floating under the date. */
export function TodayChips({ top, inline }: { top?: number; inline?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const digits = useAppStore((s) => s.digits);
  const settings = useTravelStore((s) => s.settings);
  const place = usePrayerStore((s) => s.place);
  const { until, read } = useMuteUntil();
  const away = isAway(settings, place);
  if (!away && !until) return null;
  const hm = (ms: number) => {
    const d = new Date(ms);
    return localizeDigits(`${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`, digits);
  };
  return (
    <View pointerEvents="box-none" style={[styles.row, inline ? styles.inline : { top }]}>
      {until ? (
        <View style={styles.chip}>
          <AppText style={styles.text}>{t('mute.chip', { time: hm(until) })}</AppText>
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => {
              PrayerOverlay.endMute();
              read();
            }}
          >
            <AppText style={[styles.text, styles.act]}>{t('mute.restore')}</AppText>
          </Pressable>
        </View>
      ) : null}
      {away ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/settings/travel')} style={styles.chip}>
          <PlaneIcon size={14} color={colors.gold} />
          <AppText style={styles.text}>{t('travel.chip', { city: place?.name || t('travel.newPlace') })}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    row: { position: 'absolute', start: 16, end: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
    inline: { position: 'relative', start: 0, end: 0 },
    chip: {
      minHeight: 32,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.5)',
      backgroundColor: 'rgba(8,19,15,0.85)',
    },
    text: { fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 19, color: colors.gold },
    act: { color: colors.textStrong },
  }),
);
