import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { missing, usePermissions, type Permission } from '@/features/permissions/usePermissions';
import { AppText } from '@/ui/components/AppText';
import { DetailRow } from '@/ui/components/DetailRow';
import { PermissionIcon } from '@/ui/components/PermissionIcon';
import { ScreenBackground } from '@/ui/components/ScreenBackground';
import { ScreenHeader, SectionLabel, SettingsCard } from '@/ui/components/SettingsList';
import { CheckIcon } from '@/ui/components/Icons';
import { colors, fonts, makeStyles } from '@/ui/theme';

/** Settings → «الأذونات»: what is off first, each with the button that fixes it. */
export default function PermissionsScreen() {
  const { t } = useTranslation();
  const { list, request } = usePermissions();
  const off = list.filter((p) => p.ok === false);
  const rest = list.filter((p) => p.ok !== false);
  const bad = missing(list).length > 0;

  const rows = (group: Permission[]) =>
    group.map((p, i) => (
      <DetailRow
        key={p.id}
        icon={<PermissionIcon id={p.id} />}
        title={t(`perm.${p.id}`)}
        sub={t(`perm.${p.id}Sub`)}
        last={i === group.length - 1}
        end={
          p.ok ? (
            <View style={styles.yes}>
              <CheckIcon color={colors.leaf} />
              <AppText style={styles.yesText}>{t('perm.allowed')}</AppText>
            </View>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={`${t(p.ok === null ? 'perm.check' : 'perm.allow')}: ${t(`perm.${p.id}`)}`} onPress={() => void request(p.id)} style={styles.fix}>
              <AppText style={styles.fixText}>{t(p.ok === null ? 'perm.check' : 'perm.allow')}</AppText>
            </Pressable>
          )
        }
      />
    ));

  return (
    <ScreenBackground stars={false}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <ScreenHeader title={t('settings.permissions')} backLabel={t('common.back')} />
        <ScrollView contentContainerStyle={styles.scroll}>
          {list.length && Platform.OS === 'android' ? <AppText style={styles.note}>{t(bad ? 'perm.someOff' : 'perm.allOn')}</AppText> : null}
          {off.length ? <SettingsCard>{rows(off)}</SettingsCard> : null}
          {off.length && rest.length ? <SectionLabel>{t('perm.granted')}</SectionLabel> : null}
          {rest.length ? <SettingsCard>{rows(rest)}</SettingsCard> : null}
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    safe: { flex: 1, paddingHorizontal: 16, paddingTop: 14, gap: 14 },
    scroll: { gap: 10, paddingBottom: 24 },
    note: { fontSize: 13, lineHeight: 21, color: colors.textSubtle, marginHorizontal: 4 },
    yes: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    yesText: { fontSize: 13, lineHeight: 20, color: colors.leaf },
    fix: { minHeight: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: colors.gold, justifyContent: 'center' },
    fixText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, color: colors.onGold },
  }),
);
