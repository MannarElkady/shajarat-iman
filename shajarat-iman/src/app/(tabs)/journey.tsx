import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { daysOn, isWeekendDay, joinDays, weekdayOf } from '@/features/quran/weekend';
import { storyClock } from '@/features/story/gate';
import { nextSession } from '@/features/story/journey';
import { whenLabel } from '@/features/story/label';
import { allReadKeys, revealedParts } from '@/features/story/storyRepo';
import { unitsOf, type StoryUnit } from '@/features/story/units';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { useStoryStore } from '@/state/storyStore';
import { AppText } from '@/ui/components/AppText';
import { JourneyPath } from '@/ui/components/JourneyPath';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** The story marks as stored now. */
const load = () => ({
  revealed: revealedParts(),
  read: allReadKeys(),
});
/** The story day: until Fajr it is still yesterday. */
const storyDay = () => storyClock(Date.now(), usePrayerStore.getState().days).day;

/**
 * My journey: the title, the automatic track chip (D63: tonight's short story, or on a weekend day
 * the long story; no toggle) and the story path of that track. The four entries moved to the More tab (design §٤٢).
 */
export default function JourneyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const weekend = useAppStore((s) => s.weekend);
  const language = useAppStore((s) => s.language);
  const [today, setToday] = useState(storyDay);
  const tonight = useStoryStore((s) => s.tonight);
  const [state, setState] = useState(load);

  // The day can change while the tab stays mounted: re-read it on focus and when the app returns.
  useFocusEffect(
    useCallback(() => {
      useStoryStore.getState().refresh(usePrayerStore.getState().days);
      setToday(storyDay());
      setState(load());
    }, []),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      useStoryStore.getState().refresh(usePrayerStore.getState().days);
      setToday(storyDay());
      setState(load());
    });
    return () => sub.remove();
  }, []);

  const long = isWeekendDay(today, weekend);
  const track = long ? 'weekend' : 'weekday';
  const units = unitsOf(track);
  const { revealed, read } = state;
  const names = t('date.weekdays', { returnObjects: true }) as string[];
  const days = joinDays(daysOn(today, weekend), (d) => names[d], t('date.listSep'), t('date.listAnd'));
  const openReader = (unit: StoryUnit, part: number) =>
    router.push({
      pathname: '/reader/[unitId]/[part]',
      params: { unitId: unit.id, part: String(part) },
    });
  const openStory = (unit: StoryUnit, part: number) =>
    router.push({
      pathname: '/story/[unitId]/[part]',
      params: { unitId: unit.id, part: String(part) },
    });
  /** «اقضِ الآن»: Today opens the make-up sheet. */
  const makeUp = () => {
    if (tonight?.kind !== 'gated') return;
    const { qada, requestQada } = useHabitStore.getState();
    const open = qada.find((q) => q.date === tonight.day && tonight.missing.some((m) => m.prayer === q.prayer));
    if (open) requestQada(open.id);
    router.push('/');
  };

  return (
    <ScreenBackground>
      <SafeAreaView edges={['top']} style={styles.safe}>
        <View style={styles.header}>
          <AppText accessibilityRole="header" style={styles.title}>
            {t('journey.title')}
          </AppText>
          <View style={[styles.chip, long && styles.chipLong]}>
            <AppText style={[styles.chipText, long && styles.chipTextLong]}>{long ? t('journey.tonightLong') : t('journey.tonightShort')}</AppText>
          </View>
        </View>

        <JourneyPath
          key={track}
          units={units}
          track={track}
          revealed={revealed}
          read={read}
          dayName={names[weekdayOf(today)]}
          onRead={openReader}
          onStory={openStory}
          tonight={tonight}
          whenText={whenLabel(nextSession(track, today, weekend), language)}
          onMakeUp={makeUp}
        />

        {long ? <AppText style={styles.note}>{t('journey.weekendNote', { days })}</AppText> : null}
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1 },
    header: { paddingTop: 18, paddingHorizontal: 20, gap: 12 },
    title: {
      fontFamily: fonts.bold,
      fontSize: 26,
      lineHeight: 38,
      color: colors.textStrong,
    },
    chip: {
      alignSelf: 'flex-start',
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 16,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.25)',
      justifyContent: 'center',
    },
    chipLong: {
      backgroundColor: 'rgba(240,207,133,0.1)',
      borderColor: 'rgba(240,207,133,0.5)',
    },
    chipText: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    chipTextLong: { fontFamily: fonts.semibold, color: colors.gold },
    note: {
      marginHorizontal: 20,
      marginBottom: 12,
      textAlign: 'center',
      fontSize: 13,
      lineHeight: 22,
      color: colors.textSubtle,
    },
  }),
);
