import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { PrayerAlarm } from '../../../modules/prayer-alarm';
import { customSlot, gainFor, soundFor, type AdhanSound } from '@/features/habit/sound';
import { soundPreview } from '@/features/habit/soundPreview';
import { VOICES, voiceName, voiceOf, voiceSound } from '@/features/habit/voices';
import { PRAYERS, type Prayer } from '@/features/prayer/types';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useSoundStore } from '@/state/soundStore';
import { AppText } from '@/ui/components/AppText';
import { CheckText } from '@/ui/components/CheckText';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { Toggle } from '@/ui/components/Toggle';
import { VolumeSlider } from '@/ui/components/VolumeSlider';
import { colors, fonts, makeStyles } from '@/ui/theme';

const CHOICES: AdhanSound[] = ['full', 'short', 'tone', 'silent'];

/** ▶ points the reading way: left in Arabic (D-AdhanSound). */
function PlayIcon({ color, rtl }: { color: string; rtl: boolean }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24">
      <Path d={rtl ? 'M17 5v14L6 12z' : 'M7 5v14l11-7z'} fill={color} />
    </Svg>
  );
}

/** ■ while that row's preview plays; tapping it stops the sound. */
function StopIcon({ color }: { color: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24">
      <Path d="M6 6h12v12H6z" fill={color} />
    </Svg>
  );
}

/**
 * Settings → «صوت الأذان» (D-AdhanSound, F12): a choice per prayer with ▶ preview, the user's own
 * files (Fajr / the other prayers; copied into app storage, never uploaded), and the silent opt-in.
 */
