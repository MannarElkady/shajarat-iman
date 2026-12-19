import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, I18nManager, Pressable, View } from 'react-native';

import { airOf, BAKE_SCALE, backOf, bakedFile, bakeTree, lastBaked } from '@/features/rewards/bake';
import { displayScale } from '@/features/rewards/camera';
import type { TreeInput } from '@/features/rewards/history';
import { bakeKey } from '@/features/rewards/key';
import { DESIGN_WIDTH, paintScene, TREE_HEIGHT } from '@/features/rewards/paint';
import { routeFor } from '@/features/rewards/route';
import { HANDOVER_MS, HANDOVER_TAP_MS, planReplay, seenKey } from '@/features/rewards/replay';
import { ownerOf } from '@/features/rewards/skeleton';
import { getShown, markGrowthSeen, seenIds, setShown, type Shown } from '@/features/rewards/seenRepo';
import { buildTree, TREE } from '@/features/rewards/tree';
import { useMotionStore, useReducedMotion } from '@/state/motionStore';
import { LEAVE_DELAY_MS, ReplayLayer, type RoutedStep } from '@/ui/components/ReplayLayer';
import { Lights, Sway } from '@/ui/components/TreeAmbient';

/** The mockup is RTL (Fajr on the right); LTR is its mirror, like the prayer ring. */
const mirror = !I18nManager.isRTL;
const flip = mirror ? [{ scaleX: -1 }] : [];
/** The still layer covers the whole box, under the tree. */
/** After a swap of pictures in one frame, the hidden one is changed only this much later (it is surely unseen by then). */
const SWAP_GAP_MS = 50;
const LAYER = { position: 'absolute', left: 0, top: 0, width: DESIGN_WIDTH, height: TREE_HEIGHT } as const;
/** The camera pivots on the ground point: its offset from the picture's centre. */
const PIVOT = TREE.groundY - TREE_HEIGHT / 2;

