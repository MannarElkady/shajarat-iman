import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';

import type { SurahContent } from '@/features/quran/content';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { TextButton } from '@/ui/components/Buttons';
import { Sheet } from '@/ui/components/Sheet';
import { colors, fonts, makeStyles } from '@/ui/theme';

type Props = {
  content: SurahContent;
  surahName: string;
  ayah: number | null;
  onClose: () => void;
};

/** An ayah chip in the story view: the ayah itself, and a way to it in the mushaf (F11 §1). */
export function AyahPeek({ content, surahName, ayah, onClose }: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, digits } = useAppStore();
  const { height } = useWindowDimensions();
  return (
    <Sheet visible={!!ayah} onClose={onClose}>
      {ayah ? (
        <>
          <AppText accessibilityRole="header" style={styles.at}>
            {t('mushaf.position', {
              surah: surahName,
              ayah: localizeDigits(ayah, digits),
            })}
          </AppText>
          <ScrollView nestedScrollEnabled style={{ maxHeight: height * 0.45 }}>
            <AppText style={styles.quran}>{`${content.ar[ayah - 1]} ﴿${localizeDigits(ayah, 'arab')}﴾`}</AppText>
            {language === 'en' ? <AppText style={styles.translation}>{content.en[ayah - 1]}</AppText> : null}
          </ScrollView>
          <TextButton
            label={t('story.openMushaf')}
            onPress={() => {
              onClose();
              router.push({
                pathname: '/mushaf/[surah]',
                params: { surah: String(content.n), ayah: String(ayah) },
              });
            }}
          />
        </>
      ) : null}
    </Sheet>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    at: { fontSize: 14, lineHeight: 22, color: colors.gold },
    quran: {
      fontFamily: fonts.quran,
      // Natural line height: a tighter one cuts off Amiri Quran's low marks.
      fontSize: 26,
      color: '#F6F3EA',
      textAlign: 'justify',
      writingDirection: 'rtl',
      direction: 'rtl',
    },
    translation: { fontSize: 15, lineHeight: 25, color: colors.textMuted },
  }),
);
