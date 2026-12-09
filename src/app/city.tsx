import * as Localization from 'expo-localization';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { locateDevice } from '@/features/location/locate';
import { searchPlaces, type Place } from '@/features/location/nominatim';
import { setOnbStep } from '@/features/onboarding/steps';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { PinIcon, SearchIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, fonts, makeStyles } from '@/ui/theme';

type Status = 'idle' | 'searching' | 'done' | 'error' | 'locating' | 'locateFailed';

/**
 * City picker (F01 screen 2 manual path; Settings «مدينتك»). Online search with Nominatim (D51):
 * it runs on submit only, as its usage policy asks.
 */
export default function CityScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const language = useAppStore((s) => s.language);
  const setPlace = usePrayerStore((s) => s.setPlace);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState<Status>('idle');

  const search = async () => {
    if (query.trim().length < 2) return;
    setStatus('searching');
    try {
      setResults(await searchPlaces(query, language, Localization.getLocales()[0]?.regionCode ?? undefined));
      setStatus('done');
    } catch {
      setStatus('error');
    }
  };

  const pick = async (place: Place) => {
    await setPlace(place);
    if (from === 'onboarding') {
      setOnbStep('plan');
      router.dismissTo('/plan');
    } else {
      router.back();
    }
  };

  const useLocation = async () => {
    setStatus('locating');
    const r = await locateDevice(language);
    if ('place' in r) return pick(r.place);
    setStatus('locateFailed');
  };

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('city.title')} backLabel={t('common.back')} />

        <View style={styles.search}>
          <SearchIcon color={colors.textSubtle} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={search}
            placeholder={t('city.placeholder')}
            placeholderTextColor={colors.textFaint}
            returnKeyType="search"
            autoFocus
            style={styles.input}
            accessibilityLabel={t('city.placeholder')}
          />
          <Pressable accessibilityRole="button" onPress={search} style={styles.searchBtn} hitSlop={6}>
            <AppText style={styles.searchBtnText}>{t('city.search')}</AppText>
          </Pressable>
        </View>

        <Pressable accessibilityRole="button" onPress={useLocation} style={styles.locate}>
          <PinIcon color={colors.leafLight} />
          <AppText style={styles.locateText}>{t('city.useLocation')}</AppText>
          {status === 'locating' ? <ActivityIndicator color={colors.gold} /> : null}
        </Pressable>

        {status === 'searching' ? <ActivityIndicator color={colors.gold} style={styles.spinner} /> : null}
        {status === 'error' ? <AppText style={styles.note}>{t('city.error')}</AppText> : null}
        {status === 'locateFailed' ? <AppText style={styles.note}>{t('onb.locationFailed')}</AppText> : null}
        {status === 'done' && results.length === 0 ? <AppText style={styles.note}>{t('city.none')}</AppText> : null}

        {results.length > 0 ? (
          <View style={styles.card}>
            <FlatList
              data={results}
              keyExtractor={(p, i) => `${p.lat},${p.lng},${i}`}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item, index }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => pick(item)}
                  style={({ pressed }) => [styles.row, index < results.length - 1 && styles.divider, pressed && styles.pressed]}
                >
                  <AppText style={styles.name}>{item.name}</AppText>
                  {item.detail ? <AppText style={styles.detail}>{item.detail}</AppText> : null}
                </Pressable>
              )}
            />
          </View>
        ) : null}

        <View style={styles.spacer} />
        <AppText style={styles.credit}>{t('city.credit')}</AppText>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    search: {
      height: 54,
      borderRadius: 27,
      paddingStart: 16,
      paddingEnd: 6,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.borderGold,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    input: {
      flex: 1,
      height: 54,
      color: colors.text,
      fontFamily: fonts.regular,
      fontSize: 16,
      textAlign: 'auto',
      writingDirection: 'auto',
    },
    searchBtn: {
      height: 42,
      paddingHorizontal: 16,
      borderRadius: 21,
      backgroundColor: 'rgba(46,74,63,0.95)',
      justifyContent: 'center',
    },
    searchBtnText: {
      fontFamily: fonts.semibold,
      fontSize: 14,
      lineHeight: 22,
      color: colors.textStrong,
    },
    locate: {
      minHeight: 52,
      paddingHorizontal: 16,
      borderRadius: 20,
      backgroundColor: 'rgba(18,34,28,0.5)',
      borderWidth: 1,
      borderColor: 'rgba(95,176,138,0.35)',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    locateText: { flex: 1, fontSize: 15, lineHeight: 24, color: colors.text },
    spinner: { marginTop: 8 },
    note: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.textSubtle,
      textAlign: 'center',
    },
    card: {
      flexShrink: 1,
      borderRadius: 22,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.18)',
      overflow: 'hidden',
    },
    row: {
      minHeight: 60,
      paddingHorizontal: 16,
      paddingVertical: 8,
      justifyContent: 'center',
    },
    divider: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
    pressed: { backgroundColor: 'rgba(255,255,255,0.04)' },
    name: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
    detail: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    spacer: { flex: 1 },
    credit: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textFaint,
      textAlign: 'center',
    },
  }),
);
