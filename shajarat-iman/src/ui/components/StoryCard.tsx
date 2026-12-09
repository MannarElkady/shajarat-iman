import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { nextSession } from '@/features/story/journey';
import { partLabel, whenLabel } from '@/features/story/label';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useStoryStore } from '@/state/storyStore';
import { AppText } from '@/ui/components/AppText';
import { BookIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** The story card held by the roots on Today (D2-Today, D-States): one card, five states. */
export function StoryCard({ onMakeUp }: { onMakeUp: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, digits, weekend } = useAppStore();
  const tonight = useStoryStore((s) => s.tonight);
  if (!tonight || tonight.kind === 'finished') return null;

  const { unit, part } = tonight;
  const title = unit.title[language];
  const [from, to] = unit.parts[part - 1];
  const n = (x: number) => localizeDigits(x, digits);
  const toJourney = () => router.push('/journey');

  let head = title;
  let sub = t('tonight.waitingSub', {
    meta: partLabel(unit, part, language, digits),
  });
  let tone = null as null | object;
  let press = toJourney;

  if (tonight.kind === 'open') {
    head = tonight.read ? t('tonight.resume') : t('tonight.ready');
    sub = tonight.read ? `${title} · ${n(tonight.read)} / ${n(to - from + 1)}` : t('tonight.readNow', { title });
    tone = styles.ready;
    press = () =>
      router.push({
        pathname: '/reader/[unitId]/[part]',
        params: { unitId: unit.id, part: String(part) },
      });
  } else if (tonight.kind === 'gated') {
    const first = tonight.missing[0];
    head = t('tonight.gatedTitle');
    sub = t(first.kind === 'makeUp' ? 'tonight.gateMakeUp' : 'tonight.gateAnswer', { prayer: t(`prayers.${first.prayer}`) });
    tone = styles.gate;
    if (first.kind === 'makeUp') press = onMakeUp;
  } else if (tonight.kind === 'done') {
    head = t('tonight.doneTitle');
    sub = t('tonight.doneNext', {
      when: whenLabel(nextSession(tonight.track, tonight.day, weekend), language),
      title,
    });
    tone = styles.done;
    const offered = tonight.offered;
    if (offered)
      press = () =>
        router.push({
          pathname: '/story/[unitId]/[part]',
          params: { unitId: offered.unitId, part: String(offered.part) },
        });
  }

  return (
    <Pressable accessibilityRole="button" onPress={press} style={[styles.card, tone]}>
      <View style={styles.icon}>
        <BookIcon color={colors.gold} />
      </View>
      <View style={styles.texts}>
        <AppText style={styles.head}>{head}</AppText>
        <AppText style={[styles.sub, tonight.kind === 'gated' && styles.gateText]}>{sub}</AppText>
      </View>
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    card: {
      minHeight: 64,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 20,
      // More opaque than the mockup: it blurs the roots behind; here the fill hides them.
      backgroundColor: 'rgba(18,34,28,0.94)',
      borderWidth: 1,
      borderColor: 'rgba(226,189,107,0.38)',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    ready: {
      backgroundColor: 'rgba(40,49,34,0.95)',
      borderColor: 'rgba(240,207,133,0.55)',
    },
    gate: {
      backgroundColor: 'rgba(31,38,28,0.95)',
      borderColor: 'rgba(199,168,106,0.45)',
    },
    done: { borderColor: 'rgba(247,200,184,0.4)' },
    icon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: 'rgba(226,189,107,0.16)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    texts: { flex: 1 },
    head: {
      fontFamily: fonts.semibold,
      fontSize: 17,
      lineHeight: 25,
      color: colors.text,
    },
    sub: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    gateText: { color: colors.qadaText },
  }),
);
