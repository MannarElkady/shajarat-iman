/** A gold line that shortens while the time to undo runs out. */
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

import { lc } from '@/ui/theme';

export function UndoLine({ seconds }: { seconds: number }) {
  const [rest] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(rest, { toValue: 0, duration: seconds * 1000, easing: Easing.linear, useNativeDriver: true }).start();
  }, [rest, seconds]);
  return <Animated.View style={[styles.line, { backgroundColor: lc('#F0CF85'), transform: [{ scaleX: rest }] }]} />;
}

const styles = StyleSheet.create({ line: { height: 2, borderRadius: 1 } });
