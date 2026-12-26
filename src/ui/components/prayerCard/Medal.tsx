/** The round icon beside a card's title, the same line drawings as Android's (Art.kt). */
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { lc, makeStyles } from '@/ui/theme';

const ICONS = {
  speaker: 'M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',
  clock: 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18M12 7v5l3 2',
  leaf: 'M5 19c8 0 14-6 14-14-8 0-14 6-14 14zM5 19l7-7',
  sprout: 'M12 21v-9M12 12C7 12 5 9 5 5c5 0 7 3 7 7zM12 15c4 0 6-2 6-6-4 0-6 2-6 6z',
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  book: 'M2 5c3-1.5 6-1.5 10 1 4-2.5 7-2.5 10-1v14c-3-1.5-6-1.5-10 1-4-2.5-7-2.5-10-1zM12 6v14',
  hadith: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6M9 11h4',
  lantern: 'M12 2v3M8 5h8l-1.5 2.5h-5zM7.5 7.5h9v9.5L12 21l-4.5-4zM12 10v6',
  lotus: 'M12 4.5c2.1 2.2 3.1 4.6 3.1 7.1 0 2.6-1.3 4.6-3.1 5.9-1.8-1.3-3.1-3.3-3.1-5.9 0-2.5 1-4.9 3.1-7.1zM8.9 9.6C6.2 9.8 4.3 11.6 4 14.3c1.7 2.4 4.7 3.4 8 3.2M15.1 9.6c2.7.2 4.6 2 4.9 4.7-1.7 2.4-4.7 3.4-8 3.2M5 20.5h14',
};
export type MedalIcon = keyof typeof ICONS;

export function Medal({ icon, rose = false }: { icon: MedalIcon; rose?: boolean }) {
  return (
    <View style={[styles.medal, rose && styles.rose]}>
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={lc(rose ? '#F4B6A8' : '#F0CF85')} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d={ICONS[icon]} />
      </Svg>
    </View>
  );
}

const styles = makeStyles(() =>
  StyleSheet.create({
    medal: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#24473A' },
    rose: { backgroundColor: '#4A2F30' },
  }),
);
