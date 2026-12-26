/**
 * «ما ينتظرك» (design «ما ينتظرك»): the arch the tab bar grows with the number waiting; swiping it up (or tapping it)
 * raises a drawer from under the roots that follows the finger. Inside: the most important card large, the others as
 * rows, then today's pop-ups as tiles. A swipe down, a tap outside or Back closes it.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, I18nManager, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useReducedMotion } from '@/state/motionStore';
import { AppText } from '@/ui/components/AppText';
import { ForwardIcon } from '@/ui/components/Icons';
import { Branch } from '@/ui/components/prayerCard/Branch';
import { PICTURES, type TodayAction } from '@/ui/components/TodayCard';
import { useTodaySides } from '@/ui/components/todayLayout';
import { colors, fonts, getScheme, lc, makeStyles } from '@/ui/theme';
import { AppMark } from '@/ui/illustrations/AppMark';

import { centerProgress, type CenterCard, type CenterContent, type CenterTile } from './store';

/** The pointed arch of the handle and the wide one along the top of the drawer. */
const CREST = 'M0 40V34C0 20 12 14 34 14H138C166 14 180 11 195 1C210 11 224 14 252 14H356C378 14 390 20 390 34V40';

const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
const clamp = (v: number) => {
  'worklet';
  return Math.min(1, Math.max(0, v));
};

/**
 * The drag that opens or closes the drawer, shared by the handle, the drawer's header and Today's own swipe up.
 * `ready` false (a page not yet at its end) leaves the drag alone.
 */
export function useCenterPan({
  height,
  onSettled,
  ready,
  simultaneousWith,
}: {
  height: number;
  onSettled?: (open: boolean) => void;
  ready?: SharedValue<boolean>;
  simultaneousWith?: NonNullable<Parameters<typeof usePanGesture>[0]>['simultaneousWith'];
}) {
  const reduce = useReducedMotion();
  const from = useSharedValue(0);
  const on = useSharedValue(false);
  return usePanGesture({
    activeOffsetY: [-16, 16],
    failOffsetX: [-28, 28],
    simultaneousWith,
    onActivate: () => {
      'worklet';
      on.set(ready ? ready.get() : true);
      from.set(centerProgress.get());
    },
    onUpdate: (e) => {
      'worklet';
      if (on.get()) centerProgress.set(clamp(from.get() - e.translationY / (height * 0.7)));
    },
    onDeactivate: (e) => {
      'worklet';
      if (!on.get()) return;
      const moved = centerProgress.get() - from.get();
      const open = Math.abs(e.velocityY) > 600 ? e.velocityY < 0 : Math.abs(moved) > 0.12 ? moved > 0 : from.get() > 0.5;
      centerProgress.set(withTiming(open ? 1 : 0, { duration: reduce ? 0 : 320, easing: EASE }));
      if (onSettled) scheduleOnRN(onSettled, open);
    },
  });
}

function Picture({ name, size = 30, color }: { name: keyof typeof PICTURES; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <Path d={PICTURES[name]} />
    </Svg>
  );
}

