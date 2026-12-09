import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/ui/components/AppText';
import { GlassIconButton } from '@/ui/components/GlassIconButton';
import { BackIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles, lc } from '@/ui/theme';

/** Back, title and subtitle of the reader and the story view. */
export function StoryHeader({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View style={styles.header}>
      <GlassIconButton label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/journey'))}>
        <BackIcon color={lc('#DCE3DE')} />
      </GlassIconButton>
      <View style={styles.text}>
        <AppText accessibilityRole="header" style={styles.title}>
          {title}
        </AppText>
        <AppText style={styles.subtitle}>{subtitle}</AppText>
      </View>
      {children}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    text: { flex: 1 },
    title: {
      fontFamily: fonts.bold,
      fontSize: 21,
      lineHeight: 30,
      color: colors.textStrong,
    },
    subtitle: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
  }),
);
