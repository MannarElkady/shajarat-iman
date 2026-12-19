import {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  IBMPlexSansArabic_700Bold,
  useFonts,
} from '@expo-google-fonts/ibm-plex-sans-arabic';
import { AmiriQuran_400Regular } from '@expo-google-fonts/amiri-quran';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { db } from '@/db/client';
import migrations from '@/db/migrations/migrations';
import { getSetting } from '@/db/settingsRepo';
import { deviceLanguage, initI18n } from '@/i18n';
import type { DigitStyle } from '@/lib/digits';
import { reloadApp, syncDirection, type Language } from '@/lib/direction';
import { PAUSE_ASK_END } from '@/features/habit/pauseAsk';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { useTravelStore } from '@/state/travelStore';
import { useMotionStore } from '@/state/motionStore';
import { useSoundStore } from '@/state/soundStore';
import { useThemeStore } from '@/state/themeStore';
import { colors, makeStyles } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

// Show the adhan notification even when the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let boot: { needsReload: boolean } | null = null;

/** Runs once after migrations: load saved settings, start i18n, hydrate the stores, sync RTL. */
function bootOnce() {
  if (boot) return boot;
  const language = getSetting<Language>('language', deviceLanguage());
  const digits = getSetting<DigitStyle | null>('digits', null) ?? undefined;
  initI18n(language);
  useAppStore.getState().hydrate(language, digits, getSetting('onboarded', false));
  usePrayerStore.getState().hydrate();
  useTravelStore.getState().hydrate();
  useSoundStore.getState().hydrate();
  useMotionStore.getState().hydrate();
  useThemeStore.getState().hydrate();
  // Keep the native direction in step with the saved language (F08).
  boot = { needsReload: syncDirection(language) };
  return boot;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_500Medium,
    IBMPlexSansArabic_600SemiBold,
    IBMPlexSansArabic_700Bold,
    AmiriQuran_400Regular,
  });
  const { success: migrated, error: migrationError } = useMigrations(db, migrations);
  // Safety nets: a slow font must not hold the app, and nothing may leave the splash up for ever.
  const [fontsLate, setFontsLate] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  useEffect(() => {
    const a = setTimeout(() => setFontsLate(true), 3000);
    const b = setTimeout(() => setStuck(true), 6000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);
  let state: { needsReload: boolean } | null = null;
  if (migrated && (fontsLoaded || fontError || fontsLate)) {
    try {
      state = bootOnce();
    } catch (e) {
      if (!bootError) setBootError(e instanceof Error ? e.message : String(e));
    }
  }
  const ready = state !== null && !state.needsReload;
  const failure = migrationError?.message ?? bootError ?? (stuck && !ready && !state?.needsReload ? 'Startup is taking too long' : null);

  useEffect(() => {
    if (!state) return;
    if (state.needsReload) void reloadApp();
    else void SplashScreen.hideAsync();
  }, [state]);

  useEffect(() => {
    if (failure) void SplashScreen.hideAsync();
  }, [failure]);

  if (failure) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorText}>{failure}</Text>
      </View>
    );
  }
  if (!ready) return null;
  return <AppShell />;
}

/**
 * Everything that reads the stores lives here, below the boot step: the boot hydrates the stores
 * while RootLayout renders, so RootLayout itself must not subscribe to them.
 */
function AppShell() {
  const onboarded = useAppStore((s) => s.onboarded);
  const scheme = useThemeStore((s) => s.scheme);
  const router = useRouter();
  const lastResponse = Notifications.useLastNotificationResponse();

  // Refresh times (and the adhan schedule) on start and whenever the app comes back (F07 rule 2).
  useEffect(() => {
    if (!onboarded) return;
    void usePrayerStore.getState().refresh();
    void useTravelStore.getState().check();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void usePrayerStore.getState().refresh();
        void useTravelStore.getState().check();
      }
    });
    return () => sub.remove();
  }, [onboarded]);

  // Tapping an adhan notification opens Today (F07 rule 6); the Friday reminder opens Surat al-Kahf (D93).
  useEffect(() => {
    const kind = lastResponse?.notification.request.content.data?.kind;
    if (!onboarded) return;
    if (kind === 'adhan') router.replace('/');
    if (kind === 'fast') router.push('/calendar' as never);
    if (kind === 'jumuah') router.push({ pathname: '/mushaf/[surah]', params: { surah: '18' } });
    // «حديث اليوم» on iOS (D172): its page.
    if (kind === 'hadith') {
      const url = lastResponse?.notification.request.content.data?.url;
      if (typeof url === 'string') router.push(url as never);
    }
    // «هل انتهت استراحتك؟»: «نعم» ends the pause and brings the cards back; a tap opens Settings (D104).
    if (kind === 'pause-ask') {
      if (lastResponse?.actionIdentifier === PAUSE_ASK_END) {
        // After this render pass: the store updates must not run while React is rendering.
        setTimeout(() => {
          useHabitStore.getState().setPaused(false);
          void usePrayerStore.getState().refresh();
          router.replace('/');
        }, 0);
      } else if (lastResponse?.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) router.push('/settings');
    }
  }, [onboarded, lastResponse, router]);

  return (
    <>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <Stack
        key={scheme}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.groundTop },
          animation: 'fade',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="city" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
    </>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    error: {
      flex: 1,
      backgroundColor: colors.groundTop,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    errorText: { color: colors.text, fontSize: 14 },
  }),
);
