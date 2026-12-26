import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { childrenOf, countOf, getCategory, itemsOf, pathOf } from '@/features/hadith/heenIndex';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { HeenRow } from '@/ui/components/HeenRow';
import { ForwardIcon } from '@/ui/components/Icons';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** One chapter: where it sits, its sub-chapters, then the hadith that are in none of them. */
export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { language, digits } = useAppStore();
  const cat = getCategory(String(id));
  if (!cat) return <Redirect href={'/hadith' as Href} />;
  const subs = childrenOf(cat.id);
  const inSubs = new Set(subs.flatMap((s) => itemsOf(s.id).map((i) => i.id)));
  const own = itemsOf(cat.id).filter((i) => !inSubs.has(i.id));
  const crumb = pathOf(cat.id).map((c) => (language === 'en' && c.en) || c.ar).join(' ‹ ');
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={(language === 'en' && cat.en) || cat.ar} backLabel={t('common.back')} />
        <FlatList
          data={own}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.subs}>
              {crumb ? <AppText style={styles.hint}>{crumb}</AppText> : null}
              {subs.map((s) => (
                <Pressable key={s.id} accessibilityRole="link" onPress={() => router.push(`/hadith/c/${s.id}` as Href)} style={styles.card}>
                  <View style={styles.cardText}>
                    <AppText style={styles.cardTitle}>{(language === 'en' && s.en) || s.ar}</AppText>
                    <AppText style={styles.hint}>{t('hadith.count', { n: localizeDigits(countOf(s.id), digits) })}</AppText>
                  </View>
                  <ForwardIcon color={colors.textSubtle} />
                </Pressable>
              ))}
            </View>
          }
          renderItem={({ item }) => <HeenRow item={item} />}
        />
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
    list: { gap: 10, paddingBottom: 40 },
    subs: { gap: 10, paddingBottom: 4 },
    card: {
      minHeight: 64,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.22)',
      backgroundColor: colors.glass,
    },
    cardText: { flex: 1, gap: 2 },
    cardTitle: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 26, color: colors.gold },
    hint: { fontSize: 13, lineHeight: 20, color: colors.textSubtle },
  }),
);
