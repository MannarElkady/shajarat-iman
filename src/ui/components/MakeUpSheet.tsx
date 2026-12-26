import { FlashList } from '@shopify/flash-list';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { I18nManager, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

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
import { qadaBranch } from '@/features/rewards/living/pictures';
import { ShapeArt } from '@/ui/components/art/ShapeArt';
import { TreeMark } from '@/ui/components/prayerCard/Medal';
import { colors, fonts, makeStyles } from '@/ui/theme';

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

const HEAD_BOX: [number, number] = [260, 68];

function Bud({ done }: { done: boolean }) {
  return (
    <View style={[styles.bud, done && styles.budDone]}>
      <TreeMark kind={done ? 'golden' : 'wilted'} size={36} />
    </View>
  );
}

/** The list's branch: a leaf for each missed prayer (six at most, then in proportion), green once made up. */
function HeadBranch({ rows, done }: { rows: MissedPrayer[]; done: Set<number> }) {
  const n = Math.min(6, rows.length);
  const green = Math.floor((done.size * n) / Math.max(1, rows.length));
  const lives = Array.from({ length: n }, (_, i) => (rows.length <= 6 ? (done.has(rows[i].id) ? 1 : 0) : i < green ? 1 : 0));
  const key = lives.join('');
  const shapes = useMemo(() => qadaBranch([...key].map(Number)), [key]);
  return <ShapeArt shapes={shapes} box={HEAD_BOX} width={260} height={68} mirror={!I18nManager.isRTL} />;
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
      {side ? null : <HeadBranch rows={rows} done={done} />}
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
