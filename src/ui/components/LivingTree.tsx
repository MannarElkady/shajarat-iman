import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, I18nManager, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Skia, type SkPicture } from 'react-native-skia';

import { getSetting, setSetting } from '@/db/settingsRepo';
import { isFriday } from '@/features/prayer/jumuah';
import type { Prayer } from '@/features/prayer/types';
import { airOf, BAKE_SCALE, backOf, bakeTree, lastBaked } from '@/features/rewards/bake';
import type { TreeInput } from '@/features/rewards/history';
import { bakeKey } from '@/features/rewards/key';
import { planActs, prepareAct, type Prep, type Queued } from '@/features/rewards/living/acts';
import { captionAt, playEnd, type Caption } from '@/features/rewards/living/captions';
import { ACT, BEAT, seg } from '@/features/rewards/living/motion';
import { toDesign } from '@/features/rewards/living/space';
import { buildLiving, type LivingModel } from '@/features/rewards/living/tree';
import { DESIGN_WIDTH, paintScene, TREE_HEIGHT } from '@/features/rewards/paint';
import { getShown, markGrowthSeen, seenIds, setShown } from '@/features/rewards/seenRepo';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useMotionStore, useReducedMotion } from '@/state/motionStore';
import { disposeScene } from '@/ui/components/living/bake';
import { frameOf, momentAt, recordMarks, type Frame } from '@/ui/components/living/marks';
import { makeStage, TreeCanvas, useTreeClock, type Moving, type Stage } from '@/ui/components/living/TreeCanvas';
import { fonts, getScheme } from '@/ui/theme';

/** The mockup is RTL (Fajr on the right); LTR is its mirror, like the prayer ring. */
const mirror = !I18nManager.isRTL;
const flip = mirror ? [{ scaleX: -1 }] : [];
const LAYER = { position: 'absolute', left: 0, top: 0, width: DESIGN_WIDTH, height: TREE_HEIGHT } as const;
/** Where the caption's line starts: just above the ground. */
const CAPTION_TOP = 478;
/** While the app loads, the records arrive in several steps: only the last tree is worth making. */
const SETTLE_MS = 350;
/** A tree that changed without a motion of its own fades in. */
const SOFT_MS = 400;

/** What is playing: the deeds, worked out once, and the tree they end on. */
type Play = { queue: Queued[]; azkar: Queued[]; more: number; fresh: string[]; preps: [Queued, Prep][]; rest: Stage; frame: Frame; end: number; crossfade: boolean };
type View_ = { stage: Stage; under: Stage | null; play: Play | null };

const emptyPicture = () => {
  const r = Skia.PictureRecorder();
  r.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return r.finishRecordingAsPicture();
};

/** Painting the still picture holds JavaScript for a while: it waits until the tree has stood quietly this long. */
const STILL_AFTER_MS = 2500;

/** Keeps the still picture (used by the other screens, and here while the tree is made) up to date. */
function keepStill(key: string, model: LivingModel) {
  void bakeTree(key, () => paintScene(model, BAKE_SCALE)).then((uri) => {
    if (uri) setShown({ uri, scale: model.scale });
  });
}

/**
 * The living tree behind Today (F05, design «حركة شجرة الإيمان»): a canvas whose branches and leaves move. When a deed
 * is new, its own motion plays on the tree with a line saying what grew; a tap ends it. It moves only while Today is in
 * front of an active app, and not at all when motion is reduced. Blossoms, fruit and lit roots can be tapped. Display
 * only (D26).
 */
