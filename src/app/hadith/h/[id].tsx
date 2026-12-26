import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { removeToday } from '@/features/habit/centerRepo';
import { getHadith, type HeenRecord } from '@/features/hadith/heen';
import { getCategory, getItem } from '@/features/hadith/heenIndex';
import { hadithOfDay } from '@/features/hadith/today';
import { localDayKey } from '@/lib/dates';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { HeenView } from '@/ui/components/HeenView';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader } from '@/ui/components/SettingsList';
import { colors, makeStyles } from '@/ui/theme';

/** One hadith of the library (from the data files in the app). */
export default function HadithScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const hid = String(id);
  const item = getItem(hid);
  // Today's hadith, once opened, leaves «ما ينتظرك».
  useEffect(() => {
    const today = localDayKey(new Date());
    if (hadithOfDay(today).id === hid) removeToday(today, 'hadith');
  }, [hid]);
  const [rec, setRec] = useState<{ id: string; rec: HeenRecord | null } | null>(null);
  useEffect(() => {
    let live = true;
    void getHadith(hid).then((r) => live && setRec({ id: hid, rec: r }));
    return () => {
      live = false;
    };
  }, [hid]);
  if (!item) return <Redirect href={'/hadith' as Href} />;
  const current = rec?.id === hid ? rec.rec : undefined;
  const wantsEnglish = language === 'en' && !!current && !current.en;
  // D143: the header names the topic (the hadith's own title is inside the page, once).
  const topic = getCategory(item.cats[0] ?? '');
  const title = topic ? (language === 'en' && topic.en) || topic.ar : t('hadith.title');
  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={title} backLabel={t('common.back')} />
        {current === undefined ? (
          <ActivityIndicator color={colors.gold} style={styles.loading} />
        ) : current === null ? (
          <Redirect href={'/hadith' as Href} />
        ) : (
          <ScrollView contentContainerStyle={styles.scroll}>
            {wantsEnglish ? <AppText style={styles.notice}>{t('hadith.notInEnglish')}</AppText> : null}
            <HeenView rec={current} lang={language} />
          </ScrollView>
        )}
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14 },
    loading: { marginTop: 40 },
    scroll: { gap: 12, paddingBottom: 40 },
    notice: { fontSize: 13, lineHeight: 20, color: colors.textSubtle, textAlign: 'center' },
  }),
);
