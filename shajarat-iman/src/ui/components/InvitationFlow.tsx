import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { daysDone, SUNNAH_HOST, type Invitation } from '@/features/habit/invite';
import { toRecords, weekCount } from '@/features/habit/ladder';
import type { Prayer } from '@/features/prayer/types';
import { localDayKey } from '@/lib/dates';
import { localizeDigits } from '@/lib/digits';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { PlanEditor } from '@/ui/components/PlanEditSheet';
import { Sheet } from '@/ui/components/Sheet';
import { AwakenArt, InviteArt } from '@/ui/illustrations/LadderArt';
import { colors, fonts, makeStyles } from '@/ui/theme';

/**
 * D-Invite → D-Awaken. Mount it only while open: it keeps the invitation it was opened with.
 * A limb joins `awake` only on «تم» (its time is required, D65); closing changes nothing.
 */
export function InvitationFlow({ invitation, onClose }: { invitation: Invitation; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const digits = useAppStore((s) => s.digits);
  const language = useAppStore((s) => s.language);
  const { records, awake, wake, addSunnah, notNow } = useHabitStore();
  const [inv] = useState(invitation);
  const [planning, setPlanning] = useState(false);
  const name = (p: Parameters<typeof wake>[0]) => t(`prayers.${p}`);
  const today = localDayKey(new Date());
  const recs = toRecords(records);
  const refresh = () => void usePrayerStore.getState().refresh();

  if (planning && inv.kind === 'fard') {
    return (
      <Sheet
        visible
        onClose={onClose}
        art={
          <>
            {/* The art starts below the status bar so the line above stays clear of it. */}
            <View style={{ marginTop: insets.top }}>
              <AwakenArt />
            </View>
            {/* D-Awaken: the line sits at the top of the screen, above the tree. */}
            <AppText style={[styles.banner, { top: insets.top + 8 }]}>{t('awaken.banner', { prayer: name(inv.prayer) })}</AppText>
          </>
        }
      >
        <PlanEditor
          prayer={inv.prayer}
          anchor={null}
          saveLabel={t('awaken.done')}
          requireTime
          persist={(a) => wake(inv.prayer, a)}
          onSaved={() => {
            refresh();
            onClose();
          }}
        />
      </Sheet>
    );
  }

  const n = inv.kind === 'fard' ? daysDone(recs, inv.prayer, today, 14) : 0;
  const yes = () => {
    if (inv.kind === 'fard') {
      setPlanning(true);
      return;
    }
    addSunnah(inv.key);
    refresh();
    onClose();
  };

  return (
    <Sheet visible onClose={onClose} art={<InviteArt />} contentStyle={styles.center}>
      <AppText style={styles.eyebrow}>{t('invite.eyebrow')}</AppText>
      <AppText accessibilityRole="header" style={styles.title}>
        {inv.kind === 'fard' ? t('invite.title', { prayer: name(inv.prayer) }) : t('invite.sunnahTitle', { name: t(`sunnah.name.${inv.key}`) })}
      </AppText>
      <View style={styles.chips}>
        {awake.map((p) => (
          <View key={p} style={styles.chip}>
            <AppText style={styles.chipText}>
              {t('invite.chip', {
                prayer: name(p),
                n: localizeDigits(weekCount(recs, p, today), digits),
              })}
            </AppText>
          </View>
        ))}
      </View>
      {inv.kind === 'sunnah' ? (
        <AppText style={styles.body}>
          {SUNNAH_HOST[inv.key]
            ? t('invite.sunnahBody', {
                prayer: name(SUNNAH_HOST[inv.key] as Prayer),
              })
            : t('invite.naflBody')}
        </AppText>
      ) : n > 0 ? (
        <AppText style={styles.body}>
          {t(`invite.reason_${pluralForm(n, language)}`, {
            n: localizeDigits(n, digits),
            prayer: name(inv.prayer),
          })}
        </AppText>
      ) : null}
      <GoldButton label={inv.kind === 'fard' ? t('invite.yes') : t('invite.sunnahYes')} onPress={yes} style={styles.full} />
      <TextButton
        label={t('invite.no')}
        onPress={() => {
          notNow();
          onClose();
        }}
      />
    </Sheet>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    center: { alignItems: 'center', gap: 12 },
    banner: {
      position: 'absolute',
      left: 0,
      right: 0,
      fontSize: 15,
      lineHeight: 23,
      color: colors.gold,
      textAlign: 'center',
    },
    eyebrow: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.gold,
      textAlign: 'center',
    },
    title: {
      fontFamily: fonts.bold,
      fontSize: 26,
      lineHeight: 39,
      color: colors.textStrong,
      textAlign: 'center',
    },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
    },
    chip: {
      minHeight: 34,
      paddingHorizontal: 12,
      borderRadius: 17,
      justifyContent: 'center',
      backgroundColor: 'rgba(95,176,138,0.18)',
    },
    chipText: { fontSize: 14, lineHeight: 21, color: colors.leafGlow },
    body: {
      fontSize: 15,
      lineHeight: 26,
      color: colors.textMuted,
      textAlign: 'center',
    },
    full: { alignSelf: 'stretch' },
  }),
);
