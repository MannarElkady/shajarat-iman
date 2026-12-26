/**
 * The cards that never ask about a prayer, inside the iPhone app: azkar (with its beads), «حديث اليوم»,
 * «أيام العذر» and the tasbeeh line. Same texts and rules as Android's (Overlay.kt).
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { OverlayEntry } from '../../../../modules/prayer-overlay';
import { AppText } from '@/ui/components/AppText';
import { fonts, makeStyles } from '@/ui/theme';

import { CardFrame } from './CardFrame';
import { Medal } from './Medal';
import { cardStyles, Glass, Gold } from './PrayerCard';

type Item = { text: string; repeat: string; n: number; src: string };

type Props = {
  entry: OverlayEntry;
  /** The azkar list was finished (by counting or «قرأتها»). */
  onRead: () => void;
  /** Follow the card's link (the hadith's page, ending «أيام العذر»). */
  onOpen: () => void;
  onClose: () => void;
};

/** A thread of up to 11 beads; a hundred turns the same 11 round. */
function Beads({ n, total }: { n: number; total: number }) {
  const beads = Math.min(total, 11);
  const done = total <= 11 ? n : Math.round((n * beads) / total);
  return (
    <View style={styles.beads}>
      {Array.from({ length: beads }, (_, i) => (
        <View key={i} style={[styles.bead, i < done && styles.beadOn]} />
      ))}
    </View>
  );
}

/** The azkar list and its state: tap an item to count it, hold to start it again. */
function useAzkar(entry: OverlayEntry, onRead: () => void) {
  const items = JSON.parse(entry.s.items || '[]') as Item[];
  const [counts, setCounts] = useState<number[]>(() => items.map(() => 0));
  const recorded = useRef(false);
  const record = () => {
    if (recorded.current) return;
    recorded.current = true;
    onRead();
  };
  const set = (i: number, n: number) => {
    const next = items.map((it, k) => (k === i ? Math.min(n, it.n) : (counts[k] ?? 0)));
    setCounts(next);
    if (next.every((c, k) => c >= items[k].n)) record();
  };
  const list = items.map((it, i) => (
    <Pressable
      key={i}
      accessibilityRole="button"
      onPress={() => {
        if (counts[i] < it.n) void Haptics.selectionAsync();
        set(i, counts[i] + 1);
      }}
      onLongPress={() => set(i, 0)}
      style={styles.item}
    >
      <View style={styles.counter}>
        <AppText style={styles.count}>{`${counts[i]}/${it.n}`}</AppText>
        <Beads n={counts[i]} total={it.n} />
      </View>
      <AppText style={cardStyles.duaText}>{it.text}</AppText>
      <AppText style={cardStyles.meta}>{`${it.repeat} · ${it.src}`}</AppText>
    </Pressable>
  ));
  return { list, record };
}

/** The tasbeeh whisper: a slim line under the status bar for the chosen seconds; a tap closes it. */
function Whisper({ entry, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [rest] = useState(() => new Animated.Value(1));
  const hold = (Number(entry.s.holdSec) || 10) * 1000;
  useEffect(() => {
    Animated.timing(rest, { toValue: 0, duration: hold, easing: Easing.linear, useNativeDriver: true }).start();
    const close = setTimeout(onClose, hold);
    return () => clearTimeout(close);
    // Once per whisper.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Pressable accessibilityRole="button" onPress={onClose} style={[styles.whisper, { top: insets.top + 8 }]}>
      <AppText numberOfLines={1} style={styles.whisperText}>
        {entry.s.text}
      </AppText>
      <Animated.View style={[styles.line, { transform: [{ scaleX: rest }] }]} />
    </Pressable>
  );
}

export function GentleCard(props: Props) {
  return props.entry.kind === 'tasbeeh' ? <Whisper {...props} /> : <Card {...props} />;
}

function Card({ entry, onRead, onOpen, onClose }: Props) {
  const s = entry.s;
  const azkar = useAzkar(entry, onRead);
  const isAzkar = entry.kind === 'azkar';
  const hadith = entry.kind === 'hadith';
  const icon = isAzkar ? (s.time === 'evening' ? 'moon' : 'sun') : hadith ? 'hadith' : entry.kind === 'fastback' ? 'lantern' : 'lotus';
  return (
    <CardFrame
      onRequestClose={onClose}
      header={
        <View style={cardStyles.header}>
          <Medal icon={icon} rose={entry.kind === 'excused'} />
          <View style={cardStyles.titles}>
            <AppText style={cardStyles.over}>{s.eyebrow}</AppText>
            <AppText accessibilityRole="header" style={cardStyles.title}>
              {s.title}
            </AppText>
          </View>
        </View>
      }
      body={
        isAzkar ? (
          azkar.list
        ) : (
          <>
            {hadith ? (
              <View style={styles.item}>
                <AppText style={cardStyles.duaText}>{s.text}</AppText>
                <AppText style={cardStyles.meta}>{s.source}</AppText>
              </View>
            ) : (
              <AppText style={cardStyles.line}>{s.body}</AppText>
            )}
            <AppText style={cardStyles.note}>{s.note}</AppText>
          </>
        )
      }
      buttons={
        isAzkar
          ? [
              <Gold
                key="gold"
                label={s.read}
                onPress={() => {
                  azkar.record();
                  onClose();
                }}
              />,
              <Glass key="glass" label={s.later} onPress={onClose} />,
            ]
          : [<Gold key="gold" label={hadith ? s.read : s.yes} onPress={onOpen} />, <Glass key="glass" label={hadith ? s.ok : s.no} onPress={onClose} />]
      }
    />
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    item: { gap: 4, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(169,181,174,0.18)', backgroundColor: 'rgba(255,255,255,0.035)' },
    counter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    count: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 18, color: '#F0CF85' },
    beads: { flexDirection: 'row', gap: 2 },
    bead: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(240,207,133,0.55)', backgroundColor: '#1D3A2E' },
    beadOn: { backgroundColor: '#F0CF85', borderColor: '#FFF3C4' },
    whisper: {
      position: 'absolute',
      left: 12,
      right: 12,
      height: 56,
      zIndex: 10,
      justifyContent: 'center',
      paddingHorizontal: 16,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.45)',
      backgroundColor: '#10221C',
      overflow: 'hidden',
    },
    whisperText: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 26, color: '#F6F3EA', textAlign: 'center' },
    line: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: '#F0CF85' },
  }),
);
