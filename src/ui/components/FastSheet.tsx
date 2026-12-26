import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { showsExcused } from '@/features/profile/gender';
import { isAway } from '@/features/location/travel';
import { forTheMonth, owedFor, sourceOf, type Reason } from '@/features/ramadan/owed';
import { answer, fasted, startSpell } from '@/features/ramadan/owedRepo';
import { ramadanState, type RamadanCtx } from '@/features/ramadan/ramadan';
import { useAppStore } from '@/state/appStore';
import { usePrayerStore } from '@/state/prayerStore';
import { useTravelStore } from '@/state/travelStore';
import { AppText } from '@/ui/components/AppText';
import { GoldButton, TextButton } from '@/ui/components/Buttons';
import { Sheet } from '@/ui/components/Sheet';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

/** The reasons offered. Menses are not here: «أيام العذر» is the one place that records them. */
type Tile = 'ill' | 'travel' | 'old' | 'baby' | 'need' | 'ate';
const ICONS: Record<Tile, string> = {
  ill: 'M12 20.5C5 15.5 2.5 12 2.5 8.5a4.7 4.7 0 0 1 9.5-1.6 4.7 4.7 0 0 1 9.5 1.6c0 3.5-2.5 7-9.5 12zM6 11.5h3l1.5-3 2.5 5 1.5-2H18',
  travel: 'M2 16l20-8-6 13-3-6zM13 15l9-7',
  old: 'M10 21V7.5a4 4 0 0 1 8 0V9',
  baby: 'M12 21v-9M12 12C7 12 5 9 5 5c5 0 7 3 7 7zM12 15c4 0 6-2 6-6-4 0-6 2-6 6z',
  need: 'M12 4 2.8 20h18.4zM12 10v4.5M12 17.3v.1',
  ate: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2.5 1.5-3.5 4.5-3.5 8H17',
};

type Props = {
  /** The day or days being answered; null = closed. */
  dates: string[] | null;
  today: string;
  ctx: RamadanCtx;
  onClose: () => void;
  onSaved: () => void;
  /** A woman opens «أيام العذر» for today from here. */
  onExcused?: () => void;
};

/** «ما سبب الفطر؟»: the reason, how long, and what is owed for it. Never typed, never a ruling to pick. */
export function FastSheet({ dates, onClose, ...rest }: Props) {
  return (
    <Sheet visible={!!dates} onClose={onClose}>
      {dates ? <Body dates={dates} onClose={onClose} {...rest} /> : null}
    </Sheet>
  );
}

