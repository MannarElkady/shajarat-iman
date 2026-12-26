import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getOccasion, itemsOf } from '@/features/dua/occasions';
import { duaKey } from '@/features/dua/saved';
import { localizeDigits } from '@/lib/digits';
import { pluralForm } from '@/lib/plural';
import { label } from '@/features/hadith/text';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { DuaCard } from '@/ui/components/DuaCard';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, makeStyles } from '@/ui/theme';

/** The texts of one occasion: prayer duas with their sources, and hadith duas that open their full page. */
export default function OccasionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const language = useAppStore((s) => s.language);
  const digits = useAppStore((s) => s.digits);
  const occasion = getOccasion(String(id));
  if (!occasion) return <Redirect href={'/hadith' as Href} />;
  const items = itemsOf(occasion);
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={language === 'en' ? occasion.en : occasion.ar} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.list}>
          <AppText style={styles.from}>{t('dua.from', { n: t(`dua.count_${pluralForm(items.length, language)}`, { n: localizeDigits(items.length, digits) }) })}</AppText>
          {items.map((x) =>
            x.kind === 'prayer' ? (
              <DuaCard
                key={x.dua.id}
                saveKey={duaKey(x.dua.id)}
                tag={x.dua.where ? (language === 'en' ? x.dua.where.en : x.dua.where.ar) : undefined}
                text={(language === 'en' && x.dua.en) || x.dua.ar}
                source={language === 'en' ? x.dua.source.en : x.dua.source.ar}
              />
            ) : (
              <DuaCard
                key={x.item.id}
                saveKey={x.item.id}
                tag={t('dua.hadithTag')}
                text={(language === 'en' && x.item.en) || x.item.ar}
                source={label((language === 'en' && x.item.ke) || x.item.k)}
                onOpen={() => router.push(`/hadith/h/${x.item.id}` as Href)}
              />
            ),
          )}
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
    list: { gap: 12, paddingBottom: 40, paddingTop: 12 },
    from: { fontSize: 12.5, lineHeight: 19, color: colors.textSubtle },
  }),
);
