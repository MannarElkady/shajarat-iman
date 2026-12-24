import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { PrayerAlarm } from '../../../modules/prayer-alarm';
import { PrayerOverlay } from '../../../modules/prayer-overlay';
import { SETUP_STEPS, stepIndex } from '@/features/onboarding/steps';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useSoundStore } from '@/state/soundStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { CheckText } from '@/ui/components/CheckText';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { RemindersArt } from '@/ui/illustrations/OnboardingArt';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

type Perm = 'unknown' | 'granted' | 'denied';

const Bell = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 20h4" stroke={colors.gold} strokeWidth={1.6} fill="none" />
  </Svg>
);
const Clock = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Circle cx={12} cy={12} r={8} stroke={lc('#8FD3AE')} strokeWidth={1.6} fill="none" />
    <Path d="M12 7v5l3 2" stroke={lc('#8FD3AE')} strokeWidth={1.6} fill="none" />
  </Svg>
);
const Card = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Rect x={4} y={3} width={16} height={18} rx={3} stroke={lc('#F7B7C4')} strokeWidth={1.6} fill="none" />
    <Rect x={6.5} y={11} width={11} height={7} rx={2} fill={lc('#F7B7C4')} opacity={0.6} />
  </Svg>
);

/**
 * Onboarding 4 — reminders (M7 store look): an illustration and three rows, each with its state
 * (notifications · exact alarms · the prayer card over other apps). The gold button asks for the
 * next missing one; when all are on it reads «ابدأ».
 */
