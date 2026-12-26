/**
 * The onboarding illustrations: intro slides 1–3 and the reminders step, made of the living tree's own pictures.
 * Slides 1 and 3 are drawn left-to-right; the intro screen mirrors them in Arabic so they follow the labels.
 */
import { I18nManager, Image, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { nightStory } from '@/features/rewards/living/pictures';
import { ShapeArt } from '@/ui/components/art/ShapeArt';
import { AppText } from '@/ui/components/AppText';
import { CheckText } from '@/ui/components/CheckText';
import { Branch } from '@/ui/components/prayerCard/Branch';
import { colors, fonts, getScheme, lc } from '@/ui/theme';

/** The app's tree on its first day and after months, painted by `tools/art-export/pictures.mjs`. */
const TREES = {
  night: { first: require('../../../assets/images/onboarding/tree-first-night.png'), grown: require('../../../assets/images/onboarding/tree-grown-night.png') },
  light: { first: require('../../../assets/images/onboarding/tree-first-light.png'), grown: require('../../../assets/images/onboarding/tree-grown-light.png') },
};

/** Slide 1: the first day's shoot grows into a full tree. */
export function OnbGrowArt({ width = 342 }: { width?: number }) {
  const k = width / 390;
  const pic = TREES[getScheme() === 'light' ? 'light' : 'night'];
  return (
    <View style={{ width, height: 250 * k, flexDirection: 'row', direction: 'ltr', alignItems: 'center', justifyContent: 'center' }} accessible={false}>
      <Image source={pic.first} style={{ width: 130 * k, height: 250 * k }} />
      {/* Drawn left to right like the rest of the picture, which the screen mirrors in Arabic. */}
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M9 6l6 6-6 6" />
      </Svg>
      <Image source={pic.grown} style={{ width: 230 * k, height: 250 * k }} />
    </View>
  );
}

/** A small phone holding the app's prayer card. The words are app text (SVG text does not join Arabic letters). */
function MiniPhone({ width, title, prayed }: { width: number; title: string; prayed: string }) {
  const k = width / 128;
  const line = (w: number) => <View style={{ width: w * k, height: 5 * k, borderRadius: 3 * k, backgroundColor: lc('#33443e'), alignSelf: 'flex-start' }} />;
  return (
    <View style={{ width, height: 196 * k, borderRadius: 20 * k, borderWidth: 2, borderColor: lc('rgba(169,181,174,0.35)'), backgroundColor: lc('#0d1f1a'), paddingTop: 22 * k, paddingHorizontal: 9 * k, gap: 6 * k }}>
      {line(50)}
      {line(86)}
      {line(66)}
      <View style={{ position: 'absolute', left: 7 * k, right: 7 * k, bottom: 9 * k, height: 112 * k, borderRadius: 14 * k, borderWidth: 1, borderColor: 'rgba(240,207,133,0.6)', backgroundColor: lc('#10221C'), overflow: 'hidden' }}>
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
          <Branch height={60 * k} mirror={!I18nManager.isRTL} />
        </View>
        <AppText style={{ position: 'absolute', left: 4, right: 4, top: 55 * k, textAlign: 'center', fontFamily: fonts.bold, fontSize: 12 * k, lineHeight: 18 * k, color: lc('#F6F3EA') }}>{title}</AppText>
        <View style={{ position: 'absolute', left: 10 * k, right: 10 * k, bottom: 9 * k, height: 24 * k, borderRadius: 12 * k, backgroundColor: lc('#F0CF85'), alignItems: 'center', justifyContent: 'center' }}>
          <CheckText style={{ fontFamily: fonts.bold, fontSize: 11 * k, lineHeight: 17 * k }} color={lc('#1A1F18')} size={11 * k}>
            {prayed}
          </CheckText>
        </View>
      </View>
    </View>
  );
}

/** Slide 2: the prayer card over another app. */
export function OnbCardArt({ width = 342, title, prayed }: { width?: number; title: string; prayed: string }) {
  return (
    <View style={{ width, height: (width * 3) / 4, alignItems: 'center', justifyContent: 'center' }} accessible={false}>
      <MiniPhone width={width * 0.47} title={title} prayed={prayed} />
    </View>
  );
}

const NIGHT = nightStory();
const NIGHT_BOX: [number, number] = [200, 150];

/** Slide 3: a story every night: from a bud to a blossom, over the open book, under the moon. */
export function OnbNightArt({ width = 342 }: { width?: number }) {
  return <ShapeArt shapes={NIGHT} box={NIGHT_BOX} width={width} height={(width * 3) / 4} />;
}

/** The reminders step: the same phone, smaller. */
export function RemindersArt({ width = 260, title, prayed }: { width?: number; title: string; prayed: string }) {
  return (
    <View style={{ width, alignItems: 'center' }} accessible={false}>
      <MiniPhone width={width * 0.4} title={title} prayed={prayed} />
    </View>
  );
}
