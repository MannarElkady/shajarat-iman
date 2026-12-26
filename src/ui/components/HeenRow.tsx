import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { HeenItem } from '@/features/hadith/heenIndex';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { HeenTags } from '@/ui/components/HeenTags';
import { ForwardIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** One hadith in a list (title in the app language); opens its screen. */
export function HeenRow({ item }: { item: HeenItem }) {
  const router = useRouter();
  const language = useAppStore((s) => s.language);
  const title = (language === 'en' && item.en) || item.ar;
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push(`/hadith/h/${item.id}` as Href)} style={styles.row}>
      <View style={styles.text}>
        <AppText numberOfLines={3} style={styles.title}>
          {title}
        </AppText>
        <HeenTags item={item} />
      </View>
      <ForwardIcon color={colors.textSubtle} />
    </Pressable>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    row: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.22)',
      backgroundColor: colors.glass,
    },
    text: { flex: 1, gap: 8 },
    title: { fontFamily: fonts.medium, fontSize: 15.5, lineHeight: 25, color: colors.text, textAlign: 'auto' },
  }),
);