export default function RemindersScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { digits, finishOnboarding } = useAppStore();
  const [perm, setPerm] = useState<Perm>('unknown');
  // iPhone has no exact-alarm or over-other-apps permission: only the notification one is asked.
  const [exact, setExact] = useState(Platform.OS === 'ios');
  const [overlay, setOverlay] = useState(PrayerOverlay.canDrawOverlays());
  // iPhone, iOS 26.1+: the alarm that rings the whole adhan.
  const alarmAsked = PrayerAlarm.supported();
  const [alarm, setAlarm] = useState(PrayerAlarm.allowed());

  useEffect(() => {
    void Notifications.getPermissionsAsync().then((p) => setPerm(p.granted ? 'granted' : 'unknown'));
    const android = Platform.OS === 'android';
    if (android) void Notifications.getExactAlarmPermissionsAsync().then((p) => setExact(p.granted));
    // Coming back from the system settings: re-check both special permissions.
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      setOverlay(PrayerOverlay.canDrawOverlays());
      if (android) void Notifications.getExactAlarmPermissionsAsync().then((p) => setExact(p.granted));
      void usePrayerStore.getState().refresh();
    });
    return () => sub.remove();
  }, []);

  const enable = async () => {
    const p = await Notifications.requestPermissionsAsync();
    setPerm(p.granted ? 'granted' : 'denied');
    if (p.granted) void usePrayerStore.getState().refresh();
  };

  /** Android 14+ denies exact alarms by default; without them the cards may come late (F07 rule 5). */
  const enableExact = async () => {
    try {
      const p = await Notifications.requestExactAlarmPermissionsAsync();
      setExact(p.granted);
      if (p.granted) void usePrayerStore.getState().refresh();
    } catch {
      // The settings screen could not be opened; inexact alarms still work.
    }
  };

  const enableAlarm = async () => {
    if (!(await PrayerAlarm.requestPermission())) return;
    setAlarm(true);
    useSoundStore.getState().setOnSilent(true);
  };

  const finish = () => {
    finishOnboarding();
    router.replace('/');
  };

  const total = SETUP_STEPS.length;
  const n = stepIndex('reminders') + 1;
  const granted = perm === 'granted';
  const overlayOk = overlay || !PrayerOverlay.available;
  const alarmOk = alarm || !alarmAsked;
  const allSet = granted && exact && overlayOk && alarmOk;

  // The next missing permission, in order; denied notifications do not block the rest.
  const next: { label: string; onPress: () => void } =
    !granted && perm !== 'denied'
      ? { label: t('onb.enableNotifications'), onPress: enable }
      : !exact
        ? { label: t('onb.nextExact'), onPress: enableExact }
        : !overlayOk
          ? {
              label: t('onb.nextOverlay'),
              onPress: () => PrayerOverlay.openOverlaySettings(),
            }
          : !alarmOk
            ? { label: t('onb.nextAlarm'), onPress: enableAlarm }
            : { label: t('onb.done'), onPress: finish };

  return (
    <ScreenBackground stars={false}>
      <ScrollView contentContainerStyle={[styles.body, { paddingTop: 24 + insets.top, paddingBottom: 34 + insets.bottom }]}>
        <AppText style={styles.step}>
          {t('onb.stepOf', {
            n: localizeDigits(n, digits),
            total: localizeDigits(total, digits),
          })}
        </AppText>
        <View style={styles.art}>
          <RemindersArt width={250} title={t('onb.cardArtTitle')} />
        </View>
        <AppText accessibilityRole="header" style={styles.title}>
          {allSet ? t('onb.remindersDoneTitle') : t('onb.remindersTitle')}
        </AppText>
        <AppText style={styles.sub}>{allSet ? t('onb.remindersDoneBody') : t('onb.remindersBody')}</AppText>

        <View style={styles.rows}>
          <Row
            icon={<Bell />}
            title={t('onb.notifications')}
            hint={t('onb.notifHint')}
            on={granted}
            onPress={granted ? undefined : enable}
            enableLabel={t('onb.enable')}
            enabledLabel={t('onb.enabled')}
          />
          {perm === 'denied' ? <AppText style={styles.denied}>{t('onb.notifDenied')}</AppText> : null}
          {Platform.OS === 'android' ? (
            <Row
              icon={<Clock />}
              title={t('onb.exactTitle')}
              hint={t('onb.exactShort')}
              on={exact}
              onPress={exact ? undefined : enableExact}
              enableLabel={t('onb.enable')}
              enabledLabel={t('onb.enabled')}
            />
          ) : null}
          {alarmAsked ? (
            <Row
              icon={<Clock />}
              title={t('onb.alarmTitle')}
              hint={t('onb.alarmShort')}
              on={alarm}
              onPress={alarm ? undefined : enableAlarm}
              enableLabel={t('onb.enable')}
              enabledLabel={t('onb.enabled')}
            />
          ) : null}
          {PrayerOverlay.available ? (
            <Row
              icon={<Card />}
              title={t('onb.overlayTitle')}
              hint={t('onb.overlayShort')}
              on={overlay}
              onPress={overlay ? undefined : () => PrayerOverlay.openOverlaySettings()}
              enableLabel={t('onb.enable')}
              enabledLabel={t('onb.enabled')}
            />
          ) : null}
        </View>

        <View style={styles.actions}>
          <GoldButton label={next.label} onPress={next.onPress} />
          {allSet ? null : <TextButton label={t('onb.later')} onPress={finish} style={styles.later} />}
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

function Row({
  icon,
  title,
  hint,
  on,
  onPress,
  enableLabel,
  enabledLabel,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  on: boolean;
  onPress?: () => void;
  enableLabel: string;
  enabledLabel: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ checked: on }} disabled={!onPress} onPress={onPress} style={styles.row}>
      <View style={styles.icon}>{icon}</View>
      <View style={styles.rowText}>
        <AppText style={styles.rowTitle}>{title}</AppText>
        <AppText style={styles.rowHint}>{hint}</AppText>
      </View>
      {on ? (
        <View style={styles.okChip}>
          <CheckText style={styles.okText} color={colors.leafGlow} size={12}>
            {enabledLabel}
          </CheckText>
        </View>
      ) : (
        <View style={styles.chip}>
          <AppText style={styles.chipText}>{enableLabel}</AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    body: { flexGrow: 1, paddingHorizontal: 20, gap: 10 },
    step: { fontSize: 13, lineHeight: 20, color: colors.gold },
    art: { alignItems: 'center' },
    title: {
      fontFamily: fonts.bold,
      fontSize: 24,
      lineHeight: 36,
      color: colors.textStrong,
      textAlign: 'center',
    },
    sub: {
      fontSize: 15,
      lineHeight: 25,
      color: colors.textMuted,
      textAlign: 'center',
    },
    rows: { gap: 10, marginTop: 8 },
    row: {
      minHeight: 68,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 18,
      backgroundColor: 'rgba(255,255,255,0.04)',
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.22)',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    icon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(255,255,255,0.06)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowText: { flex: 1 },
    rowTitle: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      lineHeight: 23,
      color: colors.text,
    },
    rowHint: { fontSize: 12.5, lineHeight: 19, color: colors.textSubtle },
    chip: {
      height: 32,
      paddingHorizontal: 14,
      borderRadius: 16,
      backgroundColor: colors.gold,
      justifyContent: 'center',
    },
    chipText: {
      fontFamily: fonts.bold,
      fontSize: 13,
      lineHeight: 20,
      color: colors.onGold,
    },
    okChip: {
      height: 32,
      paddingHorizontal: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: 'rgba(143,211,174,0.5)',
      justifyContent: 'center',
    },
    okText: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 20 },
    denied: {
      fontSize: 13,
      lineHeight: 21,
      color: colors.textSubtle,
      textAlign: 'center',
    },
    actions: { marginTop: 'auto', gap: 8, paddingTop: 14 },
    later: { alignSelf: 'center', minHeight: 48 },
  }),
);
