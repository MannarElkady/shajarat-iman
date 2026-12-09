import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { SURAHS } from '@/features/quran/content';
import { ayahKey } from '@/features/quran/mushaf';
import { journeyState, revealedCount } from '@/features/story/journey';
import { partAyat, partId, type StoryUnit, type Track } from '@/features/story/units';
import type { Tonight } from '@/state/storyStore';
import { localizeDigits } from '@/lib/digits';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { BookIcon, LockIcon } from '@/ui/components/Icons';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

type Props = {
  units: StoryUnit[];
  track: Track;
  revealed: Set<string>;
  /** Ayat marked read in any story ('surah:ayah'). */
  read: Set<string>;
  /** Today's weekday name, for the weekend card. */
  dayName: string;
  onRead: (unit: StoryUnit, part: number) => void;
  onStory: (unit: StoryUnit, part: number) => void;
  /** Tonight's state (open, waiting, gated, done). */
  tonight: Tonight | null;
  /** When the next story comes, for the 'done' state. */
  whenText: string;
  onMakeUp: () => void;
};

type Row = {
  key: string;
  height: number;
  side: 'start' | 'center' | 'end';
  node: ReactNode;
};

const PETALS = [0, 72, 144, 216, 288];

function Flower({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="-13 -13 26 26">
      {PETALS.map((a) => (
        <G key={a} rotation={a}>
          <Ellipse cx={0} cy={-5} rx={3.4} ry={5} fill={colors.blossom} />
        </G>
      ))}
      <Circle r={2} fill={colors.gold} />
    </Svg>
  );
}

