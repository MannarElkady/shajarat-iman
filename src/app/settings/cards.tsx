import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrayerOverlay, type OverlayEntry } from '../../../modules/prayer-overlay';
import { getSetting, setSetting } from '@/db/settingsRepo';
import type { AzkarSettings, TasbeehSettings } from '@/features/azkar/azkar';
import { getAzkar, getTasbeeh, setAzkar, setTasbeeh } from '@/features/azkar/azkarRepo';
import { loadReminders, saveReminders } from '@/features/calendar/remindRepo';
import { soundPreview } from '@/features/habit/soundPreview';
import { getDailyHadith, setDailyHadith } from '@/features/hadith/dailySettings';
import { alertsFor, UNDO_CHOICES, type AlertSettings, type PrayerAlerts, type UndoSec } from '@/features/prayer/alerts';
import { getAlerts, setAlerts } from '@/features/prayer/alertsRepo';
import { CARD_IDS, DEFAULT_SOUND_OF, shownAs, type CardId, type CardPrefs, type CardSound, type CardTone, type OwnSoundId, type ShownAs } from '@/features/prayer/cardPrefs';
import { getCardPrefs, setCardPrefs } from '@/features/prayer/cardPrefsRepo';
import { answeredKeys, trackingSince } from '@/features/prayer/log';
import { showsExcused } from '@/features/profile/gender';
import { localizeDigits } from '@/lib/digits';
import { sampleCard } from '@/notifications/sampleCard';
import { useAppStore } from '@/state/appStore';
import { cardContext, usePrayerStore } from '@/state/prayerStore';
import { Chips } from '@/ui/components/AlertSettings';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, SecondaryButton } from '@/ui/components/Buttons';
import { DailyHadithSheet } from '@/ui/components/DailyHadithSheet';
import { DetailRow } from '@/ui/components/DetailRow';
import { BeadsIcon, BellIcon, BookIcon, ClockIcon, ExcusedIcon, HadithIcon, LeafIcon, MoonIcon, SpeakerIcon, SunIcon } from '@/ui/components/Icons';
import { GentleCard } from '@/ui/components/prayerCard/GentleCard';
import { PrayerCard } from '@/ui/components/prayerCard/PrayerCard';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader, SectionLabel, SettingsCard } from '@/ui/components/SettingsList';
import { Sheet } from '@/ui/components/Sheet';
import { Toggle } from '@/ui/components/Toggle';
import { VolumeSlider } from '@/ui/components/VolumeSlider';
import { colors, fonts, makeStyles } from '@/ui/theme';

const ios = Platform.OS === 'ios';
const ICONS: Record<CardId, typeof BellIcon> = { adhan: SpeakerIcon, reask: BellIcon, follow: LeafIcon, plan: ClockIcon, nafl: MoonIcon, azkar: SunIcon, tasbeeh: BeadsIcon, hadith: HadithIcon, excused: ExcusedIcon };
/** Cards with a switch of their own. */
const CAN_BE_OFF: CardId[] = ['reask', 'follow', 'nafl', 'azkar', 'tasbeeh', 'hadith'];
/** Where each one's time and repeat are set. */
const TIMES: Partial<Record<CardId, '/settings/alerts' | '/settings/azkar' | 'hadith'>> = { reask: '/settings/alerts', follow: '/settings/alerts', azkar: '/settings/azkar', tasbeeh: '/settings/azkar', hadith: 'hadith' };

/** Everything this page shows, each value read from where it is saved. */
const read = () => ({
  prefs: getCardPrefs(),
  alerts: getAlerts(),
  azkar: getAzkar(),
  tasbeeh: getTasbeeh(),
  nafl: getSetting<string>('naflSound', 'silent') as CardSound,
  daily: getDailyHadith(),
  friday: loadReminders().fridayHour,
});