export const LivingTree = memo(function LivingTree({
  input,
  width,
  top,
  onElement,
}: {
  input: TreeInput;
  width: number;
  top: number;
  onElement?: (id: string) => void;
}) {
  const { t } = useTranslation();
  const digits = useAppStore((s) => s.digits);
  const reduced = useReducedMotion();
  const screen = useWindowDimensions().width;
  const bleed = Math.max(0, Math.ceil((screen - DESIGN_WIDTH) / 2));
  const haptics = useMotionStore((s) => !s.reduceSwitch);

  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => setAppActive(st === 'active'));
    return () => sub.remove();
  }, []);
  const visible = focused && appActive;

  const clock = useTreeClock(visible && !reduced);
  const lean = useSharedValue<Moving['lean']['value']>(null);
  const poses = useSharedValue<Moving['poses']['value']>({});
  const moving = useMemo(() => ({ lean, poses }), [lean, poses]);
  const fade = useSharedValue(1);
  const act = useSharedValue<SkPicture>(useMemo(emptyPicture, []));
  const captionA = useSharedValue(0);
  const appear = useSharedValue(0);
  const [caption, setCaption] = useState<Omit<Caption, 'a'> | null>(null);

  const [view, setView] = useState<View_ | null>(null);
  const viewRef = useRef<View_ | null>(null);
  /** The key of the tree on screen (or playing towards it). */
  const made = useRef<string | null>(null);
  const put = useCallback((next: View_ | null) => {
    viewRef.current = next;
    setView(next);
  }, []);

  // Pictures nothing shows any more go back to the phone, a moment later (the last frame may still be drawing them).
  const held = useRef(new Set<Stage>());
  useEffect(() => {
    const now = new Set([view?.stage, view?.under, view?.play?.rest].filter((s): s is Stage => !!s));
    const gone = [...held.current].filter((s) => !now.has(s));
    held.current = now;
    if (gone.length) setTimeout(() => gone.forEach((s) => disposeScene(s.scene)), 500);
  }, [view]);

  /** Ends what is playing: the finished tree takes its place. `fast` (a tap): it fades in over the motion. */
  const finish = useCallback(
    (fast: boolean) => {
      const v = viewRef.current;
      if (!v?.play) return;
      markGrowthSeen(v.play.fresh);
      lean.value = null;
      poses.value = {};
      act.value = emptyPicture();
      captionA.value = 0;
      setCaption(null);
      if (fast) {
        fade.value = 0;
        fade.value = withTiming(1, { duration: ACT.TAP_FADE });
        put({ stage: v.play.rest, under: v.stage, play: null });
      } else put({ stage: v.play.rest, under: null, play: null });
    },
    [act, captionA, fade, lean, poses, put],
  );

  const key = useMemo(() => bakeKey(input, mirror), [input]);
  const playing = !!view?.play;
  useEffect(() => {
    // Made only while it can be seen: a deed done on another screen plays on the way back. A deed that arrives while
    // another plays (a fruit a prayer has just earned) waits its turn: nothing is cut short.
    if (!visible || playing || made.current === key) return;
    const timer = setTimeout(() => {
      try {
        const model = buildLiving(input);
        const seen = seenIds();
        // The first time this tree is drawn on a phone, nothing is news: it would all play at once.
        const first = !getSetting('treeLiving', false);
        const plan = planActs(model.elements, seen);
        const rest = makeStage(model);
        const before = viewRef.current?.stage ?? null;
        made.current = key;
        if (first || reduced || (!plan.queue.length && !plan.azkar.length)) {
          markGrowthSeen(plan.fresh);
          if (first) setSetting('treeLiving', true);
          fade.value = before && !reduced ? 0 : 1;
          fade.value = withTiming(1, { duration: reduced ? 0 : SOFT_MS });
          put({ stage: rest, under: reduced ? null : before, play: null });
          return;
        }
        const grown = makeStage(buildLiving(input, plan.hide));
        const all = [...plan.queue, ...plan.azkar];
        const play: Play = {
          ...plan,
          preps: all.map((q) => [q, prepareAct(model, q.el, rest.scene.z)]),
          rest,
          frame: frameOf(model, rest.scene.z, getScheme() === 'light'),
          end: playEnd(plan),
          crossfade: !!before,
        };
        fade.value = before ? 0 : 1;
        put({ stage: grown, under: before, play });
      } catch {
        // No surface to draw on (no memory, or no GPU): the last picture stays.
      }
    }, viewRef.current ? SETTLE_MS : 0);
    return () => clearTimeout(timer);
  }, [key, visible, playing, input, reduced, fade, put]);

  // Leaving Today in the middle: the deeds are not marked as seen, and play again on the way back.
  useEffect(() => {
    const v = viewRef.current;
    if (visible || !v?.play) return;
    made.current = null;
    lean.value = null;
    poses.value = {};
    act.value = emptyPicture();
    const timer = setTimeout(() => {
      setCaption(null);
      put({ stage: v.stage, under: null, play: null });
    }, 0);
    return () => clearTimeout(timer);
  }, [visible, act, lean, poses, put]);

  // The still picture follows the tree once nothing is playing on it.
  useEffect(() => {
    if (!view || view.play || !visible || !made.current) return;
    const key = made.current;
    const timer = setTimeout(() => keepStill(key, view.stage.model), STILL_AFTER_MS);
    return () => clearTimeout(timer);
  }, [view, visible]);

  // The play itself.
  const play = view?.play ?? null;
  useEffect(() => {
    if (!play) return;
    let frame = 0;
    let began: number | null = null;
    let under = play.crossfade;
    let said = '';
    const felt = new Set<string>();
    const tick = (now: number) => {
      began ??= now;
      const ms = now - began;
      if (ms >= play.end) return finish(false);
      fade.value = under ? seg(ms, 150, 1300) : 1;
      if (under && ms > 1300) {
        under = false;
        const v = viewRef.current;
        if (v) put({ ...v, under: null });
      }
      const moment = momentAt(play.preps, play.frame, ms);
      lean.value = moment.lean && { owner: moment.lean.owner, deg: moment.lean.deg };
      poses.value = Object.fromEntries([...moment.poses].map(([k, v]) => [k, [v.dip, v.swell]]));
      act.value = recordMarks(play.frame, moment, clock.value / 1000);
      const line = captionAt(play, ms);
      captionA.value = line?.a ?? 0;
      const name = line ? `${line.key}|${line.prayer}|${line.sunnah}|${line.juz}|${line.more}` : '';
      if (name !== said) {
        said = name;
        setCaption(line);
      }
      // A light tap as each deed settles.
      for (const [q] of play.preps) {
        if (haptics && !felt.has(q.el.id) && ms >= q.startMs + ACT.MS * BEAT.GROW) {
          felt.add(q.el.id);
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [play, act, captionA, clock, fade, finish, haptics, lean, poses, put]);

  // The canvas fades in over the last picture the first time.
  const [appeared, setAppeared] = useState(false);
  const shownOnce = !!view;
  useEffect(() => {
    if (!shownOnce) return;
    appear.value = withTiming(1, { duration: reduced ? 0 : ACT.OPEN_FADE });
    const timer = setTimeout(() => setAppeared(true), reduced ? 50 : ACT.OPEN_FADE + 100);
    return () => clearTimeout(timer);
  }, [shownOnce, reduced, appear]);
  const appearStyle = useAnimatedStyle(() => ({ opacity: appear.value }));
  const captionStyle = useAnimatedStyle(() => ({ opacity: captionA.value }));
  const [last] = useState(() => getShown()?.uri ?? lastBaked());

  // Where blossoms, fruit and lit roots are, for the taps.
  const places = useMemo(() => {
    const stage = view?.stage;
    if (!stage || view?.play) return [];
    const z = stage.scene.z;
    return stage.model.elements
      .filter((e) => e.kind === 'blossom' || e.kind === 'fruit' || e.kind === 'juz')
      .map((e) => {
        // A juz is already in the picture's own space.
        const [x, y] = e.kind === 'juz' ? [e.x, e.y] : toDesign(e.x, e.y);
        return { id: e.id, x: 195 + (x - 195) * z, y: 519 + (y - 519) * z };
      });
  }, [view]);

  const line = useMemo(() => {
    if (!caption) return '';
    const prayer = (p: Prayer) => {
      // The leaf of a Friday's noon prayer is Jumu'ah's.
      const date = play?.preps.find(([q]) => q.el.id.endsWith(`:${p}`))?.[0].el.id.split(':')[1];
      return t(p === 'dhuhr' && date && isFriday(date) ? 'prayers.jumuah' : `prayers.${p}`);
    };
    const text = t(`tree.act.${caption.key}`, {
      prayer: caption.prayer ? prayer(caption.prayer) : '',
      sunnah: caption.sunnah ? t(`sunnah.line.${caption.sunnah}`) : '',
      n: localizeDigits(caption.juz ?? 0, digits),
    });
    return caption.more ? `${text} · +${localizeDigits(caption.more, digits)}` : text;
  }, [caption, play, t, digits]);

  const box = {
    position: 'absolute',
    top,
    left: (width - DESIGN_WIDTH) / 2,
    width: DESIGN_WIDTH,
    height: TREE_HEIGHT,
    transform: flip,
    // Laid out in physical coordinates, like the picture and the prayer ring: in Arabic, `left` would otherwise mean
    // right and the taps would land mirrored.
    direction: 'ltr',
  } as const;
  const dawn = getScheme() === 'light';
  return (
    <>
      <View pointerEvents="box-none" style={box}>
        {/* The last still picture, until the living one has faded in. */}
        {last && !appeared ? (
          <View pointerEvents="none" style={LAYER}>
            <Image source={{ uri: backOf(last) }} style={LAYER} contentFit="fill" transition={0} />
            <Image source={{ uri: last }} style={LAYER} contentFit="fill" transition={0} />
            <Image source={{ uri: airOf(last) }} style={LAYER} contentFit="fill" transition={0} />
          </View>
        ) : null}
        {view ? (
          <Animated.View pointerEvents="none" style={[LAYER, appearStyle]}>
            <TreeCanvas stage={view.stage} under={view.under} fade={fade} clock={clock} moving={moving} act={view.play ? act : null} lights={!reduced} width={DESIGN_WIDTH} bleed={bleed} />
          </Animated.View>
        ) : null}
        {view?.play ? <Pressable accessibilityRole="button" accessibilityLabel={line} onPress={() => finish(true)} style={LAYER} /> : null}
        {onElement
          ? places.map((e) => (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityLabel={e.id}
                onPress={() => onElement(e.id)}
                style={{ position: 'absolute', left: e.x - 22, top: e.y - 22, width: 44, height: 44 }}
              />
            ))
          : null}
      </View>
      {/* Outside the mirrored box, so its words read the right way; React Native text, so Arabic is shaped. */}
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', top: top + CAPTION_TOP, left: (width - DESIGN_WIDTH) / 2, width: DESIGN_WIDTH, alignItems: 'center' }, captionStyle]}
      >
        {line ? (
          <View style={{ borderRadius: 14, paddingHorizontal: 12, paddingVertical: 3, backgroundColor: dawn ? 'rgba(255,253,247,0.9)' : 'rgba(12,24,20,0.78)' }}>
            <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.semibold, fontSize: 14, lineHeight: 22, color: dawn ? '#6B4A10' : '#F0CF85' }}>
              {line}
            </Text>
          </View>
        ) : null}
      </Animated.View>
    </>
  );
});
