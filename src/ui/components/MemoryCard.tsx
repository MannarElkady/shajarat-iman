import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { SURAHS } from '@/features/quran/content';
import { parseMilestone } from '@/features/rewards/memories';
import { milestoneRows } from '@/features/rewards/milestonesRepo';
import { blossomRows } from '@/features/story/storyRepo';
import { getUnit } from '@/features/story/units';
import { hijriOf } from '@/lib/hijri';
import { localizeDigits } from '@/lib/digits';
import { formatGregorianDay, formatHijri } from '@/lib/format';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { colors, fonts, makeStyles, lcs } from '@/ui/theme';

type Props = {
  id: string | null;
  onClose: () => void;
  onRead: (unitId: string, part: number) => void;
};

const PETALS = [0, 72, 144, 216, 288];

/** D-Memory: the memory of a fruit (and the blossom it ripened from), or of a blossom alone. */
export function MemoryCard({ id, onClose, onRead }: Props) {
  return (
    <Modal visible={!!id} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      {id ? <Memory id={id} onClose={onClose} onRead={onRead} /> : null}
    </Modal>
  );
}

function Memory({ id, onClose, onRead }: { id: string; onClose: () => void; onRead: Props['onRead'] }) {
  const { t } = useTranslation();
  const { language, digits } = useAppStore();

  const data = useMemo(() => {
    const blossoms = blossomRows();
    if (id.startsWith('fruit:')) {
      const m = milestoneRows().find((x) => x.id === id.slice(6));
      return m
        ? {
            fruit: m,
            blossom: blossoms.find((b) => b.id === m.attachedTo) ?? null,
          }
        : null;
    }
    return { fruit: null, blossom: blossoms.find((b) => b.id === id) ?? null };
  }, [id]);

  const dateLine = (date: string) => {
    const [y] = date.split('-');
    const g = `${formatGregorianDay(new Date(`${date}T12:00:00`), t, digits)} ${localizeDigits(y, digits)}`;
    const h = hijriOf(date);
    return h ? `${g} · ${formatHijri(h, t, digits)} ${localizeDigits(h.year, digits)}` : g;
  };

  const title = (mid: string) => {
    const k = parseMilestone(mid);
    if (!k) return '';
    const n = (x: number) => localizeDigits(x, digits);
    switch (k.kind) {
      case 'quran':
        return t('memory.quran', {
          ord: t(`memory.quranOrd.${k.n}`, { defaultValue: n(k.n) }),
        });
      case 'story':
        return t('memory.story', {
          title: getUnit(k.unitId)?.title[language] ?? '',
        });
      case 'ladder':
        return t('memory.ladder', { prayer: t(`prayers.${k.prayer}`) });
      case 'prayers':
        return t('memory.prayers', { n: n(k.n) });
      case 'juz':
        return k.khatma === 1 ? t('memory.juz', { n: n(k.n) }) : t('memory.juzAgain', { n: n(k.n), k: n(k.khatma) });
      case 'khatma':
        return k.n === 1 ? t('memory.khatma1') : t('memory.khatmaN', { n: n(k.n) });
      default:
        return t(`memory.${k.kind}`);
    }
  };

  const blossom = data?.blossom ?? null;
  const unit = blossom ? getUnit(blossom.unitId) : null;
  const range = unit && blossom ? unit.parts[blossom.part - 1] : null;

  return (
    <View style={styles.root}>
      <View style={styles.dim} />
      {data?.fruit ? (
        <View style={styles.fruitCard}>
          <LinearGradient colors={lcs(['rgba(242,182,90,0.22)', 'rgba(14,28,24,0.96)'] as const)} locations={[0, 0.7]} style={StyleSheet.absoluteFill} />
          <Svg width={110} height={110} viewBox="0 0 110 110">
            <Defs>
              <RadialGradient id="memGlow" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#F2B65A" stopOpacity={0.55} />
                <Stop offset="1" stopColor="#F2B65A" stopOpacity={0} />
              </RadialGradient>
              <RadialGradient id="memFruit" cx="35%" cy="32%" r="70%">
                <Stop offset="0" stopColor="#FFF0C2" />
                <Stop offset="0.45" stopColor="#F2B65A" />
                <Stop offset="1" stopColor="#B9702C" />
              </RadialGradient>
            </Defs>
            <Circle cx={55} cy={60} r={40} fill="url(#memGlow)" />
            <Circle cx={55} cy={62} r={26} fill="url(#memFruit)" />
            <Path d="M55,36 C57,26 64,20 74,20" stroke="#6FBF8E" strokeWidth={3} fill="none" strokeLinecap="round" />
            <Path d="M64,26 C70,18 80,18 86,24 C80,30 70,30 64,26 Z" fill="#5FB08A" />
          </Svg>
          <AppText style={styles.label}>{t('memory.label')}</AppText>
          <AppText accessibilityRole="header" style={styles.title}>
            {title(data.fruit.id)}
          </AppText>
          <AppText style={styles.date}>{dateLine(data.fruit.date)}</AppText>
        </View>
      ) : null}

      {blossom && unit && range ? (
        <View style={styles.blossomCard}>
          <View style={styles.blossomRow}>
            <Svg width={44} height={44} viewBox="-22 -22 44 44">
              <G fill={colors.blossom}>
                {PETALS.map((a) => (
                  <G key={a} rotation={a}>
                    <Ellipse cx={0} cy={-9} rx={6} ry={9} />
                  </G>
                ))}
              </G>
              <Circle r={4} fill={colors.gold} />
            </Svg>
            <View style={styles.blossomText}>
              <AppText style={styles.blossomLabel}>{t('memory.blossom')}</AppText>
              <AppText style={styles.blossomTitle}>{unit.title[language]}</AppText>
              <AppText style={styles.blossomSub}>
                {t('memory.blossomSub', {
                  surah: t('mushaf.surahTitle', {
                    name: language === 'ar' ? SURAHS[unit.surah - 1].ar : SURAHS[unit.surah - 1].en,
                  }),
                  from: localizeDigits(range[0], digits),
                  to: localizeDigits(range[1], digits),
                  date: formatGregorianDay(new Date(`${blossom.date}T12:00:00`), t, digits),
                })}
              </AppText>
            </View>
          </View>
          <Pressable accessibilityRole="button" onPress={() => onRead(blossom.unitId, blossom.part)} style={styles.read}>
            <AppText style={styles.readText}>{t('memory.readAgain')}</AppText>
          </Pressable>
        </View>
      ) : null}

      <Pressable accessibilityRole="button" onPress={onClose} style={styles.back}>
        <AppText style={styles.backText}>{t('memory.back')}</AppText>
      </Pressable>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    root: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 20,
      paddingVertical: 40,
      gap: 14,
    },
    dim: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(4,10,8,0.82)',
    },
    fruitCard: {
      overflow: 'hidden',
      borderRadius: 30,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.55)',
      paddingVertical: 24,
      paddingHorizontal: 20,
      alignItems: 'center',
      gap: 10,
    },
    label: { fontSize: 13, lineHeight: 20, color: colors.gold },
    title: {
      fontFamily: fonts.bold,
      fontSize: 24,
      lineHeight: 36,
      color: colors.textStrong,
      textAlign: 'center',
    },
    date: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.textMuted,
      textAlign: 'center',
    },
    blossomCard: {
      borderRadius: 26,
      backgroundColor: 'rgba(18,34,28,0.94)',
      borderWidth: 1,
      borderColor: 'rgba(247,200,184,0.4)',
      padding: 16,
      gap: 12,
    },
    blossomRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    blossomText: { flex: 1 },
    blossomLabel: { fontSize: 13, lineHeight: 20, color: colors.blossom },
    blossomTitle: {
      fontFamily: fonts.bold,
      fontSize: 18,
      lineHeight: 28,
      color: colors.textStrong,
    },
    blossomSub: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    read: {
      height: 50,
      borderRadius: 25,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.5)',
      backgroundColor: 'rgba(240,207,133,0.08)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    readText: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 24,
      color: colors.gold,
    },
    back: {
      height: 54,
      borderRadius: 27,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.3)',
      backgroundColor: 'rgba(46,74,63,0.6)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    backText: {
      fontFamily: fonts.semibold,
      fontSize: 16,
      lineHeight: 24,
      color: colors.textStrong,
    },
  }),
);
