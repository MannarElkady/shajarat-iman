import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PRAYERS } from '@/features/prayer/types';
import { showsExcused, type Gender } from '@/features/profile/gender';
import type { Language } from '@/lib/direction';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { setExcused } from '@/state/excused';
import { useHabitStore } from '@/state/habitStore';
import { getMute } from '@/features/mute/plan';
import { getDailyHadith } from '@/features/hadith/dailySettings';
import { formatHM } from '@/notifications/cards';
import { missing, usePermissions } from '@/features/permissions/usePermissions';
import { getSetting } from '@/db/settingsRepo';
import { getTravel } from '@/features/location/travel';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import {
  BeadsIcon,
  BellIcon,
  BookIcon,
  CheckIcon,
  PhoneIcon,
  BoxIcon,
  ForwardIcon,
  GlobeIcon,
  HadithIcon,
  LanternIcon,
  LeafIcon,
  ManIcon,
  MoonIcon,
  PinIcon,
  PlaneIcon,
  SlidersIcon,
  SpeakerIcon,
  WomanIcon,
} from '@/ui/components/Icons';
import { TreeEmblem, type LeafState } from '@/ui/components/TreeEmblem';
import { DailyHadithSheet } from '@/ui/components/DailyHadithSheet';
import { useSideways } from '@/ui/components/prayerCard/CardFrame';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader, SectionLabel, SettingsCard, SettingsRow } from '@/ui/components/SettingsList';
import { colors, fonts, lc, makeStyles, type } from '@/ui/theme';

/** A column sideways; upright its rows stay part of the one list. */
function Column({ side, children }: { side: boolean; children: React.ReactNode }) {
  return side ? <View style={styles.col}>{children}</View> : <>{children}</>;
}

