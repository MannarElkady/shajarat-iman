/**
 * The prayer card inside the app (iPhone, which allows no card over other apps). It shows the same
 * texts, buttons and rules as Android's card (Overlay.kt), in the approved layout (CardFrame): the duas
 * as tabs; «تراجع» and ✕ once answered.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { OverlayEntry } from '../../../../modules/prayer-overlay';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { AppText } from '@/ui/components/AppText';
import { fonts, makeStyles } from '@/ui/theme';

import { CardFrame, useSideways } from './CardFrame';
import { Medal, Sprig, type MedalIcon } from './Medal';
import { UndoLine } from './UndoLine';

export type CardStatus = 'prayed' | 'late' | 'qada_pending';
export type SunnahChip = { key: string; title: string; line: string };

type Props = {
  entry: OverlayEntry;
  /** Returned to Android's comeback card: the previous prayer was missed. */
  comeback: boolean;
  /** 0–1 while the adhan plays, else null. */
  progress: number | null;
  onStop: () => void;
  onClose: () => void;
  onAnswer: (status: CardStatus) => void;
  onUndo: () => void;
  onSunnah: (key: string) => void;
  /** The make-up reminder line and what its button does; null = none. */
  makeUp: { text: string; open: () => void } | null;
  /** Tonight's story under an answered Isha; `missing` names the prayer still needed. Null = none. */
  story: { missing: string | null; open: () => void } | null;
};

type Dua = { tab: string; text: string; meta: string; note?: string };

/** The duas of a card, the one that fits the moment first. */
export function duasOf(e: OverlayEntry, comeback: boolean): Dua[] {
  const s = e.s;
  const wudu = { tab: s.wuduTitle, text: s.wuduText, meta: s.wuduMeta };
  // Duha and Qiyam carry no duas.
  if (comeback || (e.kind !== 'adhan' && e.kind !== 'reask')) return [wudu].filter((d) => d.text);
  const inPrayer = { tab: s.prayerDuaTitle, text: s.prayerDuaText, meta: s.prayerDuaMeta };
  const after = e.kind === 'adhan' ? [{ tab: s.duaLabel, text: s.duaText, meta: s.duaSource }] : [];
  return [...after, inPrayer, wudu].filter((d) => d.text);
}

