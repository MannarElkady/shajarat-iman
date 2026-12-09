import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { DayInfo, SeasonId } from '@/features/calendar/events';
import { AppText } from '@/ui/components/AppText';
import { MoonPhase } from '@/ui/components/MoonPhase';
import { colors, fonts, makeStyles } from '@/ui/theme';

import { NodeIcon } from './NodeIcon';
import type { CalFormat } from './useCalFormat';

/** One compact strip (D150): the Moon of the day, today's date, days left, and the nearest season. */
export const TodayStrip = memo(function TodayStrip({ info, season, soon, left, today, f }: { info: DayInfo; season: SeasonId | null; soon: number; left: number; today: string; f: CalFormat }) {
  const { t, num } = f;
  return (
    <View style={styles.strip}>
      <MoonPhase day={info.hijri.day} size={44} />
      <View style={styles.flex}>
        <AppText style={styles.big}>{f.hijriLabel(info.hijri)}</AppText>
        <AppText style={styles.small}>{`${f.gregorian(today)} · ${left <= 0 ? t('calendar.monthLeftNone') : left === 1 ? t('calendar.monthLeft_one') : t('calendar.monthLeft', { n: num(left) })}`}</AppText>
      </View>
      {season ? (
        <View style={styles.next}>
          <NodeIcon icon="moon" size={14} />
          <View>
            <AppText numberOfLines={1} style={styles.nextName}>
              {t(`calendar.season_${season}`)}
            </AppText>
            <AppText style={styles.chip}>{soon ? t('calendar.seasonSoon', { n: num(soon) }) : t('calendar.seasonNow')}</AppText>
          </View>
        </View>
      ) : null}
    </View>
  );
});

const styles = makeStyles(() =>
  StyleSheet.create({
    strip: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: colors.glass, borderWidth: 1, borderColor: 'rgba(240,207,133,0.4)' },
    flex: { flex: 1 },
    big: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 23, color: colors.textStrong },
    small: { fontSize: 12, lineHeight: 18, color: colors.textMuted },
    next: { maxWidth: '38%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingStart: 10, borderStartWidth: 1, borderStartColor: 'rgba(240,207,133,0.25)' },
    nextName: { fontSize: 12.5, lineHeight: 18, color: colors.textStrong },
    chip: { fontSize: 11.5, lineHeight: 16, color: colors.gold },
  }),
);