function Body({ dates, today, ctx, onClose, onSaved, onExcused }: Props & { dates: string[] }) {
  const { t } = useTranslation();
  const language = useAppStore((s) => s.language);
  const women = showsExcused(useAppStore((s) => s.gender));
  const away = isAway(useTravelStore((s) => s.settings), usePrayerStore((s) => s.place));
  const [tile, setTile] = useState<Tile | null>(null);
  const [heals, setHeals] = useState(true);
  const [many, setMany] = useState(false);

  const reason: Reason | null = tile === 'ill' && !heals ? 'lasting' : tile;
  // «أكثر من يوم» is for the day being lived: today, or yesterday while the month goes on.
  const canBeLong = dates.length === 1 && dates[0] >= new Date(Date.parse(`${today}T12:00:00`) - 86_400_000).toISOString().slice(0, 10) && ramadanState(today, ctx).phase === 'ramadan' && reason !== 'ate';
  const long = canBeLong && many;
  const month = reason ? forTheMonth(reason) : false;
  const base: Tile[] = ['ill', 'travel', 'old', ...(women ? (['baby'] as const) : []), 'need', 'ate'];
  // Away from the city: «سفر» comes first. It is never chosen for the person.
  const tiles = away ? (['travel', ...base.filter((x) => x !== 'travel')] as Tile[]) : base;

  const owes = !reason
    ? null
    : reason === 'ate'
      ? t('fasting.owesAte')
      : owedFor(reason) === 'fidya'
        ? t(long ? 'fasting.owesFidyaMonth' : 'fasting.owesFidya')
        : t(long ? 'fasting.owesEach' : 'fasting.owesOne');
  const source = reason ? sourceOf(reason) : undefined;

  const save = () => {
    if (!reason) return;
    if (long) startSpell(dates[0], reason);
    else for (const d of dates) answer(d, reason);
    onSaved();
    onClose();
  };
  const excused = () => {
    // Today: the days themselves («أيام العذر»). A past day: only that day's fast is marked; its prayers stay.
    if (dates.length === 1 && dates[0] === today && onExcused) onExcused();
    else {
      for (const d of dates) answer(d, 'excused');
      onSaved();
    }
    onClose();
  };
  const chip = (label: string, on: boolean, press: () => void) => (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={press} style={[styles.chip, on && styles.chipOn]}>
      <AppText style={[styles.chipText, on && styles.chipTextOn]}>{label}</AppText>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <AppText accessibilityRole="header" style={styles.title}>
        {t('fasting.why')}
      </AppText>
      <View accessibilityRole="radiogroup" style={styles.tiles}>
        {tiles.map((k) => {
          const on = k === tile;
          return (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setTile(k)} style={[styles.tile, on && styles.tileOn]}>
              <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={lc('#F0CF85')} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                <Path d={ICONS[k]} />
              </Svg>
              <AppText style={styles.tileText}>{t(`fasting.r_${k}`)}</AppText>
            </Pressable>
          );
        })}
      </View>
      {tile === 'ill' ? (
        <View style={styles.ask}>
          <AppText style={styles.askText}>{t('fasting.heals')}</AppText>
          {chip(t('fasting.yes'), heals, () => setHeals(true))}
          {chip(t('fasting.no'), !heals, () => setHeals(false))}
        </View>
      ) : null}
      {tile && canBeLong ? (
        <View style={styles.ask}>
          <AppText style={styles.askText}>{t('fasting.howLong')}</AppText>
          {chip(t(dates[0] === today ? 'fasting.todayOnly' : 'fasting.thatDay'), !many, () => setMany(false))}
          {chip(t(month ? 'fasting.allMonth' : 'fasting.moreDays'), many, () => setMany(true))}
        </View>
      ) : null}
      {owes ? (
        <View style={styles.owes}>
          <AppText style={styles.owesText}>{owes}</AppText>
          {long && !month ? (
            <AppText style={styles.owesSub}>{t('fasting.willAsk')}</AppText>
          ) : source ? (
            <AppText style={styles.owesSub}>{language === 'en' ? source.en : source.ar}</AppText>
          ) : null}
        </View>
      ) : null}
      <GoldButton label={t('fasting.save')} disabled={!reason} onPress={save} />
      {dates.length === 1 && dates[0] < today ? (
        <TextButton
          label={t('fasting.iFasted')}
          onPress={() => {
            fasted(dates[0]);
            onSaved();
            onClose();
          }}
        />
      ) : null}
      {women ? <TextButton label={t('fasting.toExcused')} onPress={excused} /> : null}
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    wrap: { gap: 10 },
    title: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 30, color: colors.textStrong },
    tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    tile: { flexGrow: 1, flexBasis: '30%', minHeight: 76, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8, borderRadius: 18, borderWidth: 1.5, borderColor: colors.borderMuted, backgroundColor: colors.glass },
    tileOn: { borderColor: colors.gold, backgroundColor: 'rgba(240,207,133,0.12)' },
    tileText: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 21, color: colors.textStrong, textAlign: 'center' },
    ask: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    askText: { flexGrow: 1, fontSize: 15, lineHeight: 24, color: colors.text },
    chip: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 21, borderWidth: 1, borderColor: colors.borderMuted },
    chipOn: { backgroundColor: colors.gold, borderColor: colors.gold },
    chipText: { fontSize: 14, lineHeight: 21, color: colors.text },
    chipTextOn: { fontFamily: fonts.bold, color: colors.onGold },
    owes: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(240,207,133,0.45)', backgroundColor: 'rgba(240,207,133,0.08)' },
    owesText: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 24, color: colors.textStrong },
    owesSub: { fontSize: 12.5, lineHeight: 20, color: colors.textMuted },
  }),
);
