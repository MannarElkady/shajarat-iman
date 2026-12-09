import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrayerOverlay } from '../../../modules/prayer-overlay';
import { getMute, MUTE_MINUTES, setMute, type MuteMinutes, type MuteMode, type MuteSettings } from '@/features/mute/plan';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton } from '@/ui/components/Buttons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader, SectionLabel, SettingsCard, SettingsRow } from '@/ui/components/SettingsList';
import { Sheet } from '@/ui/components/Sheet';
import { Toggle } from '@/ui/components/Toggle';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** A row of choices (the segmented control of the other settings screens). */
function Segment<T extends string | number>({ value, options, onChange }: { value: T; options: { key: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={styles.segment}>
      {options.map((o) => (
        <Pressable key={String(o.key)} accessibilityRole="radio" accessibilityState={{ checked: o.key === value }} onPress={() => onChange(o.key)} style={[styles.segBtn, o.key === value && styles.segOn]}>
          <AppText style={[styles.segText, o.key === value && styles.segTextOn]}>{o.label}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * «صمت الصلاة» (design §٤٢): the phone goes quiet after the adhan and comes back before the next prayer. The adhan itself is
 * never muted. Android's Do Not Disturb access is asked for once, with a sentence of explanation.
 */
export default function MuteScreen() {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const [m, setM] = useState<MuteSettings>(getMute);
  const [ask, setAsk] = useState(false);
  const waiting = useRef(false);
  const num = (n: number) => localizeDigits(n, digits);

  const save = useCallback((next: MuteSettings) => {
    setM(next);
    setMute(next);
    usePrayerStore.getState().refreshSoon();
  }, []);

  // Coming back from Android's access screen with the permission given: the switch turns on.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && waiting.current && PrayerOverlay.muteCanChange()) {
        waiting.current = false;
        setAsk(false);
        save({ ...getMute(), on: true });
      }
    });
    return () => sub.remove();
  }, [save]);

  const toggle = (on: boolean) => {
    if (on && !PrayerOverlay.muteCanChange()) {
      setAsk(true);
      return;
    }
    if (!on) PrayerOverlay.endMute();
    save({ ...m, on });
  };
  const prayer = (p: Prayer) => save({ ...m, prayers: m.prayers.includes(p) ? m.prayers.filter((x) => x !== p) : PRAYERS.filter((x) => x === p || m.prayers.includes(x)) });

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('mute.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <SettingsCard>
            <SettingsRow label={t('mute.switch')} last right={<Toggle label={t('mute.switch')} value={m.on} onChange={toggle} />} />
          </SettingsCard>
          <View style={m.on ? undefined : styles.off} pointerEvents={m.on ? 'auto' : 'none'}>
            <SectionLabel>{t('mute.duration')}</SectionLabel>
            <Segment<MuteMinutes> value={m.minutes} options={MUTE_MINUTES.map((n) => ({ key: n, label: t('mute.minutes', { n: num(n) }) }))} onChange={(minutes) => save({ ...m, minutes })} />
            <SectionLabel>{t('mute.mode')}</SectionLabel>
            <Segment<MuteMode> value={m.mode} options={[{ key: 'vibrate', label: t('mute.vibrate') }, { key: 'silent', label: t('mute.silent') }]} onChange={(mode) => save({ ...m, mode })} />
            <SectionLabel>{t('mute.prayers')}</SectionLabel>
            <View style={styles.chips}>
              {PRAYERS.map((p) => {
                const on = m.prayers.includes(p);
                return (
                  <Pressable key={p} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => prayer(p)} style={[styles.chip, on && styles.chipOn]}>
                    <AppText style={[styles.chipText, on && styles.chipTextOn]}>{t(`prayers.${p}`)}</AppText>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.timeline}>
              <View style={styles.bar}>
                <View style={[styles.part, { flex: 15, backgroundColor: colors.gold }]}>
                  <AppText style={[styles.partText, { color: colors.onGold }]} numberOfLines={1}>{t('mute.tlAdhan')}</AppText>
                </View>
                <View style={[styles.part, { flex: 40, backgroundColor: '#2B3D5C' }]}>
                  <AppText style={[styles.partText, { color: '#E3E8F7' }]} numberOfLines={1}>{t('mute.tlMute', { n: num(m.minutes) })}</AppText>
                </View>
                <View style={[styles.part, { flex: 45, backgroundColor: '#1C3A2D' }]}>
                  <AppText style={[styles.partText, { color: colors.leafLight }]} numberOfLines={1}>{t('mute.tlBack')}</AppText>
                </View>
              </View>
            </View>
          </View>
          <AppText style={styles.note}>{t('mute.note')}</AppText>
        </ScrollView>

        <Sheet visible={ask} onClose={() => setAsk(false)}>
          <View style={styles.sheet}>
            <AppText style={styles.sheetTitle}>{t('mute.permTitle')}</AppText>
            <AppText style={styles.sheetText}>{t('mute.permText')}</AppText>
            <GoldButton
              label={t('mute.permOpen')}
              onPress={() => {
                waiting.current = true;
                PrayerOverlay.openPolicySettings();
              }}
            />
            <Pressable accessibilityRole="button" onPress={() => setAsk(false)} style={styles.later}>
              <AppText style={styles.laterText}>{t('mute.permLater')}</AppText>
            </Pressable>
          </View>
        </Sheet>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 12, paddingBottom: 30 },
    off: { opacity: 0.45 },
    segment: { flexDirection: 'row', padding: 3, borderRadius: 18, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    segBtn: { flex: 1, minHeight: 38, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    segOn: { backgroundColor: 'rgba(240,207,133,0.16)' },
    segText: { fontSize: 14, color: colors.textMuted },
    segTextOn: { fontFamily: fonts.semibold, color: colors.gold },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
    chip: { minHeight: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.borderMuted, alignItems: 'center', justifyContent: 'center' },
    chipOn: { borderColor: 'rgba(240,207,133,0.55)', backgroundColor: 'rgba(240,207,133,0.08)' },
    chipText: { fontSize: 13.5, color: colors.textMuted },
    chipTextOn: { color: colors.gold },
    timeline: { marginTop: 14, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    bar: { flexDirection: 'row', height: 30, borderRadius: 15, overflow: 'hidden' },
    part: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
    partText: { fontFamily: fonts.semibold, fontSize: 11.5 },
    note: { fontSize: 12.5, lineHeight: 20, color: colors.textSubtle, marginHorizontal: 4 },
    sheet: { gap: 14, padding: 4 },
    sheetTitle: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 30, color: colors.textStrong },
    sheetText: { fontSize: 14.5, lineHeight: 24, color: colors.textMuted },
    later: { minHeight: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.borderMuted, alignItems: 'center', justifyContent: 'center' },
    laterText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.textMuted },
  }),
);
