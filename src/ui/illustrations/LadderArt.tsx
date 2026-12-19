/**
 * Artwork of D-Invite, D-Awaken and D-Season. Since D173 (design §٦٠ «ب») each shows the user's own tree (`MiniTree`,
 * the picture Today baked) instead of the old flat drawing; only the light around it differs per screen.
 * The moon and the glows are lights: `lamp` keeps them bright (amber) on the dawn paper (D171). Glows are radial gradients (blur is not drawn the same on Android and iOS). The boxes are laid out left to right in
 * both languages (as the tree on Today), so the moon and the light stay where they are drawn.
 */
import { View } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { MiniTree } from '@/ui/components/MiniTree';
import { lamp } from '@/ui/theme';

function Glow({ id, cx, cy, r, color, opacity }: { id: string; cx: number; cy: number; r: number; color: string; opacity: number }) {
  return (
    <>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0.4" stopColor={color} stopOpacity={opacity} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
    </>
  );
}

/** A new sunnah or prayer is offered: the tree, with a ring of light where new growth comes (the upper crown). */
export function InviteArt() {
  return (
    <View style={{ width: 390, height: 470, direction: 'ltr' }}>
      {/* The glow behind the tree; the ring over it is a plain view (an SVG layer over the tree's canvas hid it on Android). */}
      <Svg width={390} height={470} style={{ position: 'absolute' }}>
        <Glow id="inviteGlow" cx={236} cy={104} r={44} color={lamp('#F4D892')} opacity={0.45} />
      </Svg>
      <View style={{ position: 'absolute', top: 20, left: 0 }}>
        <MiniTree height={450} />
      </View>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 216, top: 84, width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: lamp('#F4D892'), opacity: 0.9 }}
      />
    </View>
  );
}

/** Waking a prayer back up: the tree under a soft dawn light. */
export function AwakenArt() {
  return (
    <View style={{ width: 390, height: 440, direction: 'ltr' }}>
      <Svg width={390} height={440} style={{ position: 'absolute' }}>
        <Glow id="awakeGlow" cx={195} cy={96} r={130} color={lamp('#F0CF85')} opacity={0.32} />
      </Svg>
      <View style={{ position: 'absolute', top: 10, left: (390 - (390 * 430) / 450) / 2 }}>
        <MiniTree height={430} />
      </View>
    </View>
  );
}

/** A new Hijri season: the tree with the crescent beside it. */
export function SeasonArt() {
  return (
    <View style={{ width: 350, height: 240, direction: 'ltr' }}>
      <View style={{ position: 'absolute', top: 0, left: 132 - (390 * 240) / 450 / 2 }}>
        <MiniTree height={240} />
      </View>
      <Svg width={350} height={240} style={{ position: 'absolute' }} pointerEvents="none">
        <Glow id="moonGlow" cx={298} cy={56} r={54} color={lamp('#FFD996')} opacity={0.5} />
        <Path d="M312,34 A26,26 0 1 0 312,78 A19,19 0 1 1 312,34 Z" fill={lamp('#F7DFA0')} />
      </Svg>
    </View>
  );
}
