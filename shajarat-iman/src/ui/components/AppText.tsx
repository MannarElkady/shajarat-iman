import { StyleSheet, Text, type TextProps } from 'react-native';

import { useAppStore } from '@/state/appStore';
import { colors, EN_SCALE, fonts } from '@/ui/theme';

const ARABIC = /[؀-ۿ]/;

/** The text inside, when it is plain text (strings and numbers, one level deep). */
const plain = (children: TextProps['children']): string =>
  typeof children === 'string' || typeof children === 'number'
    ? String(children)
    : Array.isArray(children)
      ? children.map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : '')).join('')
      : '';

/**
 * Text with the app font and colour by default (IBM Plex Sans Arabic).
 * English (D139): the font's Latin letters sit taller than its Arabic and English words run longer, so English
 * text is set a little smaller (EN_SCALE). Arabic text shown inside the English app (Quran, hadith, azkar) is not scaled.
 */
export function AppText({ style, children, ...props }: TextProps) {
  // Not a subscription (D146): changing the language always reloads the app (direction), so ~400 mounted texts no longer
  // each listen to the store.
  const english = useAppStore.getState().language === 'en';
  let scaled = style;
  if (english) {
    const flat = StyleSheet.flatten(style) ?? {};
    if (flat.fontFamily !== fonts.quran && typeof flat.fontSize === 'number' && !ARABIC.test(plain(children))) {
      scaled = [
        style,
        {
          fontSize: Math.round(flat.fontSize * EN_SCALE.size * 2) / 2,
          ...(typeof flat.lineHeight === 'number' ? { lineHeight: Math.round(flat.lineHeight * EN_SCALE.line) } : null),
        },
      ];
    }
  }
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: fonts.regular,
          color: colors.text,
          writingDirection: 'auto',
        },
        scaled,
      ]}
    >
      {children}
    </Text>
  );
}
