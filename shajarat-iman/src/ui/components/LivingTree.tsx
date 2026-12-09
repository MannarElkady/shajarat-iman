import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, I18nManager, Pressable, View } from 'react-native';

import { BAKE_SCALE, backOf, bakedFile, bakeTree, lastBaked } from '@/features/rewards/bake';
import { displayScale } from '@/features/rewards/camera';
import type { TreeInput } from '@/features/rewards/history';
import { bakeKey } from '@/features/rewards/key';
import { DESIGN_WIDTH, paintScene, TREE_HEIGHT } from '@/features/rewards/paint';
import { routeFor } from '@/features/rewards/route';
import { planReplay, seenKey } from '@/features/rewards/replay';
import { getShown, markGrowthSeen, seenIds, setShown, type Shown } from '@/features/rewards/seenRepo';
import { buildTree, TREE } from '@/features/rewards/tree';
import { useMotionStore, useReducedMotion } from '@/state/motionStore';
import { ReplayLayer, type RoutedStep } from '@/ui/components/ReplayLayer';
import { Lights, Sway } from '@/ui/components/TreeAmbient';

/** The mockup is RTL (Fajr on the right); LTR is its mirror, like the prayer ring. */
const mirror = !I18nManager.isRTL;
const flip = mirror ? [{ scaleX: -1 }] : [];
/** The still layer covers the whole box, under the tree. */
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
 * the last visit, the new growth plays over the previous picture (replay), then the camera eases to the
 * new zoom. Blossoms and fruit can be tapped. Display only (D26).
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

  const show = useCallback(
    (uri: string, from: Shown | null) => {
      const next = { uri, scale: model.scale };
      setShown(next);
      setShownState(next);
      setSteps([]);
      playing.current = false;
      // The camera eases to the new zoom: the old picture's size grows into the new one.
      if (from && from.scale > 0 && from.uri !== uri && !reduced) {
        camera.setValue(displayScale(from.scale) / displayScale(model.scale));
        Animated.timing(camera, {
          toValue: 1,
          duration: 900,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      }
    },
    [camera, model.scale, reduced],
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
      const toScreen = (x: number, y: number): [number, number] => [TREE.cx + (x - TREE.cx) * k, TREE.groundY + (y - TREE.base) * k];
      setSteps(plan.steps.map((st) => ({ ...st, route: routeFor(st, toScreen) })));
    }, 0);
    return () => clearTimeout(timer);
  }, [latestUri, places, reduced, show, k]);

  const finish = useCallback(() => {
    if (!latestUri) return;
    const prev = getShown();
    markGrowthSeen(places.map(seenKey));
    show(latestUri, prev);
  }, [latestUri, places, show]);

  // The glow and motes wait for the picture itself, so they never show over an empty ring.
  const ambient = !reduced && focused && appActive && steps.length === 0 && !!shown && loadedUri === shown.uri;
  const crown: [number, number] = [TREE.cx + (196 - TREE.cx) * k, TREE.groundY + (170 - TREE.base) * k];
  const box = {
    position: 'absolute',
    top,
    left: (width - DESIGN_WIDTH) / 2,
    width: DESIGN_WIDTH,
    height: TREE_HEIGHT,
    transform: flip,
  } as const;
  return (
    <View pointerEvents="box-none" style={box}>
      {shown ? (
        <Animated.View
          pointerEvents="none"
          style={{
            width: DESIGN_WIDTH,
            height: TREE_HEIGHT,
            transform: [{ translateY: PIVOT }, { scale: camera }, { translateY: -PIVOT }],
          }}
        >
          {/* The still layer: the glow, the soil and the roots never move. */}
          <Image source={{ uri: backOf(shown.uri) }} style={LAYER} contentFit="fill" transition={0} />
          {/* Only the tree itself sways, about its foot on the ground (a clear picture: nothing behind it moves). */}
          <Sway active={ambient} pivot={PIVOT}>
            <Image source={{ uri: shown.uri }} style={{ width: DESIGN_WIDTH, height: TREE_HEIGHT }} contentFit="fill" transition={reduced ? 0 : 150} onLoad={() => setLoadedUri(shown.uri)} />
          </Sway>
        </Animated.View>
      ) : null}
      {ambient ? <Lights cx={crown[0]} cy={crown[1]} r={110 * k} /> : null}
      {steps.length ? <ReplayLayer steps={steps} haptics={haptics} onDone={finish} /> : null}
      {steps.length ? <Pressable accessibilityRole="button" onPress={finish} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
      {onElement && !steps.length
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
