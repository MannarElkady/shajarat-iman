import { FlashList } from '@shopify/flash-list';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { dayName, orderMissed, type MissedPrayer } from '@/features/habit/makeup';
import { localizeDigits } from '@/lib/digits';
import { formatClock, formatGregorianDay } from '@/lib/format';
import { prayerState } from '@/features/prayer/times';
import { pluralForm } from '@/lib/plural';
import { useAppStore } from '@/state/appStore';
import { useHabitStore } from '@/state/habitStore';
import { usePrayerStore } from '@/state/prayerStore';
import { AppText } from '@/ui/components/AppText';
import { CelebrationCard, takeCelebration } from '@/ui/components/CelebrationCard';
import { TextButton } from '@/ui/components/Buttons';
import { Sheet } from '@/ui/components/Sheet';
import { colors, fonts, lc, makeStyles } from '@/ui/theme';

type Props = {
  visible: boolean;
  /** The row to highlight (asked for from a card, the pill or the story gate). */
  hot: number | null;
  /** The highlighted row is what tonight's story is waiting for. */
  gate: boolean;
  /** 'YYYY-MM-DD' of today, to name the days. */
  today: string;
  onClose: () => void;
};

/** D-QadaClock: every missed prayer in one list, oldest first, «قضيت» on each row. Registers the make-up (D27). */
export function MakeUpSheet({ visible, hot, gate, today, onClose }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose} contentStyle={styles.center}>
      {visible ? <List hot={hot} gate={gate} today={today} onClose={onClose} /> : null}
    </Sheet>
  );
}

/** A row (64) and the space under it. */
const ROW_STEP = 72;
const Gap = () => <View style={styles.gap} />;

function Bud({ done }: { done: boolean }) {
  return (
    <View style={[styles.bud, done && styles.budDone]}>
      <Svg width={22} height={22} viewBox="0 0 24 24">
        {done ? (
          <>
            <Path d="M3 15C5 7 14 4 21 6 18 14 10 19 3 15z" fill={lc('#8FD3AE')} />
            <Path d="M3 15c6-3 11-6 18-9" stroke={lc('#E2BD6B')} strokeWidth={1.6} fill="none" />
          </>
        ) : (
          <Path d="M12 20c0-6-4-9-8-9 0 6 4 9 8 9z" fill={lc('#9C8A63')} />
        )}
      </Svg>
    </View>
  );
}

