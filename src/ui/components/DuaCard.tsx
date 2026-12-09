import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { isSaved, toggleSaved } from '@/features/hadith/saved';
import { AppText } from '@/ui/components/AppText';
import { StarIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** One dua: the text in the Quran font, its source underneath, share, save, and an optional «full text» action. */
export function DuaCard({ text, source, tag, saveKey, onOpen }: { text: string; source: string; tag?: string; saveKey: string; onOpen?: () => void }) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(() => isSaved(saveKey));
  const share = () => void Share.share({ message: `${text}\n${source}` });
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        {tag ? <AppText style={styles.tag}>{tag}</AppText> : null}
        <View style={styles.spacer} />
        <Pressable accessibilityRole="button" hitSlop={8} onPress={share} style={styles.chip}>
          <AppText style={styles.chipText}>{t('dua.share')}</AppText>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t(saved ? 'dua.unsave' : 'dua.save')} accessibilityState={{ selected: saved }} hitSlop={8} onPress={() => setSaved(toggleSaved(saveKey))} style={styles.chip}>
          <StarIcon size={16} color={saved ? colors.gold : colors.textMuted} />
        </Pressable>
      </View>
      <AppText style={styles.text}>{text}</AppText>
      <AppText style={styles.source}>{source}</AppText>
      {onOpen ? (
        <Pressable accessibilityRole="link" onPress={onOpen} style={styles.open}>
          <AppText style={styles.openText}>{t('dua.full')}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    card: { padding: 14, gap: 8, borderRadius: 20, borderWidth: 1, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    spacer: { flex: 1 },
    tag: { fontSize: 12, lineHeight: 18, color: colors.leafLight },
    chip: { minHeight: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.borderMuted, alignItems: 'center', justifyContent: 'center' },
    chipText: { fontSize: 12.5, color: colors.textMuted },
    text: { fontFamily: fonts.quran, fontSize: 21, lineHeight: 40, color: colors.textStrong, textAlign: 'auto' },
    source: { fontSize: 12.5, lineHeight: 19, color: colors.textSubtle },
    open: { borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 8 },
    openText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.gold },
  }),
);
