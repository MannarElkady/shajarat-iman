import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { alignment, compassIndex, kaabaDistanceKm, qiblaBearing, smoothHeading, turnTo } from '@/features/qibla/bearing';
import { screenTurn } from '@/features/qibla/screenTurn';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useMotionStore } from '@/state/motionStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { useSideways } from '@/ui/components/prayerCard/CardFrame';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

const SIZE = 280;
const R = 120;

/** The dial: ticks, N/E/S/W, and the Kaaba on its rim at the qibla bearing. It is drawn once and only rotated. */
function Dial({ bearing, aligned, letters }: { bearing: number; aligned: boolean; letters: [string, string, string, string] }) {
  const ticks = [];
  for (let a = 0; a < 360; a += 10) {
    const major = a % 90 === 0;
    ticks.push(<Line key={a} x1={0} y1={-R + 2} x2={0} y2={-R + (major ? 16 : a % 30 === 0 ? 11 : 6)} stroke={major ? lc('#F6F3EA') : lc('#5B6B64')} strokeWidth={major ? 2 : 1} rotation={a} originX={0} originY={0} />);
  }
  const names: [number, string, string][] = [
    [0, letters[0], '#E9A27A'],
    [90, letters[1], '#C3CEC8'],
    [180, letters[2], '#C3CEC8'],
    [270, letters[3], '#C3CEC8'],
  ];
  return (
    <Svg width={SIZE} height={SIZE} viewBox="-140 -140 280 280">
      {aligned ? <Circle r={R + 12} fill="none" stroke={lc('#F0CF85')} strokeOpacity={0.4} strokeWidth={10} /> : null}
      <Circle r={R + 4} fill={lc('#10211B')} stroke={lc('#22312C')} strokeWidth={1.5} />
      {ticks}
      {names.map(([a, l, c]) => (
        <G key={a} rotation={a} originX={0} originY={0}>
          <SvgText x={0} y={-R + 36} fontSize={16} fontWeight="700" fill={lc(c)} textAnchor="middle">
            {l}
          </SvgText>
        </G>
      ))}
      <G rotation={bearing} originX={0} originY={0}>
        <G translateY={-R - 4}>
          <Circle r={17} fill={aligned ? lc('#F0CF85') : lc('#13261F')} stroke={lc('#F0CF85')} strokeWidth={1.6} />
          <Rect x={-7} y={-7} width={14} height={14} rx={1.6} fill={lc('#08130F')} stroke={lc('#F0CF85')} strokeWidth={1} />
          <Path d="M-7 -3h14" stroke={lc('#F0CF85')} strokeWidth={1.6} />
        </G>
      </G>
    </Svg>
  );
}

/** A column sideways; upright its content stays part of the one list. */
function Column({ side, children }: { side: boolean; children: React.ReactNode }) {
  return side ? <View style={styles.col}>{children}</View> : <>{children}</>;
}

/**
 * «القبلة» (design §٤٢): a compass dial that turns with the phone and a gold Kaaba on its rim at the qibla of the saved
 * city. The dial is rotated on the UI thread (Reanimated); the sensor only runs while this screen is in front. No motion
 * beyond the dial itself, so «تقليل الحركة» changes nothing here except that the haptic is dropped.
 */
