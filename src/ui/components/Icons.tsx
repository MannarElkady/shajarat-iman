import { I18nManager } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

type IconProps = { size?: number; color: string; strokeWidth?: number };

/** Gear (settings) — same path as the mockups. */
export function GearIcon({ size = 22, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={12} r={3} />
      <Path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </Svg>
  );
}

/** Sun — the Today tab. */
export function SunIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round">
      <Circle cx={12} cy={12} r={4} />
      <Path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Svg>
  );
}

/** Leaf — the Journey tab. */
export function LeafIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 19c8 0 14-6 14-14-8 0-14 6-14 14z" />
      <Path d="M5 19l7-7" />
    </Svg>
  );
}

/** A winding path ending in a leaf — the Journey tab (T1). */
export function PathIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3.5 20.5C8 18.5 6 13.5 11 12.2s6-4.2 8.5-7.7" strokeDasharray="0.1 3.4" />
      <Circle cx={4} cy={20} r={1.6} fill={color} stroke="none" />
      <Path d="M20 4c-3 0-4.6 1.6-4.6 4.2C18 8.2 19.6 6.6 20 4z" fill={color} stroke="none" />
    </Svg>
  );
}

/** A small lantern — «اليوم» in Ramadan. */
export function LanternIcon({ size = 20, color, strokeWidth = 1.5 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2v3M8 5h8l-1.5 2.5h-5zM7.5 7.5h9v9.5L12 21l-4.5-4z" />
      <Path d="M12 10v6" />
    </Svg>
  );
}

/** A crescent — «رحلتي» in Ramadan. */
export function CrescentIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.7 6.7 0 0 0 10.5 10.5z" />
    </Svg>
  );
}

/** Open book — the Quran space. */
export function BookIcon({ size = 22, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2 5c3-1.5 6-1.5 10 1 4-2.5 7-2.5 10-1v14c-3-1.5-6-1.5-10 1-4-2.5-7-2.5-10-1z" />
      <Path d="M12 6v14" />
    </Svg>
  );
}

/** A closed book with lines — the hadith library (journey shelf, D138). */
export function HadithIcon({ size = 22, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
      <Path d="M5 17a3 3 0 0 1 3-3h11" />
      <Path d="M9 8h6M9 11h4" />
    </Svg>
  );
}

/**
 * Directional chevrons (F08: mirror only directional icons).
 * "Back" points to the start side: right in RTL, left in LTR. "Forward" is the opposite.
 */
export function BackIcon({ size = 20, color, strokeWidth = 1.8 }: IconProps) {
  const d = I18nManager.isRTL ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
    </Svg>
  );
}

export function ForwardIcon({ size = 18, color, strokeWidth = 1.8 }: IconProps) {
  const d = I18nManager.isRTL ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
    </Svg>
  );
}

/** Magnifier — city search. */
export function SearchIcon({ size = 20, color, strokeWidth = 1.8 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round">
      <Circle cx={11} cy={11} r={6.5} />
      <Path d="M16 16l4.5 4.5" />
    </Svg>
  );
}

/** Map pin — "use my current location". */
export function PinIcon({ size = 20, color, strokeWidth = 1.7 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round">
      <Path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" />
      <Circle cx={12} cy={10} r={2.4} />
    </Svg>
  );
}

/** Check mark — drawn, because the ✓ glyph falls back to a shape that reads like «٧» in Arabic. */
export function CheckIcon({ size = 14, color, strokeWidth = 2.2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  );
}

export function ClockIcon({ size = 18, color, strokeWidth = 1.7 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round">
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v5l3 2" />
    </Svg>
  );
}

/** Crescent (Maghrib / Isha in the prayer info sheet, D-PillInfo). */
export function MoonIcon({ size = 40, color, strokeWidth = 1.5 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </Svg>
  );
}

/** Padlock — a locked story. */
export function LockIcon({ size = 20, color, strokeWidth = 1.7 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z" />
      <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </Svg>
  );
}

/** Star — the story link in the ayah sheet (D-MushafRead). */
export function StarIcon({ size = 22, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 3l2.2 5.4L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.6z" />
    </Svg>
  );
}

/** Up / down chevron — the recap. */
export function ChevronIcon({ size = 18, color, strokeWidth = 1.8, up = false }: IconProps & { up?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
    </Svg>
  );
}

const base = (size: number, color: string, strokeWidth: number) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round' }) as const;

