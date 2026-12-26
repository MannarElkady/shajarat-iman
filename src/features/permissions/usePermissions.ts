/** What the phone allows the app, re-read when the person comes back from the system pages. Onboarding and Settings share it. */
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { PrayerAlarm } from '../../../modules/prayer-alarm';
import { PrayerOverlay } from '../../../modules/prayer-overlay';
import { getMute } from '@/features/mute/plan';
import { getLiveNext } from '@/notifications/liveNext';
import { usePrayerStore } from '@/state/prayerStore';
import { useSoundStore } from '@/state/soundStore';

export type PermissionId = 'battery' | 'notifications' | 'exact' | 'overlay' | 'live' | 'dnd' | 'alarms' | 'activities';

/** `ok` null = the phone does not tell the app; `needed` = without it the adhan or its card may not come. */
export type Permission = { id: PermissionId; ok: boolean | null; needed: boolean };

const android = Platform.OS === 'android';

/** The rows of this phone, from what is known without asking the system asynchronously, plus the notification answer. */
export function listPermissions(notifications: boolean): Permission[] {
  if (!android) {
    const out: Permission[] = [{ id: 'notifications', ok: notifications, needed: true }];
    if (PrayerAlarm.supported()) out.push({ id: 'alarms', ok: PrayerAlarm.allowed(), needed: false });
    out.push({ id: 'activities', ok: null, needed: false });
    return out;
  }
  if (!PrayerOverlay.available) return [{ id: 'notifications', ok: notifications, needed: true }];
  const out: Permission[] = [
    { id: 'battery', ok: PrayerOverlay.batteryAllowed(), needed: true },
    { id: 'notifications', ok: notifications, needed: true },
    { id: 'exact', ok: PrayerOverlay.canScheduleExact(), needed: true },
    { id: 'overlay', ok: PrayerOverlay.canDrawOverlays(), needed: true },
  ];
  if (Number(Platform.Version) >= 36) out.push({ id: 'live', ok: PrayerOverlay.liveUpdatesAllowed(), needed: getLiveNext() });
  out.push({ id: 'dnd', ok: PrayerOverlay.muteCanChange(), needed: getMute().on });
  return out;
}

export const missing = (list: Permission[]) => list.filter((p) => p.needed && p.ok === false);

export function usePermissions() {
  const [granted, setGranted] = useState<boolean | null>(null);
  const [turn, setTurn] = useState(0);

  const read = useCallback(
    () =>
      Notifications.getPermissionsAsync()
        .catch(() => null)
        .then((p) => {
          setGranted(!!p?.granted);
          setTurn((n) => n + 1);
        }),
    [],
  );

  useEffect(() => {
    void read();
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      void read();
      void usePrayerStore.getState().refresh();
    });
    return () => sub.remove();
  }, [read]);

  /** Asks, or opens the system page. Returns false only when a system question was refused. */
  const request = async (id: PermissionId): Promise<boolean> => {
    try {
      if (id === 'notifications') {
        const p = await Notifications.requestPermissionsAsync();
        setGranted(p.granted);
        if (p.granted) void usePrayerStore.getState().refresh();
        else if (!p.canAskAgain) await Linking.openSettings();
        return p.granted;
      }
      // Android 14+ denies exact alarms by default; without them the cards may come late (F07 rule 5).
      if (id === 'exact') await Notifications.requestExactAlarmPermissionsAsync();
      else if (id === 'overlay') PrayerOverlay.openOverlaySettings();
      else if (id === 'battery') PrayerOverlay.openBatterySettings();
      else if (id === 'live') PrayerOverlay.openLiveSettings();
      else if (id === 'dnd') PrayerOverlay.openPolicySettings();
      else if (id === 'activities') await Linking.openSettings();
      else if (id === 'alarms') {
        if (!(await PrayerAlarm.requestPermission())) return false;
        useSoundStore.getState().setOnSilent(true);
      }
      await read();
      return true;
    } catch {
      // The system page could not be opened; the app still works without it.
      return true;
    }
  };

  // Not known until the notification answer is read; `turn` makes a re-read redraw the native answers.
  const list = granted === null || turn === 0 ? [] : listPermissions(granted);
  return { list, request, ok: (id: PermissionId) => list.find((p) => p.id === id)?.ok ?? false };
}