function List({ hot, gate, today, onClose }: Omit<Props, 'visible'>) {
  const { t } = useTranslation();
  const { language, digits } = useAppStore();
  const makeUpQada = useHabitStore((s) => s.makeUpQada);
  // The list is taken when the sheet opens: rows made up stay on screen as ✓ until it closes.
  const [rows] = useState<MissedPrayer[]>(() => orderMissed(useHabitStore.getState().qada));
  const [done, setDone] = useState<Set<number>>(new Set());
  const closing = useRef(false);
  // Sideways there is room for the title, the button and the rows only; the rows scroll.
  const { width, height } = useWindowDimensions();
  const side = width > height;
  // The first make-up shows one short line with its source and where the next prayer is (F06).
  const [line, setLine] = useState<ReturnType<typeof takeCelebration>>(null);

  const count = done.size ? rows.length - done.size : rows.length;
  // All made up: «بقيت صفر» has no sentence of its own, so the title says it is done.
  const title =
    count === 0 ? t('qada.allDone') : t(`${done.size ? 'qada.left' : 'qada.listTitle'}_${pluralForm(count, language)}`, { n: localizeDigits(count, digits) });
  const [confirmAll, setConfirmAll] = useState(false);
  // The list recycles its rows and needs a real height: what the rows take, up to the sheet's share.
  const maxList = side ? Math.max(120, height - 270) : 340;
  const [listHeight, setListHeight] = useState(() => rows.length * ROW_STEP);
  // A row asked for from a card may be far down the list: open on it.
  const [hotIndex] = useState(() => Math.max(0, rows.findIndex((r) => r.id === hot)));
  // Where the next prayer is, taken when the list opens.
  const [pointer] = useState(() => {
    const next = prayerState(Date.now(), usePrayerStore.getState().days).next;
    return next
      ? t('celebration.nextPrayer', {
          prayer: t(`prayers.${next.prayer}`),
          time: formatClock(next.at, digits),
        })
      : undefined;
  });

  const label = (r: MissedPrayer) => {
    const d = dayName(r.date, today);
    if (d.kind === 'today') return t('qada.today');
    if (d.kind === 'yesterday') return t('qada.yesterday');
    return formatGregorianDay(new Date(`${r.date}T12:00:00`), t, digits);
  };

  const finish = (id: number) => {
    makeUpQada(id);
    if (!done.size) setLine(takeCelebration('qada'));
    const next = new Set(done).add(id);
    setDone(next);
    // The target may now be met: rebuild the cards (the story card follows the records).
    void usePrayerStore.getState().refresh();
    if (next.size === rows.length && !closing.current) {
      closing.current = true;
      setTimeout(onClose, 1400);
    }
  };

  /** «قضيت الكل»: after one confirmation inside the sheet, every row is made up at once. */
  const finishAll = () => {
    const open = rows.filter((r) => !done.has(r.id));
    if (!open.length) return;
    if (!confirmAll) {
      setConfirmAll(true);
      return;
    }
    open.forEach((r) => makeUpQada(r.id));
    if (!done.size) setLine(takeCelebration('qada'));
    setDone(new Set(rows.map((r) => r.id)));
    void usePrayerStore.getState().refresh();
    if (!closing.current) {
      closing.current = true;
      setTimeout(onClose, 1400);
    }
  };

  return (
    <>
      {side ? null : (
      <Svg width={200} height={70} viewBox="0 0 220 76">
        <Path d="M10 62C60 56 100 46 150 36" stroke={lc('#7A6546')} strokeWidth={4} fill="none" strokeLinecap="round" />
        <Path d="M46 56c-2 8-6 11-10 12-4-4-3-10 2-13 2-2 6-2 8 1z" fill={lc('#9C8A63')} />
        <Path d="M84 46l22 0m-6-5l6 5-6 5" stroke={lc('#F0CF85')} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <Circle cx={160} cy={34} r={26} fill={lc('rgba(240,207,133,0.2)')} />
        <Path d="M146 40C152 24 172 20 186 28 176 42 158 46 146 40z" fill={lc('#8FD3AE')} />
        <Path d="M146 40C160 34 172 30 186 28" stroke={lc('#E2BD6B')} strokeWidth={2} fill="none" />
      </Svg>
      )}
      <AppText accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      {done.size && line ? <CelebrationCard line={line} pointer={pointer} /> : null}
      {!done.size && !side ? <AppText style={styles.body}>{t('qada.listBody')}</AppText> : null}
      {rows.length > 3 && count > 0 ? (
        <Pressable accessibilityRole="button" onPress={finishAll} style={[styles.btn, styles.allBtn]}>
          <AppText style={styles.btnText}>{confirmAll ? t('qada.doneAllConfirm', { n: localizeDigits(count, digits) }) : t('qada.doneAll')}</AppText>
        </Pressable>
      ) : null}
      <View style={[styles.rows, { height: Math.min(listHeight, maxList) }]}>
        <FlashList
          data={rows}
          keyExtractor={(r) => String(r.id)}
          extraData={done}
          initialScrollIndex={hotIndex}
          onContentSizeChange={(_, h) => setListHeight(h)}
          ItemSeparatorComponent={Gap}
          nestedScrollEnabled
          renderItem={({ item: r }) => {
            const isDone = done.has(r.id);
            const isHot = r.id === hot && !isDone;
            const name = t(`prayers.${r.prayer}`);
            return (
              <View style={[styles.row, isDone && styles.rowDone, isHot && styles.rowHot]}>
                <Bud done={isDone} />
                <View style={styles.rowText}>
                  <AppText style={styles.rowName}>{name}</AppText>
                  <AppText style={styles.rowDay}>{label(r)}</AppText>
                  {isHot && gate ? <AppText style={styles.why}>{t('qada.why')}</AppText> : null}
                </View>
                {isDone ? (
                  <AppText accessibilityLabel={t('qada.rowDone')} style={styles.check}>
                    ✓
                  </AppText>
                ) : (
                  <Pressable accessibilityRole="button" accessibilityLabel={`${t('qada.done')} ${name}`} onPress={() => finish(r.id)} style={styles.btn}>
                    <AppText style={styles.btnText}>{t('today.qadaDone')}</AppText>
                  </Pressable>
                )}
              </View>
            );
          }}
        />
      </View>
      <TextButton label={t('onb.later')} onPress={onClose} />
    </>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    center: { alignItems: 'center', gap: 12 },
    title: {
      fontFamily: fonts.bold,
      fontSize: 22,
      lineHeight: 33,
      color: colors.textStrong,
      textAlign: 'center',
    },
    body: {
      fontSize: 15,
      lineHeight: 25,
      color: colors.textMuted,
      textAlign: 'center',
    },
    src: {
      alignSelf: 'stretch',
      alignItems: 'center',
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 14,
      backgroundColor: 'rgba(143,211,174,0.08)',
      borderWidth: 1,
      borderColor: 'rgba(143,211,174,0.22)',
    },
    verse: {
      fontSize: 14,
      lineHeight: 24,
      color: '#C9D8CF',
      textAlign: 'center',
    },
    verseSrc: { fontSize: 12, lineHeight: 18, color: '#8FA19A' },
    allBtn: { alignSelf: 'stretch', minHeight: 48, justifyContent: 'center' },
    rows: { alignSelf: 'stretch' },
    gap: { height: 8 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 8,
      paddingHorizontal: 12,
      minHeight: 64,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.22)',
      backgroundColor: 'rgba(255,255,255,0.025)',
    },
    rowDone: { opacity: 0.62 },
    rowHot: {
      borderColor: 'rgba(240,207,133,0.65)',
      backgroundColor: 'rgba(240,207,133,0.07)',
    },
    rowText: { flex: 1 },
    rowName: {
      fontFamily: fonts.semibold,
      fontSize: 17,
      lineHeight: 25,
      color: colors.text,
    },
    rowDay: { fontSize: 13, lineHeight: 19, color: colors.textSubtle },
    why: { fontSize: 12, lineHeight: 18, color: colors.gold },
    bud: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: 'rgba(156,138,99,0.22)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    budDone: { backgroundColor: 'rgba(143,211,174,0.22)' },
    check: { fontSize: 20, lineHeight: 28, color: '#8FD3AE' },
    btn: {
      minWidth: 76,
      height: 44,
      paddingHorizontal: 16,
      borderRadius: 22,
      backgroundColor: colors.gold,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnText: {
      fontFamily: fonts.bold,
      fontSize: 15,
      lineHeight: 22,
      color: '#1A1F18',
    },
  }),
);
