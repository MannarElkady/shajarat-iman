import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrayerOverlay } from '../../../modules/prayer-overlay';
import { LEAD_CHOICES, type CardPrefs, type LeadMin } from '@/features/prayer/cardPrefs';
import { getCardPrefs, setCardPrefs } from '@/features/prayer/cardPrefsRepo';
import { usePermissions } from '@/features/permissions/usePermissions';
import { PRAYERS } from '@/features/prayer/types';
import { localizeDigits } from '@/lib/digits';
import { getLiveNext, setLiveNext } from '@/notifications/liveNext';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { Chips } from '@/ui/components/AlertSettings';
import { AppText } from '@/ui/components/AppText';
import { DetailRow } from '@/ui/components/DetailRow';
import { CheckIcon, PhoneIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader, SectionLabel, SettingsCard } from '@/ui/components/SettingsList';
import { Toggle } from '@/ui/components/Toggle';
import { colors, fonts, makeStyles } from '@/ui/theme';

const ios = Platform.OS === 'ios';
/** Android 16 shows Live Updates on the lock screen; older phones would only get an ongoing notification. */
const liveSupported = ios || (Platform.OS === 'android' && Number(Platform.Version) >= 36);

/** Settings → «شاشة القفل و Now Bar»: the next prayer's live notification, and the lock screen widgets. */
export default function LockScreenSettings() {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const [on, setOn] = useState(getLiveNext);
  const [live, setLive] = useState(() => getCardPrefs().live);
  const { ok, request } = usePermissions();
  const allowed = ok('live');

  const replan = () => usePrayerStore.getState().refreshSoon(); // the native side shows or removes it
  const save = (next: CardPrefs['live']) => {
    setCardPrefs({ ...getCardPrefs(), live: next });
    setLive(getCardPrefs().live);
    replan();
  };
  const toggle = (v: boolean) => {
    setLiveNext(v);
    setOn(v);
    replan();
  };
  const steps = [t(ios ? 'lockSet.step1Ios' : 'lockSet.step1'), t(ios ? 'lockSet.step2Ios' : 'lockSet.step2'), t('lockSet.step3')];

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t(ios ? 'settings.lockScreenIos' : 'settings.lockScreen')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          {liveSupported ? (
            <>
              <SectionLabel>{t('lockSet.next')}</SectionLabel>
              <SettingsCard>
                <DetailRow
                  icon={<PhoneIcon size={20} color={colors.gold} />}
                  title={t(ios ? 'live.nameIos' : 'live.name')}
                  sub={t(ios ? 'live.hintIos' : 'live.hint')}
                  end={<Toggle value={on} onChange={toggle} label={t(ios ? 'live.nameIos' : 'live.name')} />}
                  last={!on}
                />
                {on ? (
                  <>
                    <View style={styles.pad}>
                      <AppText style={styles.sub}>{t('lockSet.lead')}</AppText>
                      <Chips
                        values={LEAD_CHOICES}
                        value={live.leadMin}
                        label={(v) => (v === 60 ? t('lockSet.leadHour') : t('lockSet.leadMin', { n: localizeDigits(v, digits) }))}
                        onPick={(v: LeadMin) => save({ ...live, leadMin: v })}
                      />
                    </View>
                    <View style={styles.pad}>
                      <AppText style={styles.sub}>{t('lockSet.prayers')}</AppText>
                      <View style={styles.chips}>
                        {PRAYERS.map((p) => {
                          const chosen = live.prayers.includes(p);
                          return (
                            <Pressable
                              key={p}
                              accessibilityRole="checkbox"
                              accessibilityState={{ checked: chosen }}
                              onPress={() => {
                                const next = chosen ? live.prayers.filter((x) => x !== p) : [...live.prayers, p];
                                if (next.length) save({ ...live, prayers: next }); // the switch above turns it off
                              }}
                              style={[styles.chip, chosen && styles.chipOn]}
                            >
                              <AppText style={[styles.chipText, chosen && styles.chipTextOn]}>{t(`prayers.${p}`)}</AppText>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                    {ios ? null : (
                      <DetailRow
                        icon={<CheckIcon size={18} color={colors.gold} />}
                        title={t('lockSet.allows')}
                        sub={t(allowed ? 'live.allowed' : 'live.notAllowed')}
                        end={allowed ? <AppText style={styles.yes}>{t('perm.allowed')}</AppText> : undefined}
                        onPress={allowed ? undefined : () => void request('live')}
                        last
                      />
                    )}
                  </>
                ) : null}
              </SettingsCard>
              {on ? <AppText style={styles.note}>{t(ios ? 'lockSet.iosNote' : 'live.samsung')}</AppText> : null}
            </>
          ) : null}

          <SectionLabel>{t('lockSet.widgets')}</SectionLabel>
          <SettingsCard>
            <View style={styles.pad}>
              {steps.map((s, i) => (
                <AppText key={s} style={styles.step}>{`${localizeDigits(i + 1, digits)}. ${s}`}</AppText>
              ))}
            </View>
            {!ios && PrayerOverlay.available ? (
              <DetailRow
                icon={<PhoneIcon size={20} color={colors.gold} />}
                title={t('lockSet.lockstar')}
                sub={t('lockSet.lockstarSub')}
                onPress={() => void Linking.openURL('https://galaxystore.samsung.com/detail/com.samsung.android.goodlock').catch(() => undefined)}
                last
              />
            ) : null}
          </SettingsCard>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 10, paddingBottom: 24 },
    pad: { paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
    sub: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    note: { fontSize: 12.5, lineHeight: 20, color: colors.textSubtle, marginHorizontal: 4 },
    step: { fontSize: 14, lineHeight: 23, color: colors.text },
    yes: { fontSize: 13, lineHeight: 20, color: colors.leaf },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(169,181,174,0.3)', justifyContent: 'center' },
    chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
    chipText: { fontSize: 14, lineHeight: 21, color: colors.text },
    chipTextOn: { fontFamily: fonts.bold, color: colors.onGold },
  }),
);