export default function QiblaScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  // Sideways: the compass beside the words.
  const side = useSideways();
  const digits = useAppStore((s) => s.digits);
  const haptics = useMotionStore((s) => !s.reduceSwitch);
  const place = usePrayerStore((s) => s.place);
  const bearing = place ? qiblaBearing(place.lat, place.lng) : 0;
  const km = place ? Math.round(kaabaDistanceKm(place.lat, place.lng)) : 0;

  const angle = useSharedValue(0);
  const heading = useRef<number | null>(null);
  const unwrapped = useRef(0);
  const [turn, setTurn] = useState<number | null>(null);
  const [aligned, setAligned] = useState(false);
  const [weak, setWeak] = useState(false);
  const [state, setState] = useState<'wait' | 'ok' | 'denied' | 'none'>('wait');
  const wasAligned = useRef(false);

  useFocusEffect(
    useCallback(() => {
      let sub: Location.LocationSubscription | null = null;
      let live = true;
      let got = false;
      const silence = setTimeout(() => live && !got && setState('none'), 4000);
      void (async () => {
        try {
          const perm = await Location.requestForegroundPermissionsAsync();
          if (!live) return;
          if (perm.status !== 'granted') {
            setState('denied');
            return;
          }
          sub = await Location.watchHeadingAsync((h) => {
            got = true;
            const raw = ((h.trueHeading >= 0 ? h.trueHeading : h.magHeading) + screenTurn()) % 360;
            heading.current = heading.current == null ? raw : smoothHeading(heading.current, raw, 0.35);
            // Unwrapped so the dial never spins the long way round at north.
            unwrapped.current += turnTo(((unwrapped.current % 360) + 360) % 360, heading.current);
            angle.value = withTiming(-unwrapped.current, { duration: 110, easing: Easing.linear });
            const a = alignment(heading.current, bearing);
            setState('ok');
            setWeak(h.accuracy <= 1);
            setTurn(Math.round(a.turn));
            setAligned((was) => (was === a.aligned ? was : a.aligned));
            if (a.aligned && !wasAligned.current && haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            wasAligned.current = a.aligned;
          });
        } catch {
          if (live) setState('none');
        }
      })();
      return () => {
        live = false;
        clearTimeout(silence);
        sub?.remove();
        heading.current = null;
      };
    }, [angle, bearing, haptics]),
  );
  // The turn from the unwrapped angle must start fresh each visit.
  useEffect(() => {
    unwrapped.current = 0;
  }, []);

  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  const num = (n: number) => localizeDigits(n, digits);
  const word = t(`qibla.dir${compassIndex(bearing)}`);

  return (
    <ScreenBackground stars={false} wide={side}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('qibla.title')} backLabel={t('common.back')} />
        {!place ? (
          <View style={styles.center}>
            <AppText style={styles.big}>{t('qibla.noCity')}</AppText>
            <Pressable accessibilityRole="button" onPress={() => router.push('/city')} style={styles.gold}>
              <AppText style={styles.goldText}>{t('qibla.chooseCity')}</AppText>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.body, side && styles.bodySide]}>
            <Column side={side}>
            <View style={styles.chip}>
              <AppText style={styles.chipText}>{t('qibla.chip', { city: place.name || t('qibla.yourCity'), km: num(km), deg: num(Math.round(bearing)), dir: word })}</AppText>
            </View>
            </Column>
            <View style={[styles.stage, side && styles.stageSide]}>
              <Animated.View style={[styles.dial, state !== 'ok' && styles.dim, style]}>
                <Dial bearing={bearing} aligned={aligned} letters={[t('qibla.n'), t('qibla.e'), t('qibla.s'), t('qibla.w')]} />
              </Animated.View>
              <View pointerEvents="none" style={styles.needle}>
                <Svg width={30} height={92} viewBox="-15 -46 30 92">
                  <Path d="M0 -44 L9 -2 L0 -10 L-9 -2Z" fill={aligned ? lc('#F0CF85') : lc('#F6F3EA')} />
                  <Circle cy={0} r={5} fill={lc('#0F1F1A')} stroke={lc('#F0CF85')} strokeWidth={1.5} />
                </Svg>
              </View>
            </View>
            <Column side={side}>
            {state === 'ok' && turn != null ? (
              <View style={styles.msg}>
                <AppText style={[styles.big, aligned && styles.ok]}>{aligned ? t('qibla.aligned') : turn > 0 ? t('qibla.turnRight', { n: num(Math.abs(turn)) }) : t('qibla.turnLeft', { n: num(Math.abs(turn)) })}</AppText>
                <AppText style={styles.small}>{aligned ? t('qibla.alignedHint') : t('qibla.hint')}</AppText>
              </View>
            ) : state === 'denied' ? (
              <View style={styles.msg}>
                <AppText style={styles.big}>{t('qibla.denied')}</AppText>
                <AppText style={styles.small}>{t('qibla.deniedHint', { deg: num(Math.round(bearing)), dir: word })}</AppText>
              </View>
            ) : state === 'none' ? (
              <View style={styles.msg}>
                <AppText style={styles.big}>{t('qibla.noSensor')}</AppText>
                <AppText style={styles.small}>{t('qibla.noSensorHint', { deg: num(Math.round(bearing)), dir: word })}</AppText>
              </View>
            ) : (
              <View style={styles.msg}>
                <AppText style={styles.small}>{t('qibla.wait')}</AppText>
              </View>
            )}
            {state === 'ok' && weak ? (
              <View style={styles.calib}>
                <AppText style={styles.calibTitle}>{t('qibla.calibTitle')}</AppText>
                <AppText style={styles.small}>{t('qibla.calibText')}</AppText>
              </View>
            ) : null}
            </Column>
          </View>
        )}
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 12 },
    body: { flex: 1, alignItems: 'center', gap: 16 },
    bodySide: { flexDirection: 'row', alignItems: 'center' },
    col: { flex: 1, alignItems: 'center', gap: 12 },
    stageSide: { marginTop: 0 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
    chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    chipText: { fontSize: 13, lineHeight: 20, color: colors.textMuted, textAlign: 'center' },
    stage: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
    dial: { position: 'absolute', width: SIZE, height: SIZE },
    dim: { opacity: 0.45 },
    needle: { position: 'absolute', top: SIZE / 2 - 46 - 24, width: 30, height: 92, alignItems: 'center' },
    msg: { alignItems: 'center', gap: 4, paddingHorizontal: 8 },
    big: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 28, color: colors.textStrong, textAlign: 'center' },
    ok: { color: colors.gold },
    small: { fontSize: 13.5, lineHeight: 21, color: colors.textSubtle, textAlign: 'center' },
    calib: { alignItems: 'center', gap: 4, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass, marginHorizontal: 4 },
    calibTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.gold },
    gold: { minHeight: 44, paddingHorizontal: 22, borderRadius: 22, backgroundColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
    goldText: { fontFamily: fonts.bold, fontSize: 15, color: colors.onGold },
  }),
);
