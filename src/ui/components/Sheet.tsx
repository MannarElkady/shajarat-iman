import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { gradients, makeStyles, lcs } from '@/ui/theme';

/**
 * The D bottom sheet (D-Qada, D-PillInfo, D-PlanEdit): a dimmed backdrop and a rounded,
 * gold-edged panel with a grab handle. Tapping outside or Back closes it.
 */
export function Sheet({
  visible,
  onClose,
  children,
  contentStyle,
  art,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** Drawn on the dimmed area above the sheet (D-Invite, D-Awaken). */
  art?: ReactNode;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  // Never taller than the screen (a phone on its side): what does not fit scrolls under the handle.
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} style={styles.backdrop} />
        {art ? (
          // With artwork the mockups hide the screen behind: a solid night ground (touches pass through).
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <LinearGradient colors={gradients.ground} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
            <View style={styles.art}>{art}</View>
          </View>
        ) : null}
        {/* A top border on a rounded view draws as a straight line on Android, so the gold edge is a 1 px rim behind the panel. */}
        <View style={[styles.rim, { maxHeight: height - insets.top - 8 }]}>
          <LinearGradient colors={lcs(['rgba(20,38,31,0.98)', 'rgba(11,22,19,0.99)'] as const)} style={[styles.panel, { paddingBottom: 30 + insets.bottom }]}>
            <View style={styles.handle} />
            <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, contentStyle]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" overScrollMode="never" bounces={false}>
              {children}
            </ScrollView>
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    root: { flex: 1, justifyContent: 'flex-end' },
    backdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: 'rgba(4,10,8,0.55)',
    },
    art: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      alignItems: 'center',
    },
    rim: {
      flexShrink: 1,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      overflow: 'hidden',
      paddingTop: 1,
      backgroundColor: 'rgba(240,207,133,0.45)',
    },
    panel: {
      flexShrink: 1,
      width: '100%',
      maxWidth: 640,
      alignSelf: 'center',
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      paddingTop: 12,
      paddingHorizontal: 20,
      gap: 12,
    },
    handle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: 'rgba(255,255,255,0.25)',
    },
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { gap: 14 },
  }),
);
