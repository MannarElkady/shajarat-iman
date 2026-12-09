import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { dayInfo, timelineByMonth, type TimelineFilter, type TimelineItem } from '@/features/calendar/events';
import { AppText } from '@/ui/components/AppText';
import { colors, fonts, makeStyles } from '@/ui/theme';

import { NodeIcon } from './NodeIcon';
import type { CalFormat } from './useCalFormat';

const ROW_H = 60;
const HEAD_H = 38;
type Row = { type: 'head'; id: string; title: string } | { type: 'item'; id: string; item: TimelineItem };
const FILTERS: TimelineFilter[] = ['all', 'fast', 'event', 'season'];
const FILTER_KEY: Record<TimelineFilter, string> = { all: 'filterAll', fast: 'filterFast', event: 'filterEvent', season: 'filterSeason' };

const Line = memo(function Line({ item, hijri, when, onPick, f }: { item: TimelineItem; hijri: string; when: string; onPick: (date: string) => void; f: CalFormat }) {
  const lit = item.icon === 'lantern';
  return (
    <Pressable accessibilityRole="button" onPress={() => onPick(item.date)} style={styles.item}>
      <View style={[styles.node, lit && styles.nodeLit]}>
        <NodeIcon icon={item.icon} />
      </View>
      <View style={styles.flex}>
        <AppText style={[styles.label, lit && styles.lit]}>{f.t(item.nameKey)}</AppText>
        <AppText style={styles.hint}>{`${hijri} · ${f.gregorian(item.date)}`}</AppText>
      </View>
      <AppText style={styles.chip}>{when}</AppText>
    </Pressable>
  );
});

/**
 * «Coming up» (D150): filter chips and a virtualised list grouped by Hijri month. Fixed row heights, so only the lines on
 * screen are mounted; the year is computed once per filter, when this tab is first opened.
 */
export const UpcomingList = memo(function UpcomingList({ today, shift, f, onPick }: { today: string; shift: number; f: CalFormat; onPick: (date: string) => void }) {
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const g of timelineByMonth(today, shift, filter)) {
      out.push({ type: 'head', id: `h${g.id}`, title: `${f.hijri[g.hijriMonth - 1]} ${f.num(g.hijriYear)}` });
      for (const item of g.items) out.push({ type: 'item', id: item.id, item });
    }
    return out;
  }, [today, shift, filter, f]);
  const offsets = useMemo(() => {
    let y = 0;
    return rows.map((r) => {
      const o = y;
      y += r.type === 'head' ? HEAD_H : ROW_H;
      return o;
    });
  }, [rows]);
  const daysUntil = useCallback((d: string) => Math.round((new Date(`${d}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86_400_000), [today]);
  const render = useCallback(
    ({ item: r }: { item: Row }) => {
      if (r.type === 'head') return <AppText style={styles.head}>{r.title}</AppText>;
      const h = dayInfo(r.item.date, shift)?.hijri;
      const n = daysUntil(r.item.date);
      return <Line item={r.item} hijri={h ? `${f.num(h.day)} ${f.hijri[h.month - 1]}` : ''} when={n === 0 ? f.t('calendar.todayChip') : f.t('calendar.inDays', { n: f.num(n) })} onPick={onPick} f={f} />;
    },
    [shift, daysUntil, f, onPick],
  );
  return (
    <View style={styles.wrap}>
      <View style={styles.filters}>
        {FILTERS.map((k) => (
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: filter === k }} onPress={() => setFilter(k)} style={[styles.pill, filter === k && styles.pillOn]}>
            <AppText style={[styles.pillText, filter === k && styles.pillTextOn]}>{f.t(`calendar.${FILTER_KEY[k]}`)}</AppText>
          </Pressable>
        ))}
      </View>
      <View style={styles.card}>
        <FlatList
          data={rows}
          keyExtractor={(r) => r.id}
          renderItem={render}
          getItemLayout={(_, i) => ({ length: rows[i]?.type === 'head' ? HEAD_H : ROW_H, offset: offsets[i] ?? 0, index: i })}
          initialNumToRender={12}
          maxToRenderPerBatch={10}
          windowSize={7}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<AppText style={styles.hint}>{f.t('calendar.nextEmpty')}</AppText>}
        />
      </View>
    </View>
  );
});

const styles = makeStyles(() =>
  StyleSheet.create({
    wrap: { flex: 1, gap: 10 },
    filters: { flexDirection: 'row', gap: 8 },
    pill: { minHeight: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, borderColor: 'rgba(169,181,174,0.35)', justifyContent: 'center' },
    pillOn: { backgroundColor: 'rgba(240,207,133,0.15)', borderColor: 'rgba(240,207,133,0.6)' },
    pillText: { fontSize: 13.5, lineHeight: 20, color: colors.textMuted },
    pillTextOn: { color: colors.gold, fontFamily: fonts.semibold },
    card: { flex: 1, borderRadius: 22, backgroundColor: colors.glass, borderWidth: 1, borderColor: 'rgba(169,181,174,0.18)', paddingHorizontal: 12, overflow: 'hidden' },
    head: { height: HEAD_H, paddingTop: 14, fontFamily: fonts.bold, fontSize: 13, lineHeight: 20, color: colors.gold },
    item: { height: ROW_H, flexDirection: 'row', alignItems: 'center', gap: 10 },
    node: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#13261f', borderWidth: 1, borderColor: 'rgba(240,207,133,0.5)' },
    nodeLit: { backgroundColor: 'rgba(240,207,133,0.25)', elevation: 3 },
    flex: { flex: 1 },
    label: { fontSize: 15, lineHeight: 22, color: colors.text },
    lit: { color: colors.goldLight, fontFamily: fonts.semibold },
    hint: { fontSize: 12.5, lineHeight: 18, color: colors.textSubtle },
    chip: { fontSize: 12.5, lineHeight: 18, color: colors.gold },
  }),
);