function Button({ action, gold, run }: { action: TodayAction; gold?: boolean; run: (a: TodayAction) => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={action.a11y} onPress={() => run(action)} style={styles.button}>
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

function Remove({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.remove}>
      <AppText style={styles.x}>✕</AppText>
    </Pressable>
  );
}

/** `compact`: sideways, where the screen is short, the picture above the title is left out. */
function Hero({ card, run, compact }: { card: CenterCard; run: (a: TodayAction) => void; compact: boolean }) {
  const { t } = useTranslation();
  const acts = card.acts ?? (card.one ? [card.one] : card.onPress ? [{ label: t('center.open'), onPress: card.onPress, opens: true }] : []);
  return (
    <View style={[styles.hero, card.rose && styles.heroRose]}>
      {compact ? null : (
        <View style={[styles.halo, card.rose && styles.haloRose]}>
          <Picture name={card.picture} color={lc(card.rose ? '#F4B6A8' : '#F0CF85')} />
        </View>
      )}
      <AppText style={styles.heroTitle}>{card.title}</AppText>
      {card.sub ? <AppText style={styles.sub}>{card.sub}</AppText> : null}
      {acts.length ? (
        <View style={styles.acts}>
          {acts.map((a, i) => (
            <Button key={a.label} action={a} gold={i === 0} run={run} />
          ))}
        </View>
      ) : null}
      {card.foot ? <AppText style={styles.foot}>{card.foot}</AppText> : null}
      {card.onClose ? <Remove onPress={card.onClose} label={card.closeLabel ?? t('common.close')} /> : null}
    </View>
  );
}

/** The sky behind the sun, one for each scheme (`toLight` would turn a sky into ink). */
const SKY = { night: ['#2D3B45', '#4D4230'], light: ['#F3DDB0', '#F9EBCB'] } as const;

/** A sun behind a hill: low for the morning, high for Duha, setting for the evening and the night. */
function Sun({ cy }: { cy: number }) {
  const sun = lc('#F0CF85');
  return (
    <View style={styles.sun} pointerEvents="none">
      {/* The sun keeps its size; only the hill stretches to the tile's width. */}
      <Svg width="100%" height={70} viewBox="0 0 170 80" preserveAspectRatio="xMidYMax meet">
        <Circle cx={85} cy={cy} r={42} fill={sun} opacity={0.13} />
        <Circle cx={85} cy={cy} r={29} fill={sun} opacity={0.2} />
        <Circle cx={85} cy={cy} r={17} fill={sun} opacity={0.92} />
      </Svg>
      <Svg width="100%" height={70} viewBox="0 0 170 80" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
        <Path d="M0 80C40 66 70 74 100 70S150 62 170 70V80Z" fill={colors.drawer} />
      </Svg>
    </View>
  );
}

function Tile({ tile, run }: { tile: CenterTile; run: (open: () => void) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.tile}>
      <Pressable accessibilityRole="button" onPress={() => run(tile.onOpen)} style={[styles.tileBody, !tile.text && styles.tileSunny]}>
        {tile.text ? null : <LinearGradient colors={SKY[getScheme() === 'light' ? 'light' : 'night']} style={styles.sky} />}
        {tile.text ? null : <Sun cy={tile.key === 'sunnah_duha' ? 42 : 72} />}
        <AppText style={[styles.tileTitle, tile.text ? styles.tileTitleGold : null]}>{tile.title}</AppText>
        {tile.text ? (
          <AppText style={styles.hadith} numberOfLines={4}>
            {tile.text}
          </AppText>
        ) : null}
        {tile.sub ? <AppText style={styles.sub2}>{tile.sub}</AppText> : null}
      </Pressable>
      <Remove onPress={tile.onRemove} label={t('center.remove')} />
    </View>
  );
}