/** Settings → «البطاقات فوق التطبيقات»: how each card shows and sounds. */
export default function CardSettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { digits, language, gender } = useAppStore();
  const [s, setS] = useState(read);
  const [open, setOpen] = useState<CardId | null>(null);
  const [hadithOpen, setHadithOpen] = useState(false);
  const [sample, setSample] = useState<OverlayEntry | null>(null);
  const [level, setLevel] = useState<number | null>(null);
  useEffect(() => () => soundPreview.stop(), []);
  // The other pages change some of these: read again on coming back.
  useFocusEffect(useCallback(() => setS(read()), []));

  const num = (n: number) => localizeDigits(n, digits);
  const saved = () => {
    setS(read());
    usePrayerStore.getState().refreshSoon(); // re-plan the cards
  };
  const prefs = (patch: Partial<CardPrefs>) => {
    setCardPrefs({ ...getCardPrefs(), ...patch });
    saved();
  };
  const alerts = (patch: Partial<PrayerAlerts>) => {
    const a: AlertSettings = getAlerts();
    setAlerts({ ...a, all: { ...a.all, ...patch } });
    saved();
  };
  const azkar = (patch: Partial<AzkarSettings>) => {
    setAzkar({ ...getAzkar(), ...patch });
    saved();
  };
  const tasbeeh = (patch: Partial<TasbeehSettings>) => {
    setTasbeeh({ ...getTasbeeh(), ...patch });
    saved();
  };

  const isOn = (id: CardId): boolean => {
    if (id === 'reask') return s.alerts.all.reaskOn;
    if (id === 'follow') return s.alerts.all.followOn;
    if (id === 'nafl') return !s.prefs.naflOff;
    if (id === 'azkar') return s.azkar.morning.on || s.azkar.evening.on;
    if (id === 'tasbeeh') return s.tasbeeh.on;
    if (id === 'hadith') return s.daily.on;
    return true;
  };
  const turn = (id: CardId, on: boolean) => {
    if (id === 'reask') alerts({ reaskOn: on });
    else if (id === 'follow') alerts({ followOn: on });
    else if (id === 'nafl') prefs({ naflOff: !on });
    else if (id === 'azkar') azkar({ morning: { ...s.azkar.morning, on }, evening: { ...s.azkar.evening, on } });
    else if (id === 'tasbeeh') tasbeeh({ on });
    else if (id === 'hadith') {
      setDailyHadith({ ...s.daily, on });
      saved();
    }
  };

  const soundFor = (id: CardId): CardSound => {
    if (id === 'follow') return alertsFor(s.alerts, 'asr').followSound;
    if (id === 'azkar') return s.azkar.sound;
    if (id === 'nafl') return s.nafl;
    const own = id as OwnSoundId;
    return s.prefs.sound[own] ?? DEFAULT_SOUND_OF[own];
  };
  const setSound = (id: CardId, v: CardSound) => {
    if (id === 'follow') alerts({ followSound: v });
    else if (id === 'azkar') azkar({ sound: v });
    else if (id === 'nafl') {
      setSetting('naflSound', v);
      saved();
    } else prefs({ sound: { ...s.prefs.sound, [id]: v } });
  };
  // An iPhone cannot vibrate without a sound.
  const sounds: CardSound[] = ios ? ['chime', 'silent'] : ['chime', 'vibrate', 'silent'];
  const soundName = (v: CardSound) => t(`alerts.sound_${ios && v === 'vibrate' ? 'silent' : v}`);

  const summary = (id: CardId) => {
    if (!isOn(id)) return t('settings.off');
    if (id === 'tasbeeh') return t('cardSet.silentAlways');
    const form = shownAs(s.prefs, id) === 'notification' ? t('cardSet.notificationOnly') : t(ios ? 'cardSet.cardIos' : 'cardSet.card');
    return `${form} · ${id === 'adhan' ? t('cardSet.adhanSound') : soundName(soundFor(id))}`;
  };
  const what = (id: CardId) => t(`cardSet.${id}What`, { n: num(id === 'reask' ? s.alerts.all.reaskEvery : s.alerts.all.followMin) });
  const ids = CARD_IDS.filter((id) => id !== 'excused' || showsExcused(gender));

  const show = async (id: CardId) => {
    setOpen(null);
    const days = usePrayerStore.getState().days;
    const entry = await sampleCard(id, cardContext(days, answeredKeys(trackingSince())));
    if (!entry) return;
    if (ios) setSample(entry);
    else PrayerOverlay.preview(entry);
  };

  const pickTone = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const ext = (res.assets[0].name.split('.').pop() ?? 'mp3').toLowerCase();
    const dir = new Directory(Paths.document, 'adhan');
    dir.create({ idempotent: true });
    // A new name each time, so the planned cards never point at a half-written file.
    const dest = new File(dir, `chime-${Date.now()}.${ext}`);
    // The file stays on this phone only: copied into app storage, never shared.
    await new File(res.assets[0].uri).copy(dest);
    for (const f of dir.list()) if (f instanceof File && f.name.startsWith('chime-') && f.name !== dest.name) f.delete();
    prefs({ tone: 'own', tonePath: dest.uri, toneName: res.assets[0].name });
  };
  const chooseTone = (tone: CardTone) => {
    if (tone === 'own' && !s.prefs.tonePath) void pickTone();
    else prefs({ tone });
  };
  const hear = (volume = s.prefs.volume) => soundPreview.play(s.prefs.tone === 'tone' ? 'tone' : 'reminder', s.prefs.tone === 'own' ? s.prefs.tonePath : null, volume);

  const sheet = () => {
    if (!open) return null;
    const id = open;
    const times = TIMES[id];
    return (
      <>
        <View style={styles.head}>
          <View style={styles.flex}>
            <AppText accessibilityRole="header" style={styles.title}>
              {t(`cardSet.${id}`)}
            </AppText>
            <AppText style={styles.sub}>{what(id)}</AppText>
          </View>
          {CAN_BE_OFF.includes(id) ? <Toggle value={isOn(id)} onChange={(v) => turn(id, v)} label={t(`cardSet.${id}`)} /> : null}
        </View>
        {id === 'tasbeeh' ? (
          <AppText style={styles.sub}>{t('cardSet.tasbeehSilent')}</AppText>
        ) : (
          <>
            <AppText style={styles.sub}>{t('cardSet.shownAs')}</AppText>
            <Chips
              values={['card', 'notification'] as ShownAs[]}
              value={shownAs(s.prefs, id)}
              label={(v) => t(v === 'card' ? (ios ? 'cardSet.asCardIos' : 'cardSet.asCard') : 'cardSet.notificationOnly')}
              onPick={(v) => prefs({ show: { ...s.prefs.show, [id]: v } })}
            />
          </>
        )}
        {id === 'adhan' ? (
          <SettingsCard>
            <DetailRow icon={<SpeakerIcon size={20} color={colors.gold} />} title={t('cardSet.adhanSound')} sub={t('cardSet.adhanSoundSub')} last onPress={() => go('/settings/adhan-sound')} />
          </SettingsCard>
        ) : id === 'tasbeeh' ? null : (
          <>
            <AppText style={styles.sub}>{t('cardSet.sound')}</AppText>
            <Chips values={sounds} value={ios && soundFor(id) === 'vibrate' ? 'silent' : soundFor(id)} label={soundName} onPick={(v) => setSound(id, v)} />
          </>
        )}
        {times ? (
          <SettingsCard>
            <DetailRow
              icon={<ClockIcon size={20} color={colors.gold} />}
              title={t('cardSet.time')}
              sub={t('cardSet.timeSub')}
              last
              onPress={() => {
                if (times !== 'hadith') return go(times);
                setOpen(null);
                setHadithOpen(true);
              }}
            />
          </SettingsCard>
        ) : null}
        <GoldButton label={t('cardSet.showOne')} onPress={() => void show(id)} />
      </>
    );
  };
  const go = (path: '/settings/adhan-sound' | '/settings/alerts' | '/settings/azkar') => {
    setOpen(null);
    router.push(path);
  };

  const percent = level ?? Math.round(s.prefs.volume * 100);

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t(ios ? 'settings.cardsIos' : 'settings.cards')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          <SettingsCard>
            {ids.map((id, i) => {
              const Icon = ICONS[id];
              return <DetailRow key={id} icon={<Icon size={20} color={colors.gold} />} title={t(`cardSet.${id}`)} sub={summary(id)} last={i === ids.length - 1} onPress={() => setOpen(id)} />;
            })}
          </SettingsCard>

          <SectionLabel>{t('cardSet.notes')}</SectionLabel>
          <SettingsCard>
            <DetailRow
              icon={<BookIcon size={20} color={colors.gold} />}
              title={t('cardSet.story')}
              sub={t('cardSet.storySub')}
              end={<Toggle value={!s.prefs.storyOff} onChange={(v) => prefs({ storyOff: !v })} label={t('cardSet.story')} />}
            />
            <DetailRow
              icon={<HadithIcon size={20} color={colors.gold} />}
              title={t('cardSet.friday')}
              sub={t('cardSet.fridaySub')}
              last
              end={
                <Toggle
                  value={s.friday}
                  label={t('cardSet.friday')}
                  onChange={(v) => {
                    saveReminders({ ...loadReminders(), fridayHour: v });
                    saved();
                  }}
                />
              }
            />
          </SettingsCard>

          <SectionLabel>{t('cardSet.chime')}</SectionLabel>
          <SettingsCard>
            <View style={styles.pad}>
              <AppText style={styles.sub}>{t('cardSet.tone')}</AppText>
              <Chips values={(ios ? ['reminder', 'tone'] : ['reminder', 'tone', 'own']) as CardTone[]} value={s.prefs.tone} label={(v) => t(`cardSet.tone_${v}`)} onPick={chooseTone} />
              {s.prefs.tone === 'own' && !ios ? (
                <>
                  <AppText style={styles.sub}>{`${s.prefs.toneName} · ${t('cardSet.ownNote')}`}</AppText>
                  <Pressable accessibilityRole="button" onPress={() => void pickTone()} style={styles.link}>
                    <AppText style={styles.linkText}>{t('cardSet.ownPick')}</AppText>
                  </Pressable>
                </>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => hear()} style={styles.link}>
                <AppText style={styles.linkText}>{`▶ ${t('cardSet.hear')}`}</AppText>
              </Pressable>
              {ios ? (
                <>
                  <AppText style={styles.title2}>{t('cardSet.volume')}</AppText>
                  <AppText style={styles.sub}>{t('cardSet.volumeIos')}</AppText>
                </>
              ) : (
                <AppText style={styles.sub}>{t('cardSet.volume')}</AppText>
              )}
            </View>
            {ios ? null : (
              <VolumeSlider
                value={percent}
                label={t('cardSet.volume')}
                percentText={`${localizeDigits(percent, digits)}${language === 'ar' ? '٪' : '%'}`}
                onChange={(v) => setLevel(Math.max(10, v))}
                onCommit={(v) => {
                  setLevel(null);
                  prefs({ volume: Math.max(10, v) / 100 });
                  hear(Math.max(10, v) / 100);
                }}
              />
            )}
          </SettingsCard>

          <SectionLabel>{t('cardSet.after')}</SectionLabel>
          <SettingsCard>
            <View style={styles.pad}>
              <AppText style={styles.sub}>{t('cardSet.undo')}</AppText>
              <Chips
                values={UNDO_CHOICES}
                value={s.alerts.undoSec}
                label={(v) => t(`alerts.undo_${v}`)}
                onPick={(v: UndoSec) => {
                  setAlerts({ ...getAlerts(), undoSec: v });
                  saved();
                }}
              />
            </View>
          </SettingsCard>
          <SecondaryButton label={t('cardSet.showSample')} onPress={() => void show('reask')} />
        </ScrollView>
      </SafeAreaView>
      <Sheet visible={!!open} onClose={() => setOpen(null)}>
        {sheet()}
      </Sheet>
      <DailyHadithSheet visible={hadithOpen} onClose={() => setHadithOpen(false)} onChange={() => setS(read())} />
      {sample ? <Sample entry={sample} close={() => setSample(null)} /> : null}
    </ScreenBackground>
  );
}

/** iPhone has no card over apps: the sample is the in-app card, and nothing on it is recorded. */
function Sample({ entry, close }: { entry: OverlayEntry; close: () => void }) {
  const nothing = () => undefined;
  if (entry.kind === 'azkar' || entry.kind === 'hadith' || entry.kind === 'excused' || entry.kind === 'tasbeeh') {
    return <GentleCard entry={entry} onRead={nothing} onOpen={close} onClose={close} />;
  }
  return (
    <PrayerCard entry={{ ...entry, s: { ...entry.s, close: '✕' } }} comeback={false} progress={null} onStop={nothing} onClose={close} onAnswer={nothing} onUndo={nothing} onSunnah={nothing} makeUp={null} story={null} />
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 10, paddingBottom: 24 },
    pad: { paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
    flex: { flex: 1 },
    head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    title: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 29, color: colors.gold },
    title2: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23, color: colors.text },
    sub: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
    link: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' },
    linkText: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 21, color: colors.gold },
  }),
);
