import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getPrayerDua } from '@/features/dua/occasions';
import { duaIdOf } from '@/features/dua/saved';
import { getItem } from '@/features/hadith/heenIndex';
import { getSaved } from '@/features/hadith/saved';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { DuaCard } from '@/ui/components/DuaCard';
import { HeenRow } from '@/ui/components/HeenRow';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, makeStyles } from '@/ui/theme';

/** What was saved, hadith and duas together (a private list on the phone). */
export default function Saved() {
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const keys = getSaved().filter((k) => {
    const dua = duaIdOf(k);
    return dua ? !!getPrayerDua(dua) : !!getItem(k);
  });
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('hadith.savedTitle')} backLabel={t('common.back')} />
        <FlatList
          data={keys}
          keyExtractor={(k) => k}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<AppText style={styles.empty}>{t('hadith.savedEmpty')}</AppText>}
          renderItem={({ item }) => {
            const duaId = duaIdOf(item);
            if (!duaId) return <HeenRow item={getItem(item)!} />;
            const dua = getPrayerDua(duaId)!;
            return <DuaCard saveKey={item} text={(language === 'en' && dua.en) || dua.ar} source={language === 'en' ? dua.source.en : dua.source.ar} />;
          }}
        />
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
    list: { gap: 10, paddingBottom: 40, paddingTop: 12 },
    empty: { fontSize: 15, lineHeight: 24, color: colors.textMuted, textAlign: 'center', marginTop: 30 },
  }),
);