export default function AdhanSoundScreen() {
  const { t } = useTranslation();
  const s = useSoundStore();
  const language = useAppStore((a) => a.language);
  const digits = useAppStore((a) => a.digits);
  const rtl = language === 'ar';
  const [open, setOpen] = useState<Prayer | null>(null);
  // iPhone, iOS 26.1+: «even on silent» rings the whole adhan as a system alarm, which needs its own permission.
  const [refused, setRefused] = useState(false);
  const chooseOnSilent = async (on: boolean) => {
    const ok = !on || !PrayerAlarm.supported() || (await PrayerAlarm.requestPermission());
    setRefused(!ok);
    if (ok) s.setOnSilent(on);
  };
  // ▶ / ■ (D-AdhanSound): the row whose preview is playing, driven by the native start/stop event.
  const [playing, setPlaying] = useState<Prayer | null>(null);
  const requested = useRef<Prayer | null>(null);

  useEffect(() => {
    const off = soundPreview.onChange((on) => setPlaying(on ? requested.current : null));
    // Leaving the screen stops the preview (never a real adhan).
    return () => {
      off();
      soundPreview.stop();
    };
  }, []);

  const label = (p: Prayer) => {
    const actual = soundFor(p, s);
    if (actual.customPath) return p === 'fajr' ? t('sound.fajrOwn') : t('sound.otherOwn');
    const voice = voiceOf(actual.sound);
    return voice ? voiceName(voice, language) : t(`sound.${actual.sound}`);
  };

  /** Choosing another sound while this prayer's preview plays stops it and plays the new one (owner, D142). */
  const choose = (p: Prayer, c: AdhanSound) => {
    const wasPlaying = playing === p;
    s.setSound(p, c);
    setOpen(null);
    if (!wasPlaying) return;
    soundPreview.stop();
    const actual = soundFor(p, useSoundStore.getState());
    if (actual.sound === 'silent') return;
    requested.current = p;
    soundPreview.play(actual.sound, actual.customPath, gainFor(p, useSoundStore.getState()));
  };

  const preview = (p: Prayer) => {
    if (playing === p) {
      soundPreview.stop();
      return;
    }
    const actual = soundFor(p, s);
    if (actual.sound === 'silent') return;
    requested.current = p;
    soundPreview.play(actual.sound, actual.customPath, gainFor(p, s));
  };

  /** Dragging a level: the preview that is playing follows it live; letting go saves it and plays once (D144). */
  const setLevel = (p: Prayer, v: number) => {
    if (playing === p) soundPreview.setVolume(v / 100);
  };
  const commitLevel = (p: Prayer, v: number) => {
    s.setVolume(p, v);
    if (playing === p) return;
    const actual = soundFor(p, useSoundStore.getState());
    if (actual.sound === 'silent') return;
    requested.current = p;
    soundPreview.play(actual.sound, actual.customPath, v / 100);
  };

  const pick = async (slot: 'fajr' | 'other') => {
    const res = await DocumentPicker.getDocumentAsync({
      type: 'audio/*',
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const src = new File(res.assets[0].uri);
    const ext = (res.assets[0].name.split('.').pop() ?? 'mp3').toLowerCase();
    const dir = new Directory(Paths.document, 'adhan');
    dir.create({ idempotent: true });
    const dest = new File(dir, `custom-${slot}.${ext}`);
    if (dest.exists) dest.delete();
    // The file stays on this phone only (F12 §1): copied into app storage, never shared.
    await src.copy(dest);
    s.setCustom(slot, dest.uri);
    // Picking a file means "play it": make the matching prayers use the full adhan.
    PRAYERS.filter((p) => customSlot(p) === slot && s.per[p] !== 'full').forEach((p) => s.setSound(p, 'full'));
  };

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('sound.title')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.card}>
            {PRAYERS.map((p, i) => {
              const own = !!soundFor(p, s).customPath;
              return (
                <View key={p} style={[i < PRAYERS.length - 1 && styles.divider]}>
                  <View style={styles.row}>
                    <AppText style={styles.prayer}>{t(`prayers.${p}`)}</AppText>
                    <Pressable accessibilityRole="button" onPress={() => setOpen(open === p ? null : p)} style={[styles.choice, own && styles.choiceOwn]}>
                      <AppText style={styles.choiceText}>{label(p)}</AppText>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={playing === p ? t('sound.stop') : t('sound.play')}
                      onPress={() => preview(p)}
                      style={[styles.play, playing === p && styles.playOn]}
                    >
                      {playing === p ? <StopIcon color={colors.gold} /> : <PlayIcon color={colors.gold} rtl={rtl} />}
                    </Pressable>
                  </View>
                  {s.per[p] !== 'silent' ? (
                    <VolumeSlider
                      value={s.volume[p]}
                      label={t('sound.volumeLabel', { prayer: t(`prayers.${p}`) })}
                      percentText={`${localizeDigits(s.volume[p], digits)}${language === 'ar' ? '٪' : '%'}`}
                      onChange={(v) => setLevel(p, v)}
                      onCommit={(v) => commitLevel(p, v)}
                    />
                  ) : null}
                  {open === p ? (
                    <View style={styles.options}>
                      {CHOICES.map((c) => {
                        const on = s.per[p] === c;
                        return (
                          <Pressable
                            key={c}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: on }}
                            onPress={() => choose(p, c)}
                            style={[styles.option, on && styles.optionOn]}
                          >
                            <AppText style={[styles.optionText, on && styles.optionTextOn]}>{t(`sound.${c}`)}</AppText>
                          </Pressable>
                        );
                      })}
                      {VOICES.map((v) => {
                        const c = voiceSound(v.id);
                        const on = s.per[p] === c;
                        return (
                          <Pressable
                            key={v.id}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: on }}
                            onPress={() => choose(p, c)}
                            style={[styles.option, on && styles.optionOn]}
                          >
                            <AppText style={[styles.optionText, on && styles.optionTextOn]}>{voiceName(v, language)}</AppText>
                            <AppText style={styles.voiceSub}>{v.reciter}</AppText>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
          <AppText style={styles.hint}>{t('sound.hint')}</AppText>
          <AppText style={styles.hint}>{t('sound.volumeNote')}</AppText>

          <View style={[styles.card, styles.pad]}>
            <AppText style={styles.h2}>{t('sound.pickTitle')}</AppText>
            <View style={styles.pickRow}>
              {(['fajr', 'other'] as const).map((slot) => {
                const has = !!s.custom[slot];
                const text = slot === 'fajr' ? t('sound.pickFajr') : t('sound.pickOther');
                return (
                  <Pressable key={slot} accessibilityRole="button" onPress={() => void pick(slot)} style={[styles.pick, has ? styles.pickOn : styles.pickOff]}>
                    {has ? (
                      <CheckText style={styles.pickTextOn} color={colors.gold} size={14}>
                        {`${text} ✓`}
                      </CheckText>
                    ) : (
                      <AppText style={styles.pickText}>{text}</AppText>
                    )}
                  </Pressable>
                );
              })}
            </View>
            <AppText style={styles.note}>{t('sound.fileNote')}</AppText>
          </View>

          <View style={[styles.card, styles.switchCard]}>
            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <AppText style={styles.switchTitle}>{t('sound.onSilent')}</AppText>
                <AppText style={styles.switchHint}>{t(refused ? 'sound.fullAdhanRefused' : 'sound.onSilentHint')}</AppText>
              </View>
              <Toggle value={s.onSilent} onChange={(on) => void chooseOnSilent(on)} label={t('sound.onSilent')} />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 14, paddingBottom: 24 },
    card: {
      borderRadius: 22,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.18)',
      overflow: 'hidden',
    },
    pad: { paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
    divider: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
    row: {
      minHeight: 62,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    prayer: {
      width: 64,
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 24,
    },
    choice: {
      flex: 1,
      height: 44,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.3)',
      paddingHorizontal: 12,
      justifyContent: 'center',
    },
    choiceOwn: {
      borderColor: 'rgba(240,207,133,0.45)',
      backgroundColor: 'rgba(240,207,133,0.06)',
    },
    choiceText: { fontSize: 14, lineHeight: 22, color: colors.textStrong },
    play: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: 'rgba(240,207,133,0.16)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    playOn: {
      backgroundColor: 'rgba(240,207,133,0.32)',
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.6)',
    },
    options: { paddingHorizontal: 14, paddingBottom: 10, gap: 4 },
    option: {
      minHeight: 44,
      borderRadius: 12,
      paddingHorizontal: 12,
      justifyContent: 'center',
    },
    optionOn: { backgroundColor: 'rgba(46,74,63,0.95)' },
    optionText: { fontSize: 15, lineHeight: 22, color: colors.textMuted },
    voiceSub: { fontSize: 12, lineHeight: 18, color: colors.textSubtle },
    optionTextOn: { color: colors.textStrong, fontFamily: fonts.medium },
    hint: {
      marginTop: -4,
      marginHorizontal: 4,
      fontSize: 13,
      lineHeight: 22,
      color: colors.textSubtle,
    },
    h2: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24 },
    pickRow: { flexDirection: 'row', gap: 10 },
    pick: {
      flex: 1,
      height: 50,
      borderRadius: 16,
      borderWidth: 1,
      borderStyle: 'dashed',
      alignItems: 'center',
      justifyContent: 'center',
    },
    pickOn: { borderColor: 'rgba(240,207,133,0.55)' },
    pickOff: { borderColor: 'rgba(169,181,174,0.45)' },
    pickText: { fontSize: 15, lineHeight: 22, color: '#DCE3DE' },
    pickTextOn: { fontSize: 15, lineHeight: 22 },
    note: { fontSize: 13, lineHeight: 22, color: colors.textSubtle },
    switchCard: { paddingVertical: 6, paddingHorizontal: 16 },
    switchRow: {
      minHeight: 60,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    switchText: { flex: 1 },
    switchTitle: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24 },
    switchHint: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
  }),
);