/** Settings (design §٤٦): «خطتي» as a card with the tree emblem, then four named groups, each row with its icon and value. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const gender = useAppStore((s) => s.gender);
  const setGender = useAppStore((s) => s.setGender);
  const place = usePrayerStore((s) => s.place);
  const awake = useHabitStore((s) => s.awake);
  const followed = PRAYERS.filter((p) => awake.includes(p));
  // The emblem's leaves light for the prayers the plan follows.
  const leaves: LeafState[] = PRAYERS.map((p) => (awake.includes(p) ? 'on' : 'up'));

  // Sideways: the groups in two columns.
  const side = useSideways();
  const travel = getTravel();
  const mute = getMute();
  const [daily, setDaily] = useState(getDailyHadith);
  const [dailyOpen, setDailyOpen] = useState(false);
  const backupAt = getSetting<number | null>('backupLast', null);
  // A small mark when something the adhan needs is off.
  const permissionOff = missing(usePermissions().list).length > 0;
  const options: { key: Language; label: string }[] = [
    { key: 'ar', label: t('settings.languageAr') },
    { key: 'en', label: t('settings.languageEn') },
  ];

  // A two-choice switch (language, «أنا»): the chosen side is lit.
  function seg<K extends string>(opts: { key: K; label: string }[], value: K | null, onPick: (k: K) => void) {
    return (
      <View accessibilityRole="radiogroup" style={styles.segment}>
        {opts.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              hitSlop={{ top: 8, bottom: 8 }}
              onPress={() => !on && onPick(o.key)}
              style={[styles.segBtn, on && styles.segOn]}
            >
              <AppText style={[styles.segText, on && styles.segTextOn]}>{o.label}</AppText>
            </Pressable>
          );
        })}
      </View>
    );
  }
  const segment = seg(options, language, (k) => void setLanguage(k));
  // «أنا» (D169): only women see «أيام العذر»; switching away from «امرأة» also ends open excused days.
  const pickGender = (g: Gender) => {
    setGender(g);
    if (!showsExcused(g) && useHabitStore.getState().paused) setExcused(false);
  };
  const genderOptions: { key: Gender; label: string }[] = [
    { key: 'male', label: t('settings.genderMan') },
    { key: 'female', label: t('settings.genderWoman') },
  ];
  const genderSegment = seg(genderOptions, gender, pickGender);

  const icon = (Icon: (p: { size?: number; color: string }) => React.JSX.Element) => <Icon size={17} color={colors.gold} />;

  return (
    <ScreenBackground stars={false} wide={side}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('settings.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={[styles.scroll, side && styles.cols]}>
          <Column side={side}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/settings/plan')} style={styles.hero}>
            <TreeEmblem size={72} states={leaves} />
            <View style={styles.heroText}>
              <AppText style={styles.heroTitle}>{t('myPlan.title')}</AppText>
              <AppText style={styles.heroSub}>{t('settings.planSub')}</AppText>
              <View style={styles.chips}>
                {followed.map((p) => (
                  <View key={p} style={styles.chip}>
                    <LeafIcon size={11} color={lc('#8FD3AE')} />
                    <AppText style={styles.chipText}>{t(`prayers.${p}`)}</AppText>
                  </View>
                ))}
              </View>
            </View>
            <ForwardIcon color={colors.textSubtle} />
          </Pressable>

          <SectionLabel>{t('settings.groupPlace')}</SectionLabel>
          <SettingsCard>
            <SettingsRow
              minHeight={50}
              icon={icon(PinIcon)}
              label={t('settings.city')}
              value={place?.name || undefined}
              chevron
              onPress={() => router.push('/city')}
            />
            <SettingsRow
              minHeight={50}
              icon={icon(PlaneIcon)}
              label={t('travel.title')}
              value={travel.on ? t('settings.on') : t('settings.off')}
              chevron
              last
              onPress={() => router.push('/settings/travel')}
            />
          </SettingsCard>

          <SectionLabel>{t('settings.groupSound')}</SectionLabel>
          <SettingsCard>
            <SettingsRow minHeight={50} icon={icon(SpeakerIcon)} label={t('settings.sound')} chevron onPress={() => router.push('/settings/adhan-sound')} />
            <SettingsRow minHeight={50} icon={icon(BellIcon)} label={t('settings.alerts')} chevron last={Platform.OS === 'ios'} onPress={() => router.push('/settings/alerts')} />
            {/* An iPhone app cannot silence the phone. */}
            {Platform.OS === 'ios' ? null : (
              <SettingsRow
                minHeight={50}
                icon={icon(MoonIcon)}
                label={t('mute.title')}
                value={mute.on ? t('mute.row', { n: localizeDigits(mute.minutes, digits) }) : t('settings.off')}
                chevron
                last
                onPress={() => router.push('/settings/mute')}
              />
            )}
          </SettingsCard>

          <SectionLabel>{t('settings.groupCards')}</SectionLabel>
          <SettingsCard>
            <SettingsRow minHeight={50} icon={icon(BookIcon)} label={t(Platform.OS === 'ios' ? 'settings.cardsIos' : 'settings.cards')} chevron onPress={() => router.push('/settings/cards')} />
            <SettingsRow minHeight={50} icon={icon(PhoneIcon)} label={t(Platform.OS === 'ios' ? 'settings.lockScreenIos' : 'settings.lockScreen')} chevron onPress={() => router.push('/settings/lock-screen')} />
            <SettingsRow
              minHeight={50}
              icon={icon(CheckIcon)}
              label={t('settings.permissions')}
              right={
                permissionOff ? (
                  <View style={styles.mark}>
                    <AppText style={styles.markText}>{t('settings.permOff')}</AppText>
                  </View>
                ) : undefined
              }
              chevron
              last
              onPress={() => router.push('/settings/permissions')}
            />
          </SettingsCard>

          </Column>
          <Column side={side}>
          <SectionLabel>{t('settings.groupDhikr')}</SectionLabel>
          <SettingsCard>
            <SettingsRow minHeight={50} icon={icon(BeadsIcon)} label={t('azkar.settingsRow')} chevron onPress={() => router.push('/settings/azkar')} />
            {/* «حديث اليوم» over apps (D172, §٥٤): its time, or «متوقف». */}
            <SettingsRow
              minHeight={50}
              icon={icon(HadithIcon)}
              label={t('dailyHadith.title')}
              value={daily.on ? formatHM(daily.time, language, digits) : t('dailyHadith.off')}
              chevron
              onPress={() => setDailyOpen(true)}
            />
            <SettingsRow minHeight={50} icon={icon(LanternIcon)} label={t('fasting.row')} chevron last onPress={() => router.push('/fasting' as never)} />
          </SettingsCard>

          <SectionLabel>{t('settings.groupApp')}</SectionLabel>
          <SettingsCard>
            <SettingsRow minHeight={50} icon={icon(GlobeIcon)} label={t('settings.language')} right={segment} />
            <SettingsRow minHeight={50} icon={icon(gender === 'female' ? WomanIcon : ManIcon)} label={t('settings.gender')} right={genderSegment} />
            <SettingsRow
              minHeight={50}
              icon={icon(BoxIcon)}
              label={t('backup.title')}
              value={backupAt ? undefined : t('settings.backupNever')}
              chevron
              onPress={() => router.push('/settings/backup')}
            />
            <SettingsRow
              minHeight={50}
              icon={icon(SlidersIcon)}
              label={t('settings.more')}
              value={t('settings.moreHint')}
              chevron
              last
              onPress={() => router.push('/settings/more')}
            />
          </SettingsCard>

          <View style={styles.foot}>
            <TreeEmblem size={20} states={leaves} magic={false} />
            <AppText style={styles.footer}>{t('settings.footer')}</AppText>
          </View>
          </Column>
        </ScrollView>
      </SafeAreaView>
      <DailyHadithSheet visible={dailyOpen} onClose={() => setDailyOpen(false)} onChange={setDaily} />
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 10 },
    hero: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.35)',
      backgroundColor: colors.glass,
    },
    heroText: { flex: 1 },
    heroTitle: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 26, color: colors.gold },
    heroSub: { fontSize: 12, lineHeight: 18, color: colors.textMuted },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 8,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: 'rgba(143,211,174,0.35)',
      backgroundColor: 'rgba(143,211,174,0.1)',
    },
    chipText: { fontSize: 11, lineHeight: 18, color: colors.text },
    scroll: { flexGrow: 1, gap: 6, paddingBottom: 16 },
    cols: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
    col: { flex: 1, gap: 6 },
    segment: {
      flexDirection: 'row',
      padding: 3,
      borderRadius: 18,
      backgroundColor: 'rgba(255,255,255,0.06)',
    },
    segBtn: {
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    segOn: { backgroundColor: 'rgba(46,74,63,0.95)' },
    segText: { ...type.small, color: colors.textSubtle },
    segTextOn: { color: colors.text },
    mark: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12, borderWidth: 1, borderColor: lc('#F4B6A8') },
    markText: { fontSize: 12.5, lineHeight: 19, color: lc('#F4B6A8') },
    foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 'auto', paddingTop: 8 },
    footer: { ...type.caption, color: colors.textFaint, textAlign: 'center' },
  }),
);
