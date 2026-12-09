import { StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import { AppText } from '@/ui/components/AppText';
import { CheckIcon } from '@/ui/components/Icons';

/**
 * Text that may contain «✓»: each check is drawn as an icon in the text colour
 * (the font fallback for ✓ looks like the Arabic digit ٧).
 */
export function CheckText({ children, style, color, size = 14 }: { children: string; style?: StyleProp<TextStyle>; color: string; size?: number }) {
  if (!children.includes('✓')) return <AppText style={[style, { color }]}>{children}</AppText>;
  const parts = children.split('✓');
  return (
    <View style={styles.row} accessible accessibilityLabel={children.replace('✓', '')}>
      {parts.map((p, i) => (
        <View key={i} style={styles.row}>
          {p.trim() ? <AppText style={[style, { color }]}>{p.trim()}</AppText> : null}
          {i < parts.length - 1 ? <CheckIcon color={color} size={size} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
