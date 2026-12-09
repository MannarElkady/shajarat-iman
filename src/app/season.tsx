import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { nextInvitation } from '@/features/habit/invite';
import { toRecords } from '@/features/habit/ladder';
import { seasonKey } from '@/features/habit/season';
import { findDay } from '@/features/prayer/times';
import { localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { formatHijri } from '@/lib/format';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton } from '@/ui/components/Buttons';
import { InvitationFlow } from '@/ui/components/InvitationFlow';
import { SeasonArt } from '@/ui/illustrations/LadderArt';
import { colors, fonts, makeStyles, lcs, lc } from '@/ui/theme';

/** D-Season «موسم جديد»: review the plan, accept a ready invitation, or keep going. */
export default function SeasonScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const digits = useAppStore((s) => s.digits);
  const days = usePrayerStore((s) => s.days);
  const { records, awake, sunnahDone, sunnahUnlocked, lastInviteAt, paused, markSeasonSeen } = useHabitStore();
  const [now] = useState(() => Date.now());
  const [inviteOpen, setInviteOpen] = useState(false);

  const today = localDayKey(new Date(now));
  const hijri = findDay(days, today)?.hijri;
  const key = seasonKey(hijri);
  // Opening the screen counts as seen: one card per landmark.
  useEffect(() => {
    if (key) markSeasonSeen(key);
  }, [key, markSeasonSeen]);

  const invitation = nextInvitation({
    records: toRecords(records),
    sunnahDone,
    awake,
    unlocked: sunnahUnlocked,
    today,
    now,
    lastInviteAt,
    paused,
  });

  return (
    <View style={styles.root}>
      <LinearGradient colors={lcs(['#14231F', '#0E1C18', '#0D1511'] as const)} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
      <Svg width="100%" height={380} style={styles.light} pointerEvents="none">
        <Defs>
          <RadialGradient id="seasonLight" cx="50%" cy="40%" r="60%">
            <Stop offset="0" stopColor={lc('#FFD696')} stopOpacity={0.28} />
            <Stop offset="1" stopColor={lc('#FFD696')} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#seasonLight)" />
      </Svg>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.center}>
            <SeasonArt />
          </View>
          {hijri ? <AppText style={styles.date}>{`${formatHijri(hijri, t, digits)} ${localizeDigits(hijri.year, digits)}`}</AppText> : null}
          <AppText accessibilityRole="header" style={styles.title}>
            {t('season.title')}
          </AppText>
          <AppText style={styles.body}>{t('season.body')}</AppText>

          <View style={styles.card}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/settings')} style={[styles.row, invitation && styles.divider]}>
              <AppText style={styles.rowText}>{t('season.review')}</AppText>
              <AppText style={styles.rowSub}>{awake.map((p) => t(`prayers.${p}`)).join(' · ')}</AppText>
            </Pressable>
            {invitation ? (
              <Pressable accessibilityRole="button" onPress={() => setInviteOpen(true)} style={styles.row}>
                <AppText style={styles.rowText}>
                  {invitation.kind === 'fard'
                    ? t('season.ready', {
                        prayer: t(`prayers.${invitation.prayer}`),
                      })
                    : t('season.sunnahReady')}
                </AppText>
                <View style={styles.badge}>
                  <AppText style={styles.badgeText}>{t('season.badge')}</AppText>
                </View>
              </Pressable>
            ) : null}
          </View>

          <GoldButton label={t('season.keep')} onPress={() => router.back()} style={styles.keep} />
        </ScrollView>
      </SafeAreaView>
      {inviteOpen && invitation ? <InvitationFlow invitation={invitation} onClose={() => setInviteOpen(false)} /> : null}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: '#0D1511' },
    light: { position: 'absolute', top: 0, left: 0, right: 0 },
    safe: { flex: 1 },
    scroll: {
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingTop: 24,
      paddingBottom: 24,
      gap: 14,
    },
    center: { alignItems: 'center' },
    date: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.gold,
      textAlign: 'center',
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 28,
      lineHeight: 42,
      color: colors.textStrong,
      textAlign: 'center',
    },
    body: {
      fontSize: 16,
      lineHeight: 29,
      color: colors.textMuted,
      textAlign: 'center',
    },
    card: {
      borderRadius: 22,
      backgroundColor: 'rgba(18,34,28,0.75)',
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.2)',
      paddingVertical: 8,
      paddingHorizontal: 16,
    },
    row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10 },
    divider: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
    rowText: { flex: 1, fontSize: 16, lineHeight: 24 },
    rowSub: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    badge: {
      minHeight: 30,
      paddingHorizontal: 10,
      borderRadius: 15,
      justifyContent: 'center',
      backgroundColor: 'rgba(240,207,133,0.16)',
    },
    badgeText: { fontSize: 13, lineHeight: 20, color: colors.gold },
    keep: { marginTop: 'auto' },
  }),
);
