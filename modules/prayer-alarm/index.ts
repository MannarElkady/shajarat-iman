/** The full adhan on iPhone, as a system alarm (iOS 26.1 and later). Elsewhere every call is a no-op. */
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

export type AlarmRequest = { atMs: number; title: string; openTitle: string; sound: string };

/** One notification button the person pressed while the app was closed. */
export type KeptAnswer = { action: string; date: string; prayer: string; prayedStatus: 'prayed' | 'late'; windowEndMs: number; atMs: number };

type Native = {
  drainAnswers(): KeptAnswer[];
  screenTurn(): number;
  isSupported(): boolean;
  isAllowed(): boolean;
  requestPermission(): Promise<boolean>;
  replace(requests: AlarmRequest[]): Promise<number>;
};

const native = Platform.OS === 'ios' ? requireOptionalNativeModule<Native>('PrayerAlarm') : null;

export const PrayerAlarm = {
  screenTurn: (): number => native?.screenTurn?.() ?? 0,
  drainAnswers: (): KeptAnswer[] => native?.drainAnswers?.() ?? [],
  supported: () => native?.isSupported() ?? false,
  allowed: () => native?.isAllowed() ?? false,
  requestPermission: async () => (await native?.requestPermission()) ?? false,
  replace: async (requests: AlarmRequest[]) => (await native?.replace(requests)) ?? 0,
};