/** Three small trees — «البستان», the third tab (design §٤٧). */
export function OrchardIcon({ size = 20, color, strokeWidth = 1.7 }: IconProps) {
  return (
    <Svg {...base(size, color, strokeWidth)}>
      <Circle cx={12} cy={7.5} r={4} />
      <Circle cx={6} cy={13} r={3} />
      <Circle cx={18} cy={13} r={3} />
      <Path d="M12 11.5V20M6 16v4M18 16v4M3 20h18" />
    </Svg>
  );
}

/** Compass — Qibla. */
export function CompassIcon({ size = 20, color, strokeWidth = 1.7 }: IconProps) {
  return (
    <Svg {...base(size, color, strokeWidth)}>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </Svg>
  );
}

/** Raised hands — the duas. */
export function DuaIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg {...base(size, color, strokeWidth)}>
      <Path d="M8 21v-6l-3-4 1-6 4 6v10M16 21v-6l3-4-1-6-4 6v10" />
    </Svg>
  );
}

/** Bookmark — the saved texts. */
export function BookmarkIcon({ size = 20, color, strokeWidth = 1.7 }: IconProps) {
  return (
    <Svg {...base(size, color, strokeWidth)}>
      <Path d="M7 3h10v18l-5-4-5 4z" />
    </Svg>
  );
}

/** Paper plane — travel. */
export function PlaneIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg {...base(size, color, strokeWidth)}>
      <Path d="M2 16l20-8-6 13-3-6z" />
      <Path d="M13 15l9-7" />
    </Svg>
  );
}

function Line({ size = 18, color, strokeWidth = 1.7, d, dots }: IconProps & { d: string; dots?: [number, number, number][] }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
      {dots?.map(([cx, cy, r]) => <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />)}
    </Svg>
  );
}
export const SpeakerIcon = (p: IconProps) => <Line {...p} d="M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />;
export const BellIcon = (p: IconProps) => <Line {...p} d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" />;
export const BatteryIcon = (p: IconProps) => <Line {...p} d="M3 8h15v8H3zM21 11v2M6 11v2M9 11v2" />;
export const PhoneIcon = (p: IconProps) => <Line {...p} d="M7 2.5h10v19H7zM11 18.5h2" />;
export const BeadsIcon = (p: IconProps) => (
  <Line {...p} d="M12 20v2" dots={[[12, 4, 1.6], [17.7, 6.3, 1.6], [20, 12, 1.6], [17.7, 17.7, 1.6], [12, 20, 1.6], [6.3, 17.7, 1.6], [4, 12, 1.6], [6.3, 6.3, 1.6]]} />
);
export const GlobeIcon = (p: IconProps) => <Line {...p} d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" dots={[[12, 12, 9]]} />;
export const BoxIcon = (p: IconProps) => <Line {...p} d="M4 8h16v12H4zM3 4h18v4H3zM10 12h4" />;
export const SlidersIcon = (p: IconProps) => <Line {...p} d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" dots={[[15, 6, 2], [9, 12, 2], [17, 18, 2]]} />;

/** «أيام العذر» (D172, §٥٧): a resting lotus, its centre petal between two side petals, over a still line. */
export function ExcusedIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 4.5c2.1 2.2 3.1 4.6 3.1 7.1 0 2.6-1.3 4.6-3.1 5.9-1.8-1.3-3.1-3.3-3.1-5.9 0-2.5 1-4.9 3.1-7.1z" />
      <Path d="M8.9 9.6C6.2 9.8 4.3 11.6 4 14.3c1.7 2.4 4.7 3.4 8 3.2" />
      <Path d="M15.1 9.6c2.7.2 4.6 2 4.9 4.7-1.7 2.4-4.7 3.4-8 3.2" />
      <Path d="M5 20.5h14" />
    </Svg>
  );
}

/** «رجل» (onboarding «من أنت؟», Settings «أنا»): a head and shoulders. */
export function ManIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={7.6} r={3.6} />
      <Path d="M5 21c0-4.2 3.1-7.2 7-7.2s7 3 7 7.2" />
    </Svg>
  );
}

/** «امرأة»: a face in a head covering. */
export function WomanIcon({ size = 20, color, strokeWidth = 1.6 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 2.8a5.2 5.2 0 0 0-5.2 5.2v3.4c0 1.7.8 2.9 2 3.5L6 21h12l-2.8-6.1c1.2-.6 2-1.8 2-3.5V8A5.2 5.2 0 0 0 12 2.8z" />
      <Circle cx={12} cy={9.4} r={2.5} />
    </Svg>
  );
}
