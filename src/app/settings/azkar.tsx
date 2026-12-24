import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DEFAULT_AZKAR, EVERY_CHOICES, HOLD_CHOICES, OFFSET_CHOICES, type AzkarSettings, type AzkarSound, type EveryMin, type HoldSec, type TasbeehSettings } from '@/features/azkar/azkar';
import { getAzkar, getTasbeeh, setAzkar, setTasbeeh } from '@/features/azkar/azkarRepo';
import { TASBEEH, TASBEEH_IDS } from '@/features/azkar/text';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { Chips } from '@/ui/components/AlertSettings';
import { CheckIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader, SectionLabel, SettingsCard, SettingsRow } from '@/ui/components/SettingsList';
import { Toggle } from '@/ui/components/Toggle';
import { WheelMinutes, WheelTime } from '@/ui/components/WheelTime';
import { formatHM } from '@/notifications/cards';
import { colors, makeStyles } from '@/ui/theme';

const SOUNDS: AzkarSound[] = ['silent', 'chime', 'vibrate'];
type Open = 'morning' | 'evening' | 'from' | 'to' | 'phrases' | null;

/** Settings → «الأذكار والتسبيح» (M12): the two azkar cards and the tasbeeh whisper. Standalone: nothing here is recorded. */
export default function AzkarSettingsScreen() {
  const { t } = useTranslation();
  const { language, digits } = useAppStore();
  const [a, setA] = useState<AzkarSettings>(getAzkar);
  const [s, setS] = useState<TasbeehSettings>(getTasbeeh);
  const [open, setOpen] = useState<Open>(null);
  const toggle = (o: Open) => setOpen(open === o ? null : o);
  const saveA = (next: AzkarSettings) => {
    setA(next);
    setAzkar(next);
    usePrayerStore.getState().refreshSoon();
  };
  const saveS = (next: TasbeehSettings) => {
    setS(next);
    setTasbeeh(next);
    usePrayerStore.getState().refreshSoon();
  };
  const num = (n: number) => localizeDigits(n, digits);
  const when = (time: 'morning' | 'evening') => t(time === 'morning' ? 'azkar.afterFajr' : 'azkar.afterAsr', { n: num(a[time].offsetMin) });

  const block = (time: 'morning' | 'evening') => (
    <>
      <SettingsRow
        label={t(`azkar.${time}`)}
        value={t(Platform.OS === 'ios' ? 'azkar.cardHintIos' : 'azkar.cardHint')}
        right={<Toggle value={a[time].on} label={t(`azkar.${time}`)} onChange={(v) => saveA({ ...a, [time]: { ...a[time], on: v } })} />}
      />
      {a[time].on ? (
        <>
          <SettingsRow label={t('azkar.time')} value={when(time)} chevron onPress={() => toggle(time)} />
          {open === time ? (
            <View style={styles.pad}>
              <WheelMinutes
                value={a[time].offsetMin}
                choices={OFFSET_CHOICES}
                onChange={(m) => saveA({ ...a, [time]: { ...a[time], offsetMin: m } })}
                label={t('azkar.time')}
              />
            </View>
          ) : null}
        </>
      ) : null}
    </>
  );

  const chosen = s.phrases.length ? s.phrases : TASBEEH_IDS;
  const phraseValue = s.phrases.length ? num(s.phrases.length) : t('azkar.all');
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('azkar.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <SectionLabel>{`${t('azkar.morning')} · ${t('azkar.evening')}`}</SectionLabel>
          <SettingsCard>
            {block('morning')}
            {block('evening')}
            <View style={styles.pad}>
              <AppText style={styles.small}>{t('azkar.sound')}</AppText>
              <Chips values={SOUNDS} value={a.sound ?? DEFAULT_AZKAR.sound} label={(v) => t(`azkar.sound_${v}`)} onPick={(v) => saveA({ ...a, sound: v })} />
            </View>
          </SettingsCard>

          <SectionLabel>{t('azkar.tasbeeh')}</SectionLabel>
          <SettingsCard>
            <SettingsRow
              label={t('azkar.tasbeeh')}
              value={t('azkar.tasbeehHint')}
              right={<Toggle value={s.on} label={t('azkar.tasbeeh')} onChange={(v) => saveS({ ...s, on: v })} />}
              last={!s.on}
            />
            {s.on ? (
              <>
                <View style={styles.pad}>
                  <AppText style={styles.small}>{t('azkar.every')}</AppText>
                  <Chips
                    values={EVERY_CHOICES}
                    value={s.everyMin}
                    label={(v) => t(`azkar.every_${v}`)}
                    onPick={(v: EveryMin) => saveS({ ...s, everyMin: v })}
                  />
                </View>
                {/* D136: how long the whisper stays on screen. */}
                <View style={styles.pad}>
                  <AppText style={styles.small}>{t('azkar.hold')}</AppText>
                  <Chips values={HOLD_CHOICES} value={s.holdSec} label={(v) => t(`azkar.hold_${v}`)} onPick={(v: HoldSec) => saveS({ ...s, holdSec: v })} />
                </View>
                <SettingsRow label={t('azkar.from')} value={formatHM(s.from, language, digits)} chevron onPress={() => toggle('from')} />
                {open === 'from' ? <WheelTime value={s.from} onChange={(v) => saveS({ ...s, from: v })} /> : null}
                <SettingsRow label={t('azkar.to')} value={formatHM(s.to, language, digits)} chevron onPress={() => toggle('to')} />
                {open === 'to' ? <WheelTime value={s.to} onChange={(v) => saveS({ ...s, to: v })} /> : null}
                <SettingsRow label={t('azkar.phrases')} value={phraseValue} chevron last={open !== 'phrases'} onPress={() => toggle('phrases')} />
                {open === 'phrases' ? (
                  <View style={styles.pad}>
                    {TASBEEH.map((p) => {
                      const on = chosen.includes(p.id);
                      return (
                        <Pressable
                          key={p.id}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: chosen.includes(p.id) }}
                          onPress={() => {
                            const next = on ? chosen.filter((x) => x !== p.id) : [...chosen, p.id];
                            if (!next.length) return; // at least one phrase stays
                            saveS({ ...s, phrases: next.length === TASBEEH_IDS.length ? [] : next });
                          }}
                          style={styles.phrase}
                        >
                          <AppText style={styles.phraseText}>{language === 'en' ? p.en : p.ar}</AppText>
                          {chosen.includes(p.id) ? <CheckIcon color={colors.gold} size={16} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </>
            ) : null}
          </SettingsCard>
          <AppText style={styles.footer}>{t('azkar.pauseNote')}</AppText>
          <AppText style={styles.footer}>{t('azkar.reviewNote')}</AppText>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 10, paddingBottom: 24 },
    pad: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
    small: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    phrase: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
    phraseText: { fontSize: 16, lineHeight: 26, color: colors.text },
    footer: { fontSize: 12, lineHeight: 19, color: colors.textFaint, textAlign: 'center' },
  }),
);