/** The story path (D-Journey, D-JourneyWeekend): finished blossoms, tonight's card, the next lock. */
export function JourneyPath({ units, track, revealed, read, dayName, onRead, onStory, tonight, whenText, onMakeUp }: Props) {
  const { t } = useTranslation();
  const { language, digits } = useAppStore();
  const { width } = useWindowDimensions();
  const scroll = useRef<ScrollViewInstance>(null);
  const viewHeight = useRef(0);

  const long = track === 'weekend';
  const { done, current, next, later } = journeyState(units, revealed);
  const title = (u: StoryUnit) => u.title[language];
  const num = (n: number | string) => localizeDigits(n, digits);
  const surahName = (u: StoryUnit) =>
    t('mushaf.surahTitle', {
      name: language === 'ar' ? SURAHS[u.surah - 1].ar : SURAHS[u.surah - 1].en,
    });
  const circle = long ? 58 : 48;

  const rows: Row[] = done.map((u, i) => {
    const end = i % 2 === 1;
    return {
      key: u.id,
      height: long ? 86 : 76,
      side: end ? 'end' : 'start',
      node: (
        <Pressable accessibilityRole="button" onPress={() => onStory(u, 1)} style={[styles.node, end && styles.nodeEnd]}>
          <View style={[styles.done, { width: circle, height: circle, borderRadius: circle / 2 }]}>
            <Flower size={circle * 0.54} />
          </View>
          <View style={[styles.nodeText, end && styles.textEnd]}>
            <AppText style={styles.doneTitle}>{title(u)}</AppText>
            <AppText style={styles.bloomed}>{long ? t('journey.bloomedFruit') : t('journey.bloomed')}</AppText>
          </View>
        </Pressable>
      ),
    };
  });

  if (current) {
    const { unit, part } = current;
    const [from, to] = unit.parts[part - 1];
    const total = unit.parts.length;
    const count = to - from + 1;
    const meta =
      total > 1
        ? t('journey.partMeta', {
            n: num(part),
            total: num(total),
            surah: surahName(unit),
            range: num(`${from}–${to}`),
          })
        : `${surahName(unit)} · ${t(`quran.ayat_${pluralForm(count, language)}`, { n: num(count) })}`;
    const ratio = partAyat(unit, part).filter((a) => read.has(ayahKey(unit.surah, a))).length / count;
    const earlier = revealedCount(unit, revealed) > 0;
    const kind = tonight?.track === track ? tonight.kind : 'waiting';
    const open = kind === 'open';
    const gate = tonight?.kind === 'gated' ? tonight.missing[0] : null;
    const here = open
      ? t('journey.hereReady')
      : gate
        ? t('journey.hereGated')
        : kind === 'done'
          ? t('journey.hereNext', { when: whenText })
          : long
            ? t('journey.hereDay', { day: dayName })
            : t('journey.hereTonight');
    const note = gate
      ? t(gate.kind === 'makeUp' ? 'tonight.gateMakeUp' : 'tonight.gateAnswer', { prayer: t(`prayers.${gate.prayer}`) })
      : kind === 'waiting'
        ? t('journey.opensAfterIsha')
        : null;
    const makeUp = gate?.kind === 'makeUp';
    rows.push({
      key: 'current',
      height: (total > 1 ? 144 : 116) + (note ? 24 : 0) + (makeUp ? 44 : 0) + (earlier ? 44 : 0),
      side: 'center',
      node: (
        <View style={styles.currentWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !open }}
            disabled={!open}
            onPress={() => onRead(unit, part)}
            style={[styles.current, !open && styles.currentLocked]}
          >
            <View style={styles.currentRow}>
              {long ? null : (
                <View style={styles.glow}>{open ? <BookIcon color={colors.textStrong} size={24} /> : <LockIcon color={colors.textStrong} size={22} />}</View>
              )}
              <View style={styles.nodeText}>
                <AppText style={styles.here}>{here}</AppText>
                <AppText style={styles.currentTitle}>{title(unit)}</AppText>
                <AppText style={styles.meta}>{meta}</AppText>
                {note ? <AppText style={styles.gateNote}>{note}</AppText> : null}
              </View>
            </View>
            {total > 1 ? (
              <View
                style={styles.bar}
                accessibilityLabel={t('story.part', {
                  n: num(part),
                  total: num(total),
                })}
              >
                {unit.parts.map((_, i) => (
                  <View key={i} style={[styles.segment, revealed.has(partId(unit.id, i + 1)) && styles.segmentDone]}>
                    {i + 1 === part ? <View style={[styles.segmentNow, { width: `${ratio * 100}%` }]} /> : null}
                  </View>
                ))}
              </View>
            ) : null}
          </Pressable>
          {makeUp ? (
            <Pressable accessibilityRole="button" onPress={onMakeUp} style={styles.earlier}>
              <AppText style={styles.makeUpText}>{t('tonight.makeUpNow')}</AppText>
            </Pressable>
          ) : null}
          {earlier ? (
            <Pressable accessibilityRole="button" onPress={() => onStory(unit, 1)} style={styles.earlier}>
              <AppText style={styles.earlierText}>{t('journey.earlier')}</AppText>
            </Pressable>
          ) : null}
        </View>
      ),
    });
  } else {
    rows.push({
      key: 'finished',
      height: 100,
      side: 'center',
      node: (
        <View style={[styles.currentWrap]}>
          <View style={styles.current}>
            <AppText style={styles.currentTitle}>{t('journey.allDone')}</AppText>
            <AppText style={styles.meta}>{t('journey.moreSoon')}</AppText>
          </View>
        </View>
      ),
    });
  }

  // The next node sits on the side opposite the last finished one (D-Journey).
  const nextEnd = done.length % 2 === 1;
  if (next && current) {
    rows.push({
      key: 'next',
      height: 100,
      side: nextEnd ? 'end' : 'start',
      node: (
        <View style={[styles.node, nextEnd && styles.nodeEnd]}>
          <View style={styles.locked}>
            <LockIcon color={colors.textSubtle} />
          </View>
          <View style={[styles.nodeText, nextEnd && styles.textEnd]}>
            <AppText style={styles.nextTitle}>{next.teaser?.[language] ?? title(next)}</AppText>
            <AppText style={styles.nextSub}>{long ? t('journey.after', { title: title(current.unit) }) : t('journey.soon')}</AppText>
          </View>
        </View>
      ),
    });
  }
  if (later) {
    const end = !nextEnd;
    rows.push({
      key: 'later',
      height: 48,
      side: end ? 'end' : 'start',
      node: <View style={[styles.dot, end ? styles.dotEnd : styles.dotStart]} />,
    });
  }

  // The vine runs through the middle of every row: gold up to tonight, dashed after it.
  const startX = I18nManager.isRTL ? width - 44 : 44;
  const points: { x: number; y: number }[] = [];
  let top = 0;
  for (const row of rows) {
    points.push({
      x: row.side === 'center' ? width / 2 : row.side === 'start' ? startX : width - startX,
      y: top + row.height / 2,
    });
    top += row.height;
  }
  const curve = (list: { x: number; y: number }[]) =>
    list
      .map((p, i) => {
        if (i === 0) return `M${p.x},${p.y}`;
        const q = list[i - 1];
        const mid = (q.y + p.y) / 2;
        return `C${q.x},${mid} ${p.x},${mid} ${p.x},${p.y}`;
      })
      .join(' ');
  const solid = points.slice(0, done.length + 1);
  const dashed = points.slice(done.length);

  // Open with tonight's card in view and a little of the path above it. Redone when the visible
  // height changes (the weekend note) as well as when the path grows.
  const currentTop = rows.slice(0, done.length).reduce((sum, row) => sum + row.height, 0);
  // One frame later: in onLayout the native view still has its old height and clamps the scroll.
  const showCurrent = () => {
    requestAnimationFrame(() => {
      if (viewHeight.current)
        scroll.current?.scrollTo({
          y: Math.max(0, currentTop - viewHeight.current * 0.25),
          animated: false,
        });
    });
  };

  return (
    <ScrollView
      ref={scroll}
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onLayout={(e) => {
        viewHeight.current = e.nativeEvent.layout.height;
        showCurrent();
      }}
      onContentSizeChange={showCurrent}
    >
      <View style={{ height: top }}>
        {/* SVG coordinates are physical: left to right in both languages. */}
        <Svg width={width} height={top} style={styles.vine} pointerEvents="none">
          <Path d={curve(points)} stroke={colors.gold} strokeWidth={6} fill="none" opacity={0.14} />
          <Path d={curve(solid)} stroke={lc('#9A7F55')} strokeWidth={long ? 4 : 3.2} fill="none" strokeLinecap="round" />
          <Path d={curve(dashed)} stroke={lc('#4D5A53')} strokeWidth={2.4} fill="none" strokeDasharray="3 7" strokeLinecap="round" />
          {solid.slice(1).map((p, i) => (
            <G key={i} x={(p.x + solid[i].x) / 2} y={(p.y + solid[i].y) / 2} rotation={i % 2 ? 40 : -140}>
              <Path d="M0,0 C5,-8 15,-9 22,0 C15,9 5,8 0,0 Z" fill={i % 2 ? colors.leafLight : colors.leaf} />
            </G>
          ))}
        </Svg>
        {rows.map((row) => (
          <View key={row.key} style={[styles.row, { height: row.height }]}>
            {row.node}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    scroll: { flex: 1 },
    content: { paddingVertical: 12 },
    vine: { position: 'absolute', top: 0, left: 0 },
    row: { justifyContent: 'center' },
    node: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginHorizontal: 20,
      alignSelf: 'flex-start',
      maxWidth: '72%',
    },
    nodeEnd: { flexDirection: 'row-reverse', alignSelf: 'flex-end' },
    nodeText: { flexShrink: 1 },
    textEnd: { alignItems: 'flex-end' },
    done: {
      backgroundColor: '#264A3C',
      borderWidth: 1.5,
      borderColor: 'rgba(240,207,133,0.7)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    doneTitle: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      lineHeight: 22,
      color: '#DCE3DE',
    },
    bloomed: { fontSize: 12, lineHeight: 18, color: colors.leafGlow },
    currentWrap: { marginHorizontal: 20, gap: 2 },
    current: {
      borderRadius: 22,
      padding: 14,
      gap: 10,
      backgroundColor: 'rgba(18,34,28,0.94)',
      borderWidth: 1.5,
      borderColor: 'rgba(240,207,133,0.65)',
    },
    currentRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    currentLocked: { borderColor: 'rgba(169,181,174,0.35)' },
    gateNote: { fontSize: 13, lineHeight: 20, color: colors.qadaText },
    makeUpText: {
      fontFamily: fonts.bold,
      fontSize: 15,
      lineHeight: 22,
      color: colors.gold,
    },
    glow: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: 'rgba(240,207,133,0.28)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    here: { fontSize: 12, lineHeight: 18, color: colors.gold },
    currentTitle: {
      fontFamily: fonts.bold,
      fontSize: 18,
      lineHeight: 27,
      color: colors.text,
    },
    meta: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    bar: { flexDirection: 'row', gap: 6 },
    segment: {
      flex: 1,
      height: 8,
      borderRadius: 4,
      overflow: 'hidden',
      backgroundColor: 'rgba(255,255,255,0.12)',
    },
    segmentDone: { backgroundColor: colors.blossom },
    segmentNow: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      backgroundColor: colors.goldDeep,
    },
    earlier: {
      alignSelf: 'center',
      height: 40,
      paddingHorizontal: 14,
      justifyContent: 'center',
    },
    earlierText: { fontSize: 13, lineHeight: 20, color: colors.leafGlow },
    locked: {
      width: 46,
      height: 46,
      borderRadius: 23,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: 'rgba(169,181,174,0.5)',
      backgroundColor: '#0D1511',
      alignItems: 'center',
      justifyContent: 'center',
    },
    nextTitle: {
      fontFamily: fonts.semibold,
      fontSize: 15,
      lineHeight: 22,
      color: '#DCE3DE',
    },
    nextSub: { fontSize: 12, lineHeight: 18, color: colors.textSubtle },
    dot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: 'rgba(169,181,174,0.35)',
    },
    dotStart: { alignSelf: 'flex-start', marginStart: 39 },
    dotEnd: { alignSelf: 'flex-end', marginEnd: 39 },
  }),
);