/** The baked picture of this tree (null until it exists). The last one stays on screen meanwhile. */
function useBakedUri(input: TreeInput) {
  const key = useMemo(() => bakeKey(input, mirror), [input]);
  const latest = useRef(input);
  useEffect(() => {
    latest.current = input;
  }, [input]);
  const [baked, setBaked] = useState<{ key: string; uri: string } | null>(() => {
    const have = bakedFile(key);
    return have ? { key, uri: have } : null;
  });
  useEffect(() => {
    let live = true;
    // Wait a moment: while the app loads, the records arrive in several steps, and only the last tree is worth drawing.
    const timer = setTimeout(() => {
      void bakeTree(key, async () => paintScene(buildTree(latest.current, mirror), BAKE_SCALE)).then((file) => {
        if (live && file) setBaked({ key, uri: file });
      });
    }, 500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key]);
  // Only the picture of the tree as it is now counts (an older one would be taken for it).
  return baked && baked.key === key ? baked.uri : null;
}

/**
 * The living tree behind Today (F05): one baked picture of ground, roots and tree. When it has grown since
 * the last visit, the new growth plays over the previous picture (replay, design §٤٩), then the new picture fades in
 * over it while the motion fades out — it is already loaded, so nothing jumps — and the camera eases to the new zoom.
 * Blossoms and fruit can be tapped. Display only (D26). JavaScript only (Animated, expo-image): Android and iOS alike.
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
  const latestUri = useBakedUri(input);
  const reduced = useReducedMotion();
  const haptics = useMotionStore((s) => !s.reduceSwitch);

  // Where every element is on the picture (design coordinates), for the taps and the replay.
  const model = useMemo(() => buildTree(input, mirror), [input]);
  const k = TREE.unit * displayScale(model.scale);
  const places = useMemo(
    () =>
      model.elements.map((e) => ({
        id: e.id,
        kind: e.kind,
        x: TREE.cx + (e.x - TREE.cx) * k,
        y: TREE.groundY + (e.y - TREE.base) * k,
        look: e.look,
      })),
    [model, k],
  );

  const [shown, setShownState] = useState<Shown | null>(() => getShown() ?? (lastBaked() ? { uri: lastBaked() as string, scale: 0 } : null));
  const [steps, setSteps] = useState<RoutedStep[]>([]);
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  // The steady life runs only while Today is in front of a foreground app and motion is not reduced.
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
  const [camera] = useState(() => new Animated.Value(1));
  const playing = useRef(false);
  /**
   * The hand-over after a replay. The new picture, drawn at the old picture's zoom (`ratio`), loads unseen; then it
   * takes the old one's place in a single frame (`mix` 0 to 1), under the motion, which already shows what it adds
   * exactly as painted, and the motion fades out over it (`ms`). A fade between two near-identical pictures would dim
   * what is solid in both, or darken what is soft in both (the shadows, the glows). `swapped`: the main picture, unseen,
   * takes the new one too; once that has loaded it shows again as this layer goes, in one frame too (`mix` 1 to 2: the
   * same picture), and the camera eases.
   */
  const [handover, setHandover] = useState<{ uri: string; ratio: number; ms: number; swapped: boolean } | null>(null);
  const [leaving, setLeaving] = useState(0);
  const [mix] = useState(() => new Animated.Value(0));
  const cutAt = useRef(0);
  // One value hides the main picture and shows the incoming one (and back): both change in the same frame.
  const [outAndIn, inAndOut] = useMemo(
    () => [mix.interpolate({ inputRange: [0, 1, 2], outputRange: [1, 0, 1] }), mix.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 0] })],
    [mix],
  );
  const loaded = useRef(new Set<string>());

  const easeCamera = useCallback(
    (ratio: number) => {
      // The camera eases to the new zoom: the old picture's size grows into the new one.
      camera.setValue(ratio);
      Animated.timing(camera, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [camera],
  );

  const show = useCallback(
    (uri: string, from: Shown | null) => {
      const next: Shown = { uri, scale: model.scale, reveal: model.reveal };
      setShown(next);
      setShownState(next);
      setSteps([]);
      playing.current = false;
      if (from && from.scale > 0 && from.uri !== uri && !reduced) easeCamera(displayScale(from.scale) / displayScale(model.scale));
    },
    [model.scale, model.reveal, reduced, easeCamera],
  );

  useEffect(() => {
    if (!latestUri || playing.current) return;
    // Decided a tick later, outside the render.
    const timer = setTimeout(() => {
      const seen = seenIds();
      const prev = getShown();
      const plan = planReplay(places, seen);
      // The very first open, nothing new, no previous picture, or reduced motion: just show it.
      if (!prev || prev.uri === latestUri || !plan.steps.length || reduced) {
        show(latestUri, prev);
        markGrowthSeen(plan.fresh);
        return;
      }
      playing.current = true;
      setShownState(prev);
      // The motion plays over the old picture, so it is drawn at the old picture's zoom.
      const kOld = TREE.unit * displayScale(prev.scale || model.scale);
      const toScreen = (x: number, y: number): [number, number] => [TREE.cx + (x - TREE.cx) * kOld, TREE.groundY + (y - TREE.base) * kOld];
      // New wood draws out once per branch: with the first piece that grows on it.
      const grown = new Set<string>();
      setSteps(
        plan.steps.map((st) => {
          const owner = st.look && st.look.node >= 0 ? ownerOf(st.look.node) : '';
          const first = !!owner && !grown.has(owner);
          grown.add(owner);
          return { ...st, k: kOld, route: routeFor(st, toScreen, prev.reveal, model.reveal, first) };
        }),
      );
    }, 0);
    return () => clearTimeout(timer);
  }, [latestUri, places, reduced, show, model.scale, model.reveal]);

  /** The motion has ended (`fast`: the user tapped): bring the new picture in. */
  const finish = useCallback(
    (fast: boolean) => {
      if (!latestUri || handover) return;
      const prev = getShown();
      markGrowthSeen(places.map(seenKey));
      const ratio = prev && prev.scale > 0 ? displayScale(prev.scale) / displayScale(model.scale) : 1;
      loaded.current.clear();
      mix.setValue(0);
      setHandover({ uri: latestUri, ratio, ms: fast ? HANDOVER_TAP_MS : HANDOVER_MS, swapped: false });
    },
    [latestUri, places, model.scale, handover, mix],
  );

  /** Both layers of the incoming picture are ready: it takes the old one's place, then the unseen main picture takes it. */
  const onIncoming = useCallback(
    (layer: 'back' | 'tree' | 'air') => {
      if (!handover || handover.swapped) return;
      loaded.current.add(`in:${layer}`);
      if (!['in:back', 'in:tree', 'in:air'].every((l) => loaded.current.has(l)) || loaded.current.has('in:fading')) return;
      loaded.current.add('in:fading');
      mix.setValue(1);
      cutAt.current = Date.now();
      setLeaving(handover.ms);
      // The motion fades out over the new picture, then goes.
      setTimeout(() => {
        setSteps([]);
        setLeaving(0);
      }, LEAVE_DELAY_MS + handover.ms + 30);
      // A moment later (the main picture is unseen by then) it takes the new picture, at the old zoom.
      setTimeout(() => {
        const next: Shown = { uri: handover.uri, scale: model.scale, reveal: model.reveal };
        setShown(next);
        setShownState(next);
        camera.setValue(handover.ratio);
        setHandover({ ...handover, swapped: true });
      }, SWAP_GAP_MS);
    },
    [handover, mix, camera, model.scale, model.reveal],
  );

  // A picture that never reports it has loaded must not hold the tree: finish the hand-over without it.
  useEffect(() => {
    if (!handover) return;
    const timer = setTimeout(
      () => {
        if (!handover.swapped) {
          const next: Shown = { uri: handover.uri, scale: model.scale, reveal: model.reveal };
          setShown(next);
          setShownState(next);
          setSteps([]);
          setLeaving(0);
        }
        mix.setValue(2);
        setHandover(null);
        playing.current = false;
        camera.setValue(1);
      },
      handover.swapped ? 1500 : 3000,
    );
    return () => clearTimeout(timer);
  }, [handover, mix, camera, model.scale, model.reveal]);

  /** The main picture has loaded `uri` (one layer); once it shows the new picture, the hand-over layer goes. */
  const onMain = useCallback(
    (layer: 'back' | 'tree' | 'air', uri: string) => {
      if (layer === 'tree') setLoadedUri(uri);
      if (!handover?.swapped || uri !== handover.uri) return;
      loaded.current.add(`main:${layer}`);
      if (!['main:back', 'main:tree', 'main:air'].every((l) => loaded.current.has(l))) return;
      if (loaded.current.has('main:shown')) return;
      loaded.current.add('main:shown');
      mix.setValue(2);
      const { ratio, ms } = handover;
      // The camera eases once this layer and the motion (drawn at the old zoom) are gone.
      const motionLeft = cutAt.current + LEAVE_DELAY_MS + ms + 30 - Date.now();
      setTimeout(
        () => {
          setHandover(null);
          playing.current = false;
          if (ratio !== 1) easeCamera(ratio);
        },
        Math.max(SWAP_GAP_MS, motionLeft),
      );
    },
    [handover, mix, easeCamera],
  );

  // The glow and motes wait for the picture itself, so they never show over an empty ring.
  const ambient = !reduced && focused && appActive && steps.length === 0 && !handover && !!shown && loadedUri === shown.uri;
  const crown: [number, number] = [TREE.cx + (196 - TREE.cx) * k, TREE.groundY + (170 - TREE.base) * k];
  const box = {
    position: 'absolute',
    top,
    left: (width - DESIGN_WIDTH) / 2,
    width: DESIGN_WIDTH,
    height: TREE_HEIGHT,
    transform: flip,
    // Laid out in physical coordinates, like the picture and the prayer ring: in Arabic, `left` would otherwise mean
    // right and the motion, its pill halo and the taps would land mirrored.
    direction: 'ltr',
  } as const;
  const atOldZoom = [{ translateY: PIVOT }, { scale: handover?.ratio ?? 1 }, { translateY: -PIVOT }];
  return (
    <View pointerEvents="box-none" style={box}>
      {/* The incoming still layer (the glow, the soil, the roots), under the main picture: over it, it would veil the
          old crown. Drawn at the old zoom. */}
      {handover ? (
        <Animated.View pointerEvents="none" style={{ ...LAYER, opacity: inAndOut, transform: atOldZoom }}>
          <Image source={{ uri: backOf(handover.uri) }} style={LAYER} contentFit="fill" transition={0} onLoad={() => onIncoming('back')} />
        </Animated.View>
      ) : null}
      {shown ? (
        <Animated.View
          pointerEvents="none"
          style={{
            width: DESIGN_WIDTH,
            height: TREE_HEIGHT,
            // Always the animated value (0 and 2 both show it): swapping it for a plain 1 can blank the view for a frame.
            opacity: outAndIn,
            transform: [{ translateY: PIVOT }, { scale: camera }, { translateY: -PIVOT }],
          }}
        >
          {/* The still layer: the glow, the soil and the roots never move. */}
          <Image source={{ uri: backOf(shown.uri) }} style={LAYER} contentFit="fill" transition={0} onLoad={() => onMain('back', shown.uri)} />
          {/* Only the tree itself sways, about its foot on the ground (a clear picture: nothing behind it moves). */}
          <Sway active={ambient} pivot={PIVOT}>
            <Image source={{ uri: shown.uri }} style={{ width: DESIGN_WIDTH, height: TREE_HEIGHT }} contentFit="fill" transition={0} onLoad={() => onMain('tree', shown.uri)} />
          </Sway>
          {/* The motes of light in the air, over the tree: they stay still while it sways. */}
          <Image source={{ uri: airOf(shown.uri) }} style={LAYER} contentFit="fill" transition={0} onLoad={() => onMain('air', shown.uri)} />
        </Animated.View>
      ) : null}
      {handover ? (
        <Animated.View
          pointerEvents="none"
          style={{ ...LAYER, opacity: inAndOut, transform: atOldZoom }}
        >
          <Image source={{ uri: handover.uri }} style={LAYER} contentFit="fill" transition={0} onLoad={() => onIncoming('tree')} />
          <Image source={{ uri: airOf(handover.uri) }} style={LAYER} contentFit="fill" transition={0} onLoad={() => onIncoming('air')} />
        </Animated.View>
      ) : null}
      {ambient ? <Lights cx={crown[0]} cy={crown[1]} r={110 * k} /> : null}
      {steps.length ? <ReplayLayer steps={steps} haptics={haptics} leaving={leaving} onDone={() => finish(false)} /> : null}
      {steps.length && !handover ? <Pressable accessibilityRole="button" onPress={() => finish(true)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
      {onElement && !steps.length && !handover
        ? places
            .filter((e) => e.kind === 'blossom' || e.kind === 'fruit')
            .map((e) => (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityLabel={e.kind}
                onPress={() => onElement(e.id)}
                style={{
                  position: 'absolute',
                  left: e.x - 22,
                  top: e.y - 22,
                  width: 44,
                  height: 44,
                }}
              />
            ))
        : null}
    </View>
  );
});
