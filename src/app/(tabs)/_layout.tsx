import { Redirect } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { getOnbStep } from '@/features/onboarding/steps';
import { useAppStore } from '@/state/appStore';

import { CenterDrawer } from '@/ui/components/center/CenterDrawer';
import { useCenterStore } from '@/ui/components/center/store';
import { GlassTabBar, TabButton } from '@/ui/components/GlassTabBar';
import { CrescentIcon, LanternIcon, OrchardIcon, PathIcon, SunIcon } from '@/ui/components/Icons';
import { ramadanState } from '@/features/ramadan/ramadan';
import { loadRamadanCtx } from '@/features/ramadan/ramadanRepo';
import { localDayKey } from '@/lib/dates';

/** «ما ينتظرك»: above the tab bar, with what Today says it holds. */
function Center() {
  const content = useCenterStore((s) => s.content);
  return content ? <CenterDrawer {...content} /> : null;
}

/** Three tabs, Today in the middle (design §٤٢): My journey · Today · Orchard (D158). Settings opens from the gear icon. */
export default function TabsLayout() {
  const { t } = useTranslation();
  const onboarded = useAppStore((s) => s.onboarded);
  // Ramadan (M7): the bar wears lantern and crescent icons.
  const ramadan = ramadanState(localDayKey(new Date()), loadRamadanCtx()).phase === 'ramadan';
  // Until onboarding is finished, resume it at the saved step (F01).
  if (!onboarded) return <Redirect href={`/${getOnbStep()}`} />;
  return (
    <GestureHandlerRootView style={styles.root}>
      <Tabs>
        <TabSlot />
        <TabList asChild>
          <GlassTabBar>
            <TabTrigger name="journey" href="/journey" asChild>
              <TabButton label={t('tabs.journey')} icon={(c) => (ramadan ? <CrescentIcon color={c} /> : <PathIcon color={c} />)} />
            </TabTrigger>
            <TabTrigger name="index" href="/" asChild>
              <TabButton label={t('tabs.today')} icon={(c) => (ramadan ? <LanternIcon color={c} /> : <SunIcon color={c} />)} />
            </TabTrigger>
            <TabTrigger name="more" href="/more" asChild>
              <TabButton label={t('tabs.more')} icon={(c) => <OrchardIcon color={c} />} />
            </TabTrigger>
          </GlassTabBar>
        </TabList>
      </Tabs>
      <Center />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
