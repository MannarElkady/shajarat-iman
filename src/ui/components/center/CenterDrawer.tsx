/**
 * «ما ينتظرك» (design «ما ينتظرك»): the arch the tab bar grows with the number waiting; swiping it up (or tapping it)
 * raises a drawer from under the roots that follows the finger. Inside, every card hangs on a stem that comes down from
 * the branch (`FruitCard`). A swipe down, a tap outside or Back closes it.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, I18nManager, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useReducedMotion } from '@/state/motionStore';
import { AppText } from '@/ui/components/AppText';
import { Branch } from '@/ui/components/prayerCard/Branch';
import type { TodayAction } from '@/ui/components/TodayCard';
import { useTodaySides } from '@/ui/components/todayLayout';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';
import { AppMark } from '@/ui/illustrations/AppMark';

import { FruitCard, Stem } from './FruitCard';
import { centerProgress, type CenterContent } from './store';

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

export function CenterDrawer({ cards }: CenterContent) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { side, column, edge } = useTodaySides();
  const { language, digits } = useAppStore();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  // The stem is drawn as long as the list, in steps so it is not redrawn for every line.
  const [stemH, setStemH] = useState(0);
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

  const count = cards.length;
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
      {count ? (
        <View style={styles.fruits} onLayout={(e) => setStemH(Math.round(e.nativeEvent.layout.height / 10) * 10)}>
          {stemH ? <Stem height={stemH} /> : null}
          {cards.map((c) => (
            <FruitCard key={c.kind} card={c} run={run} open={leave} />
          ))}
        </View>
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
    fruits: { gap: 12, paddingStart: 6, paddingTop: 2 },
    rowTitle: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 23, color: colors.text },
    empty: { alignItems: 'center', gap: 10, paddingTop: 6, paddingBottom: 26 },
  }),
);