export function PrayerCard({ entry, comeback, progress, onStop, onClose, onAnswer, onUndo, onSunnah, makeUp, story }: Props) {
  const s = entry.s;
  const side = useSideways();
  const [tab, setTab] = useState(0);
  const [answered, setAnswered] = useState<CardStatus | null>(null);
  const [left, setLeft] = useState(0);
  const [ticked, setTicked] = useState<string[]>([]);
  const qada = answered === 'qada_pending';
  const followUpKind = entry.kind === 'followup';
  const sunnah: SunnahChip[] = answered && !qada ? (JSON.parse(s.sunnah || '[]') as SunnahChip[]) : [];
  const showStory = answered && !qada ? story : null;

  // The time to undo runs down; then the card closes by itself (later when there is more to read on it).
  const undoSec = Number(s.undoSec) || 10;
  const stays = showStory ? Math.max(30, undoSec) : sunnah.length ? Math.max(12, undoSec + 4) : undoSec;
  useEffect(() => {
    if (!answered) return;
    const tick = setInterval(() => setLeft((n) => n - 1), 1000);
    const close = setTimeout(onClose, stays * 1000);
    return () => {
      clearInterval(tick);
      clearTimeout(close);
    };
    // The close time is fixed when the answer is given.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answered]);

  const answer = (status: CardStatus) => {
    onStop();
    setLeft(undoSec);
    setAnswered(status);
    onAnswer(status);
  };
  const icon: MedalIcon = answered ? (qada ? 'wilted' : 'new') : comeback ? 'back' : followUpKind ? 'bud' : entry.kind === 'anchor' || entry.kind === 'nafl' ? 'clock' : 'speaker';
  const leave = () => {
    onStop();
    onClose();
  };

  const playing = progress !== null && !answered;
  const plain = entry.kind === 'adhan' && !comeback;
  const followUp = entry.kind === 'followup';
  const duas = duasOf(entry, comeback).map((d) => (playing && d.tab === s.duaLabel ? { ...d, note: s.duaLabelPlaying } : d));
  const open = Math.min(tab, duas.length - 1);

  const title = answered
    ? s[qada ? 'qadaDoneTitle' : comeback ? 'comebackDoneTitle' : 'doneTitle']
    : comeback
      ? s.comebackTitle
      : s.title;
  const over = answered
    ? s[qada ? 'qadaDoneSub' : comeback ? 'comebackDoneSub' : 'doneSub']
    : comeback
      ? s.comebackEyebrow
      : followUp
        ? s.subtitle
        : s.eyebrow;

  const storyHint = showStory && !showStory.missing && s.storyHint ? s.storyHint : s.undoHint;
  const header = (
    <View style={cardStyles.header}>
      <Medal icon={icon} />
      <View style={cardStyles.titles}>
        {answered ? null : <AppText style={cardStyles.over}>{over}</AppText>}
        <AppText accessibilityRole="header" style={cardStyles.title}>
          {title}
        </AppText>
        {answered ? <AppText style={qada ? cardStyles.doneSubQada : cardStyles.doneSub}>{over}</AppText> : null}
      </View>
      {playing ? (
        <Pressable accessibilityRole="button" onPress={onStop} style={cardStyles.stop}>
          <AppText style={cardStyles.stopText}>{s.stop}</AppText>
        </Pressable>
      ) : null}
      {answered && left > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setAnswered(null);
            onUndo();
          }}
          style={cardStyles.stop}
        >
          <AppText style={cardStyles.stopText}>{`↶ ${s.undo} ${localizeDigits(left, useAppStore.getState().digits)}`}</AppText>
        </Pressable>
      ) : null}
    </View>
  );

  const body = !answered ? (
    <>
      {playing ? (
        <View style={cardStyles.track}>
          <View style={[cardStyles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      ) : null}
      {s.anchor ? <AppText style={cardStyles.note}>{s.anchor}</AppText> : null}
      {comeback ? <AppText style={cardStyles.line}>{s.comebackBody}</AppText> : null}
      {(entry.kind === 'anchor' && s.bodyCue) || entry.kind === 'nafl' ? <AppText style={cardStyles.line}>{`${s.bodyPre}${s.bodyCue}${s.bodyPost}`}</AppText> : null}
      {playing && s.repeatLine ? <AppText style={cardStyles.line}>{s.repeatLine}</AppText> : null}
      <Duas list={duas} open={open} onOpen={setTab} />
      {comeback ? <AppText style={cardStyles.foot}>{s.comebackFooter}</AppText> : null}
      {entry.kind === 'anchor' && s.soundNote ? <AppText style={cardStyles.foot}>{s.soundNote}</AppText> : null}
    </>
  ) : (
    <>
      {left > 0 ? <UndoLine seconds={undoSec} /> : null}
      {left > 0 ? <AppText style={cardStyles.note}>{storyHint}</AppText> : null}
      {showStory ? (
        <View style={cardStyles.story}>
          <Medal icon={showStory.missing ? 'moon' : 'book'} />
          <View style={cardStyles.titles}>
            <AppText style={cardStyles.duaTitle}>{showStory.missing ? s.storyGateTitle : s.storyReady}</AppText>
            <AppText style={cardStyles.meta}>{showStory.missing ?? s.storyMeta}</AppText>
          </View>
        </View>
      ) : null}
      {sunnah.map((c) => (
        <Pressable
          key={c.key}
          accessibilityRole="checkbox"
          accessibilityLabel={s.sunnahA11y}
          accessibilityState={{ checked: ticked.includes(c.key) }}
          disabled={ticked.includes(c.key)}
          onPress={() => {
            setTicked([...ticked, c.key]);
            onSunnah(c.key);
          }}
          style={cardStyles.sunnah}
        >
          <Sprig />
          <View style={cardStyles.titles}>
            <AppText style={cardStyles.duaTitle}>{c.title}</AppText>
            <AppText style={cardStyles.meta}>{ticked.includes(c.key) ? `✓ ${s.sunnahDone}` : c.line}</AppText>
          </View>
        </Pressable>
      ))}
      {sunnah.length ? <AppText style={cardStyles.foot}>{s.sunnahHint}</AppText> : null}
    </>
  );

  const buttons = !answered
    ? [
        <Gold key="gold" label={plain ? s.prayNow : s.prayed} onPress={plain ? leave : () => answer(entry.prayedStatus)} />,
        <Glass key="glass" label={plain ? s.laterAdhan : s.later} onPress={leave} />,
      ]
    : showStory
      ? [<Gold key="story" label={showStory.missing ? s.storyMakeUp : s.storyRead} onPress={showStory.open} />]
      : [];

  const strip = makeUp && !qada && !showStory?.missing ? (
    <View style={[cardStyles.strip, side && cardStyles.stripSide]}>
      <AppText style={[cardStyles.stripText, !side && cardStyles.titles]}>{makeUp.text}</AppText>
      <Pressable accessibilityRole="button" onPress={makeUp.open} style={cardStyles.stripButton} hitSlop={6}>
        <AppText style={cardStyles.stripButtonText}>{s.makeUpOpen}</AppText>
      </Pressable>
    </View>
  ) : null;
  const qadaLink = !answered && followUp ? (
    <Pressable accessibilityRole="button" onPress={() => answer('qada_pending')} style={cardStyles.link}>
      <AppText style={cardStyles.linkText}>{s.qada}</AppText>
    </Pressable>
  ) : null;

  return (
    <CardFrame
      onRequestClose={leave}
      branch={answered && !qada ? 2 : comeback ? 1 : 0}
      header={header}
      body={body}
      buttons={buttons}
      under={qadaLink || strip ? <>{qadaLink}{strip}</> : null}
      // Once answered: ✕ closes at once, ends the time to undo and keeps the answer.
      corner={
        answered ? (
          <Pressable accessibilityRole="button" accessibilityLabel={s.close} onPress={onClose} style={cardStyles.shut}>
            <AppText style={cardStyles.shutText}>✕</AppText>
          </Pressable>
        ) : null
      }
    />
  );
}

/** One dua open at a time, chosen with tabs. All are laid on top of each other, so the card keeps its size. */
function Duas({ list, open, onOpen }: { list: Dua[]; open: number; onOpen: (i: number) => void }) {
  if (!list.length) return null;
  const alone = list.length === 1;
  return (
    <View>
      {alone ? null : (
        <View style={cardStyles.tabs} accessibilityRole="tablist">
          {list.map((d, i) => (
            <Pressable
              key={d.tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: i === open }}
              onPress={() => onOpen(i)}
              style={[cardStyles.tab, i === open && cardStyles.tabOn]}
            >
              <AppText style={[cardStyles.tabText, i === open && cardStyles.tabTextOn]}>{d.tab}</AppText>
            </Pressable>
          ))}
        </View>
      )}
      <View style={cardStyles.pile}>
        {list.map((d, i) => (
          <View
            key={d.tab}
            style={[cardStyles.pane, i > 0 && cardStyles.over100, i !== open && cardStyles.hidden]}
            accessibilityElementsHidden={i !== open}
            importantForAccessibility={i !== open ? 'no-hide-descendants' : 'auto'}
          >
            {alone ? <AppText style={cardStyles.duaName}>{d.tab}</AppText> : null}
            {d.note ? <AppText style={cardStyles.duaNote}>{d.note}</AppText> : null}
            <AppText style={cardStyles.duaText}>{d.text}</AppText>
            <AppText style={cardStyles.meta}>{d.meta}</AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

export function Gold({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={cardStyles.gold}>
      <AppText style={cardStyles.goldText}>{label}</AppText>
    </Pressable>
  );
}

export function Glass({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={cardStyles.glass}>
      <AppText style={cardStyles.glassText}>{label}</AppText>
    </Pressable>
  );
}

export const cardStyles = makeStyles(() =>
  StyleSheet.create({
    story: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(240,207,133,0.45)',
      backgroundColor: 'rgba(240,207,133,0.1)',
    },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    titles: { flex: 1 },
    over: { fontSize: 13, lineHeight: 20, color: '#F0CF85' },
    title: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 31, color: '#F6F3EA' },
    stop: {
      minHeight: 44,
      paddingHorizontal: 16,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: 'rgba(226,189,107,0.42)',
      justifyContent: 'center',
      backgroundColor: '#10221C',
    },
    stopText: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22, color: '#F0CF85' },
    track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
    fill: { height: 4, backgroundColor: '#D9A94E' },
    line: { fontSize: 16, lineHeight: 27, color: '#DCE3DE' },
    note: { fontSize: 13, lineHeight: 22, color: '#B3BFB8' },
    tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: 'rgba(169,181,174,0.2)', marginBottom: 8 },
    tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
    tabOn: { borderBottomColor: '#F0CF85' },
    tabText: { fontSize: 14, lineHeight: 22, color: '#9AA8A1', textAlign: 'center' },
    tabTextOn: { color: '#F0CF85', fontFamily: fonts.semibold },
    pile: { flexDirection: 'row', alignItems: 'flex-start' },
    pane: { width: '100%', gap: 4 },
    over100: { marginStart: '-100%' },
    hidden: { opacity: 0 },
    duaName: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 22, color: '#F0CF85' },
    duaNote: { fontSize: 13, lineHeight: 20, color: '#D9C28C' },
    duaTitle: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 22, color: '#F6F3EA' },
    duaText: { fontSize: 16, lineHeight: 30, color: '#F2EEE3' },
    meta: { fontSize: 12, lineHeight: 19, color: '#B3BFB8' },
    doneSub: { fontSize: 14, lineHeight: 22, color: '#9BE3B8' },
    doneSubQada: { fontSize: 14, lineHeight: 22, color: '#EADBB6' },
    sunnah: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(155,227,184,0.4)', backgroundColor: 'rgba(155,227,184,0.08)' },
    strip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 48,
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: 'rgba(199,168,106,0.42)',
      backgroundColor: 'rgba(199,168,106,0.08)',
    },
    stripSide: { flexDirection: 'column', alignItems: 'stretch', paddingVertical: 8 },
    stripText: { fontSize: 14, lineHeight: 20, color: '#EADBB6' },
    stripButton: { minHeight: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(240,207,133,0.6)', alignItems: 'center', justifyContent: 'center' },
    stripButtonText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 20, color: '#F0CF85' },
    gold: { flexGrow: 1, minHeight: 56, borderRadius: 28, backgroundColor: '#F0CF85', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
    goldText: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 26, color: '#14201B', textAlign: 'center' },
    glass: {
      flexGrow: 1,
      minHeight: 56,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: 'rgba(169,181,174,0.3)',
      backgroundColor: 'rgba(255,255,255,0.05)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 10,
    },
    glassText: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24, color: '#F6F3EA', textAlign: 'center' },
    link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    linkText: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22, color: '#F0CF85' },
    foot: { fontSize: 13, lineHeight: 22, color: '#C3CEC8', textAlign: 'center' },
    shut: { position: 'absolute', top: 8, end: 8, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(14,28,24,0.7)' },
    shutText: { fontSize: 18, lineHeight: 24, color: '#F6F3EA' },
  }),
);
