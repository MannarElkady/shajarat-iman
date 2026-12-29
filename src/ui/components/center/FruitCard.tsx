/**
 * One card of «ما ينتظرك» (design «ثمار الغصن»): its own object in its own sky, held in a fruit of its own shape, beside
 * the words and the answers. The fruits hang on the stem that comes down from the drawer's branch.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { CENTER_ORDER, isNow } from '@/features/habit/center';
import { motif, SCENES, stem, type SceneKind } from '@/features/rewards/living/scenes';
import type { Shape } from '@/features/rewards/shapes';
import { AppText } from '@/ui/components/AppText';
import { ShapeArt } from '@/ui/components/art/ShapeArt';
import { ForwardIcon } from '@/ui/components/Icons';
import type { TodayAction } from '@/ui/components/TodayCard';
import { colors, fonts, getScheme, lc, makeStyles } from '@/ui/theme';

import type { CenterCard } from './store';

/** `p` of the first colour in the second, both #rrggbb. */
const mix = (a: string, b: string, p: number) =>
  `#${[1, 3, 5]
    .map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * p + parseInt(b.slice(i, i + 2), 16) * (1 - p)))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;

/** The six shapes a fruit comes in: its corners from the top left, round. */
const R = 43;
const CORNERS = [
  [R, R, R, R],
  [R, R, 16, 16],
  [R, 12, R, 12],
  [26, 26, 26, 26],
  [12, R, R, R],
  [R, R, R, 12],
] as const;
const corners = ([a, b, c, d]: readonly number[]): ViewStyle => ({ borderTopLeftRadius: a, borderTopRightRadius: b, borderBottomRightRadius: c, borderBottomLeftRadius: d });

const BOX: [number, number] = [180, 150];
const ORIGIN: [number, number] = [30, 25];
const drawn = new Map<string, Shape[]>();
/** The drawing of a kind, made once: the drawer is redrawn with Today's clock. */
function art(kind: SceneKind, day: boolean) {
  const key = `${kind}|${day}`;
  const made = drawn.get(key) ?? motif(kind, day);
  drawn.set(key, made);
  return made;
}

const Fruit = memo(function Fruit({ kind }: { kind: SceneKind }) {
  const day = getScheme() === 'light';
  const scene = SCENES[kind];
  const shape = corners(CORNERS[CENTER_ORDER.indexOf(kind) % CORNERS.length]);
  const hot = isNow(kind);
  return (
    <View style={[styles.fruit, shape, { backgroundColor: hot ? colors.gold : mix(lc(scene.tint), lc('#6E5638'), 0.75) }, hot && styles.glow]}>
      <View style={[styles.sky, shape]}>
        <LinearGradient colors={day ? scene.day : scene.night} style={StyleSheet.absoluteFill} />
        <ShapeArt shapes={art(kind, day)} box={BOX} origin={ORIGIN} width={117} height={97.5} raw />
      </View>
    </View>
  );
});

/** The tree's own wood behind the fruits, as long as the list of them. */
export const Stem = memo(function Stem({ height }: { height: number }) {
  const shapes = useMemo(() => stem(height), [height]);
  const box = useMemo<[number, number]>(() => [60, height], [height]);
  return <ShapeArt shapes={shapes} box={box} width={60} height={height} raw style={styles.stem} />;
});

function Answer({ action, gold, run }: { action: TodayAction; gold: boolean; run: (a: TodayAction) => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={action.a11y} onPress={() => run(action)} style={styles.answer}>
      {gold ? (
        <LinearGradient colors={[colors.goldLight, colors.goldDeep]} style={styles.fill}>
          <AppText style={styles.goldText}>{action.label}</AppText>
        </LinearGradient>
      ) : (
        <View style={[styles.fill, styles.glass]}>
          <AppText style={styles.glassText}>{action.label}</AppText>
        </View>
      )}
    </Pressable>
  );
}

/** `run` presses an answer; `open` follows the card itself. Both close the drawer first when they lead away. */
export function FruitCard({ card, run, open }: { card: CenterCard; run: (a: TodayAction) => void; open: (go: () => void) => void }) {
  const { t } = useTranslation();
  const tint = lc(SCENES[card.kind].tint);
  const hot = isNow(card.kind);
  const body = [styles.words, { backgroundColor: mix(tint, colors.drawer, 0.11), borderColor: hot ? colors.gold : mix(tint, colors.drawer, 0.38) }];
  const press = card.onPress;
  const arrow = !!press && !card.onClose && !card.acts;
  const inside = (
    <>
      <AppText style={styles.title}>{card.title}</AppText>
      {card.text ? (
        <AppText style={styles.quote} numberOfLines={4}>
          {card.text}
        </AppText>
      ) : null}
      {card.sub ? <AppText style={styles.sub}>{card.sub}</AppText> : null}
    </>
  );
  return (
    <View style={styles.card}>
      <View style={styles.front}>
        <Fruit kind={card.kind} />
      </View>
      <View style={body}>
        {press ? (
          <Pressable accessibilityRole="button" onPress={() => open(press)}>
            {inside}
          </Pressable>
        ) : (
          inside
        )}
        {card.acts?.length ? (
          <View style={styles.answers}>
            {card.acts.map((a, i) => (
              <Answer key={a.label} action={a} gold={i === 0} run={run} />
            ))}
          </View>
        ) : null}
        {card.foot ? <AppText style={styles.foot}>{card.foot}</AppText> : null}
        {arrow ? (
          <View style={styles.arrow} pointerEvents="none">
            <ForwardIcon color={colors.textMuted} />
          </View>
        ) : null}
        {card.onClose ? (
          <Pressable accessibilityRole="button" accessibilityLabel={card.closeLabel ?? t('common.close')} onPress={card.onClose} style={styles.close}>
            <View style={styles.cross}>
              <AppText style={styles.x}>✕</AppText>
            </View>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    stem: { position: 'absolute', start: 19, top: -10 },
    card: { minHeight: 86, flexDirection: 'row', alignItems: 'center' },
    front: { zIndex: 1 },
    fruit: { width: 86, height: 86, padding: 3 },
    glow: { boxShadow: '0px 0px 16px rgba(226,189,107,0.42)' },
    sky: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
    words: {
      flex: 1,
      minHeight: 70,
      marginStart: -14,
      paddingVertical: 12,
      paddingStart: 28,
      paddingEnd: 40,
      justifyContent: 'center',
      borderWidth: 1,
      borderTopStartRadius: 8,
      borderBottomStartRadius: 8,
      borderTopEndRadius: 26,
      borderBottomEndRadius: 26,
    },
    title: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24, color: colors.textStrong },
    quote: { fontSize: 15, lineHeight: 25, color: colors.textStrong },
    sub: { fontSize: 13, lineHeight: 20, color: colors.text },
    answers: { flexDirection: 'row', gap: 8, marginTop: 8, marginEnd: -26 },
    answer: { flex: 1 },
    fill: { flexGrow: 1, minHeight: 44, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    goldText: { fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 22, color: colors.onGold, textAlign: 'center' },
    glass: { borderWidth: 1, borderColor: 'rgba(169,181,174,0.4)', backgroundColor: 'rgba(255,255,255,0.05)' },
    glassText: { fontFamily: fonts.semibold, fontSize: 14.5, lineHeight: 22, color: colors.textStrong, textAlign: 'center' },
    foot: { marginTop: 6, fontSize: 12, lineHeight: 18, color: colors.textFaint },
    arrow: { position: 'absolute', end: 14, top: 0, bottom: 0, justifyContent: 'center' },
    close: { position: 'absolute', top: 0, end: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    cross: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(14,28,24,0.91)' },
    x: { fontSize: 13, lineHeight: 18, color: colors.textStrong },
  }),
);
