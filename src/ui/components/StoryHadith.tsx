import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import links from '../../../content/hadith/heen/story-links.json';
import { getHadith, type HeenRecord } from '@/features/hadith/heen';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { colors, fonts, makeStyles, type } from '@/ui/theme';

const LINKS = links.links as Record<string, string>;

/** «حديث للتأمل» after a story part (M13b): the story's hadith from the library (each pairing is «متفق عليه»), with a way to open it with its explanation. */
export function StoryHadith({ unitId }: { unitId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const language = useAppStore((s) => s.language);
  const hid = LINKS[unitId];
  const [rec, setRec] = useState<HeenRecord | null>(null);
  useEffect(() => {
    if (!hid) return;
    let live = true;
    void getHadith(hid).then((r) => live && setRec(r));
    return () => {
      live = false;
    };
  }, [hid, language]);
  if (!hid || !rec) return null;
  return (
    <View style={styles.wrap}>
      <AppText style={styles.title}>{t('hadith.storyTitle')}</AppText>
      <View style={styles.card}>
        <AppText style={[styles.text, language === 'ar' || !rec.en ? styles.rtl : null]}>{language === 'en' && rec.en ? rec.en.x : rec.x}</AppText>
      </View>
      <Pressable accessibilityRole="link" onPress={() => router.push(`/hadith/h/${hid}` as Href)}>
        <AppText style={styles.open}>{t('hadith.storyOpen')}</AppText>
      </Pressable>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    wrap: { gap: 10, alignSelf: 'stretch' },
    title: { ...type.small, color: colors.gold, textAlign: 'center' },
    card: { borderRadius: 20, backgroundColor: colors.glass, borderWidth: 1, borderColor: 'rgba(169,181,174,0.18)', padding: 14, gap: 8 },
    text: { fontFamily: fonts.quran, fontSize: 20, lineHeight: 36, color: colors.textStrong },
    rtl: { textAlign: 'right', writingDirection: 'rtl' },
    open: { ...type.small, color: colors.textSubtle, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 6 },
  }),
);