export function CenterDrawer({ cards, tiles }: CenterContent) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { side, column, edge } = useTodaySides();
  const { language, digits } = useAppStore();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  // The row the person tapped: it takes the large card's place.
  const [picked, setPicked] = useState<string | null>(null);
  const panelH = useSharedValue(height);
  const [bodyH, setBodyH] = useState({ view: 0, content: 0 });
  const settle = (to: boolean) => {
    centerProgress.set(withTiming(to ? 1 : 0, { duration: reduce ? 0 : 420, easing: EASE }));
    setOpen(to);
  };
  const handlePan = useCenterPan({ height, onSettled: setOpen });
  const headPan = useCenterPan({ height, onSettled: setOpen });
  const bodyPan = useCenterPan({ height, onSettled: setOpen });

  // Today's own swipe up moves the same value: the drawer learns it is open.
  useAnimatedReaction(
    () => centerProgress.get(),
    (v, before) => {
      if (v !== before && (v === 1 || v === 0)) scheduleOnRN(setOpen, v === 1);
    },
  );
  // Leaving Today closes it.
  useEffect(() => () => centerProgress.set(0), []);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      settle(false);
      return true;
    });
    return () => sub.remove();
  });

  const top = cards.find((c) => c.key === picked) ?? cards[0];
  const rows = cards.filter((c) => c !== top);
  const count = cards.length + tiles.length;
  /** Another page or sheet opens over Today: the drawer closes first. */
  const leave = (go: () => void) => {
    settle(false);
    go();
  };
  const run = (a: TodayAction) => (a.opens ? leave(a.onPress) : a.onPress());

  const dim = useAnimatedStyle(() => ({ opacity: centerProgress.get() }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - centerProgress.get()) * (panelH.get() + 40) }] }));
  const handle = useAnimatedStyle(() => ({ opacity: clamp(1 - centerProgress.get() * 2) }));

  // A drawer too tall for the screen scrolls, and only its header drags it.
  const scrolls = bodyH.content > bodyH.view + 1;
  const body = (
    <ScrollView
      style={styles.scroll}
      scrollEnabled={scrolls}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      bounces={false}
      contentContainerStyle={styles.list}
      onLayout={(e) => {
        const view = e.nativeEvent.layout.height;
        setBodyH((h) => ({ ...h, view }));
      }}
      onContentSizeChange={(_, content) => setBodyH((h) => ({ ...h, content }))}
    >
      {top ? <Hero card={top} run={run} compact={side} /> : null}
      {rows.length ? (
        <View style={styles.rows}>
          {rows.map((c, i) => (
            <Pressable
              key={c.key}
              accessibilityRole="button"
              onPress={() => (c.open ? leave(c.open) : setPicked(c.key))}
              style={[styles.row, i > 0 && styles.rowLine]}
            >
              <View style={styles.rowPicture}>
                <Picture name={c.picture} size={20} color={lc('#F0CF85')} />
              </View>
              <View style={styles.words}>
                <AppText style={styles.rowTitle}>{c.title}</AppText>
                {c.sub ? <AppText style={styles.sub2}>{c.sub}</AppText> : null}
              </View>
              <ForwardIcon color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {tiles.length ? (
        <>
          <AppText style={styles.label}>{t('center.today')}</AppText>
          <View style={styles.tiles}>
            {tiles.map((tile) => (
              <Tile key={tile.key} tile={tile} run={leave} />
            ))}
          </View>
        </>
      ) : null}
      {!count ? (
        <View style={styles.empty}>
          <AppMark size={76} />
          <AppText style={styles.rowTitle}>{t('center.empty')}</AppText>
        </View>
      ) : null}
    </ScrollView>
  );

  // Sideways the drawer covers only the column of cards; the tree stays in view.
  const across = side ? { end: 0, width: column + edge * 2 } : { start: 0, end: 0 };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <GestureDetector gesture={handlePan}>
        <Animated.View style={[styles.handleRow, across, { bottom: insets.bottom + (side ? 65 : 71) }, handle]} pointerEvents={open ? 'none' : 'box-none'}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={count ? `${t('center.title')} · ${localizeDigits(count, digits)}` : t('center.title')}
            onPress={() => settle(true)}
            style={[styles.handle, !count && styles.handleEmpty]}
          >
            <View style={styles.line} />
            {count ? (
              <View style={styles.badgeRow}>
                <View style={styles.badge}>
                  <AppText style={styles.badgeText}>{localizeDigits(count, digits)}</AppText>
                </View>
                <AppText style={styles.waiting}>{t('center.waiting')}</AppText>
              </View>
            ) : null}
          </Pressable>
        </Animated.View>
      </GestureDetector>

      <Animated.View style={[StyleSheet.absoluteFill, side ? null : styles.dim, dim]} pointerEvents={open ? 'auto' : 'none'}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={() => settle(false)} style={StyleSheet.absoluteFill} />
      </Animated.View>

      <Animated.View
        style={[styles.panel, across, { maxHeight: height - insets.top - (side ? 8 : 84) }, slide]}
        pointerEvents={open ? 'box-none' : 'none'}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? 'yes' : 'no-hide-descendants'}
        onLayout={(e) => {
          panelH.set(e.nativeEvent.layout.height);
        }}
      >
        <GestureDetector gesture={headPan}>
          <View>
            <Svg width="100%" height={side ? 32 : 40} viewBox="0 0 390 40" preserveAspectRatio="none" style={styles.crest}>
              <Path d={CREST} fill={colors.drawer} stroke={lc('#B99A5B')} strokeWidth={1.3} vectorEffect="non-scaling-stroke" />
            </Svg>
            <View style={[styles.head, side && styles.headSide]}>
              <View style={[styles.art, side && styles.artSide, I18nManager.isRTL && styles.mirror]} pointerEvents="none">
                <Branch height={side ? 72 : 118} fit="meet" />
              </View>
              <LinearGradient
                colors={[colors.drawer, colors.drawer, colors.drawerClear]}
                locations={[0, 0.34, 0.7]}
                start={{ x: language === 'ar' ? 1 : 0, y: 0 }}
                end={{ x: language === 'ar' ? 0 : 1, y: 0 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              />
              <AppText style={styles.title}>{t('center.title')}</AppText>
            </View>
          </View>
        </GestureDetector>
        <View style={[styles.body, { paddingBottom: (side ? 14 : 24) + insets.bottom }]}>
          {scrolls ? body : <GestureDetector gesture={bodyPan}>{body}</GestureDetector>}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    dim: { backgroundColor: 'rgba(4,10,8,0.55)' },
    handleRow: { position: 'absolute', alignItems: 'center' },
    // Inside the arch the tab bar draws: the grip, then the number.
    handle: { width: 190, height: 40, alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
    handleEmpty: { paddingBottom: 12 },
    badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    badge: {
      minWidth: 20,
      height: 20,
      paddingHorizontal: 5,
      borderRadius: 10,
      backgroundColor: colors.goldLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 18, color: colors.onGold },
    waiting: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 20, color: colors.gold },
    line: { width: 34, height: 3, borderRadius: 2, backgroundColor: 'rgba(240,207,133,0.6)' },
    panel: { position: 'absolute', bottom: 0 },
    crest: { marginBottom: -1 },
    head: { backgroundColor: colors.drawer, minHeight: 94, justifyContent: 'center', paddingHorizontal: 22 },
    headSide: { minHeight: 56 },
    // The whole branch, its top reaching into the arch (design «ما ينتظرك»).
    art: { position: 'absolute', top: -24, left: 0, right: 0 },
    artSide: { top: -16 },
    mirror: { transform: [{ scaleX: -1 }] },
    title: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 32, color: colors.textStrong },
    body: { flexShrink: 1, backgroundColor: colors.drawer, paddingHorizontal: 18, marginTop: -1 },
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
    hero: {
      alignItems: 'center',
      gap: 6,
      padding: 16,
      borderRadius: 26,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.6)',
      backgroundColor: 'rgba(40,49,31,0.96)',
    },
    heroRose: { borderColor: 'rgba(244,182,168,0.75)', backgroundColor: 'rgba(70,40,38,0.75)' },
    halo: {
      width: 60,
      height: 60,
      borderRadius: 30,
      marginBottom: 6,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(226,189,107,0.16)',
      borderWidth: 6,
      borderColor: 'rgba(226,189,107,0.08)',
    },
    haloRose: { backgroundColor: 'rgba(244,182,168,0.18)', borderColor: 'rgba(244,182,168,0.08)' },
    heroTitle: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 27, color: colors.textStrong, textAlign: 'center' },
    sub: { fontSize: 13, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
    foot: { fontSize: 12, lineHeight: 18, color: colors.textFaint, textAlign: 'center' },
    acts: { alignSelf: 'stretch', flexDirection: 'row', gap: 8, marginTop: 6 },
    button: { flex: 1 },
    fill: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
    goldText: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24, color: colors.onGold, textAlign: 'center' },
    glass: { borderWidth: 1, borderColor: 'rgba(169,181,174,0.4)', backgroundColor: 'rgba(255,255,255,0.05)' },
    glassText: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24, color: colors.textStrong, textAlign: 'center' },
    remove: { position: 'absolute', top: 2, end: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    x: { fontSize: 15, color: colors.textMuted },
    rows: { borderRadius: 24, borderWidth: 1, borderColor: 'rgba(169,181,174,0.3)', backgroundColor: 'rgba(18,34,28,0.95)', overflow: 'hidden' },
    row: { minHeight: 60, paddingVertical: 9, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
    rowLine: { borderTopWidth: 1, borderTopColor: 'rgba(169,181,174,0.2)' },
    rowPicture: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(226,189,107,0.16)' },
    words: { flex: 1 },
    rowTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23, color: colors.text },
    sub2: { fontSize: 13, lineHeight: 20, color: colors.textMuted },
    label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 20, color: colors.textMuted, marginHorizontal: 6, marginBottom: -4 },
    tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    tile: { flexGrow: 1, flexBasis: '45%' },
    tileBody: {
      flexGrow: 1,
      minHeight: 132,
      padding: 14,
      gap: 2,
      justifyContent: 'flex-end',
      borderRadius: 24,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.3)',
      backgroundColor: 'rgba(18,34,28,0.95)',
      overflow: 'hidden',
    },
    tileSunny: { paddingTop: 70, backgroundColor: colors.drawer },
    sky: { position: 'absolute', top: 0, left: 0, right: 0, height: 66 },
    sun: { position: 'absolute', top: 0, left: 0, right: 0 },
    tileTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23, color: colors.text },
    tileTitleGold: { color: colors.gold, paddingEnd: 28 },
    hadith: { flexGrow: 1, fontSize: 16, lineHeight: 27, color: colors.textStrong },
    empty: { alignItems: 'center', gap: 10, paddingTop: 6, paddingBottom: 26 },
  }),
);
