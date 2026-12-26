/**
 * One frame for every card inside the app, laid out like Android's (Overlay.kt): the header and the buttons stay, only
 * the middle scrolls, and the card is never taller than the screen. Sideways the words are on one side and the answers
 * on the other.
 */
import type { ReactNode } from 'react';
import { I18nManager, Modal, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, fixed } from '@/ui/theme';

import { Branch } from './Branch';

type Props = {
  header: ReactNode;
  body: ReactNode;
  /** The answers, gold first: side by side upright, one over the other sideways. */
  buttons?: ReactNode[];
  /** Full-width pieces under the buttons (a link, the make-up strip). */
  under?: ReactNode;
  /** The branch: see `Branch`. */
  branch?: 0 | 1 | 2;
  /** Drawn over the card's end corner (✕). */
  corner?: ReactNode;
  onRequestClose: () => void;
};

export function useSideways(): boolean {
  const { width, height } = useWindowDimensions();
  return width > height;
}

export function CardFrame({ header, body, buttons = [], under, branch, corner, onRequestClose }: Props) {
  const insets = useSafeAreaInsets();
  const side = useSideways();
  const pad = {
    paddingTop: insets.top + 12,
    paddingBottom: insets.bottom + 12,
    paddingLeft: Math.max(12, insets.left),
    paddingRight: Math.max(12, insets.right),
  };
  const words = (
    <View style={[styles.words, side && styles.wordsSide]}>
      <View style={[styles.header, side && styles.headerSide]}>{header}</View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
        {body}
      </ScrollView>
    </View>
  );
  const foot = buttons.length || under ? (
    <>
      {buttons.length ? (
        <View style={side ? styles.stack : styles.row}>
          {buttons.map((b, i) => (
            <View key={i} style={side ? null : { flex: i === 0 ? 1.2 : 1 }}>
              {b}
            </View>
          ))}
        </View>
      ) : null}
      {under}
    </>
  ) : null;
  return (
    <Modal transparent animationType="slide" supportedOrientations={['portrait', 'landscape']} onRequestClose={onRequestClose}>
      <View style={[styles.scrim, pad]}>
        <View style={[styles.card, side && styles.cardSide]} accessibilityViewIsModal>
          <View style={[styles.art, side && styles.artSide]} pointerEvents="none">
            <Branch kind={branch} height={side ? 81 : 118} mirror={!I18nManager.isRTL} />
          </View>
          {side ? (
            <View style={styles.columns}>
              {words}
              <ScrollView style={styles.answers} contentContainerStyle={styles.answersContent}>
                {foot}
              </ScrollView>
            </View>
          ) : (
            <>
              {words}
              {foot ? <View style={styles.footer}>{foot}</View> : null}
            </>
          )}
          {corner}
        </View>
      </View>
    </Modal>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: fixed('rgba(0,0,0,0.55)') },
    card: {
      width: '100%',
      maxWidth: 560,
      maxHeight: '100%',
      alignSelf: 'center',
      borderRadius: 28,
      borderWidth: 1,
      borderColor: 'rgba(226,189,107,0.42)',
      backgroundColor: '#10221C',
      overflow: 'hidden',
    },
    cardSide: { maxWidth: 720 },
    art: { position: 'absolute', top: 0, left: 0, right: 0, height: 118 },
    artSide: { left: undefined, right: undefined, end: 0, width: 250, height: 81 },
    columns: { flexDirection: 'row', flexShrink: 1 },
    words: { flexShrink: 1 },
    wordsSide: { flex: 1 },
    header: { paddingHorizontal: 18, paddingTop: 68 },
    headerSide: { paddingTop: 16 },
    scroll: { flexGrow: 0, flexShrink: 1 },
    body: { paddingHorizontal: 18, paddingVertical: 12, gap: 10 },
    footer: { paddingHorizontal: 18, paddingBottom: 16, gap: 10 },
    row: { flexDirection: 'row', gap: 10 },
    stack: { gap: 10 },
    answers: { flexGrow: 0, width: 250, borderStartWidth: 1, borderColor: 'rgba(169,181,174,0.16)' },
    answersContent: { flexGrow: 1, justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 84, paddingBottom: 16, gap: 10 },
  }),
);
