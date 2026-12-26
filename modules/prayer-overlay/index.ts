import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

/** One prayer card for the native scheduler (F10). All texts are already localized. */
export type OverlayEntry = {
  id: string;
  /** 'YYYY-MM-DD|prayer' */
  key: string;
  date: string;
  prayer: string;
  kind: 'adhan' | 'reask' | 'followup' | 'anchor' | 'quran' | 'nafl' | 'azkar' | 'tasbeeh' | 'mute' | 'friday' | 'live' | 'excused' | 'hadith' | 'fastback';
  atMs: number;
  windowEndMs: number;
  rtl: boolean;
  prayedStatus: 'prayed' | 'late';
  s: Record<string, string>;
};

export type NativeAnswer = {
  date: string;
  prayer: string;
  status: 'prayed' | 'late' | 'qada_pending';
  source: 'overlay' | 'notification';
  atMs: number;
};

/** state: loading | playing | ended | error (with `code`: network | failed). */
export type RecitationEvent = { state: 'loading' | 'playing' | 'ended' | 'error'; key: string; code: string };

type Native = {
  screenTurn(): number;
  canDrawOverlays(): boolean;
  canScheduleExact(): boolean;
  openOverlaySettings(): void;
  muteCanChange(): boolean;
  muteUntil(): number;
  endMute(): void;
  openPolicySettings(): void;
  liveUpdatesAllowed(): boolean;
  openLiveSettings(): void;
  batteryAllowed(): boolean;
  openBatterySettings(): void;
  scheduleAlarms(json: string, channelName: string): number;
  cancelAll(): void;
  drainAnswers(): string;
  drainAzkar(): string;
  markLogged(keys: string[]): void;
  markPrayed(keys: string[]): void;
  markMadeUp(keys: string[]): void;
  preview(json: string): void;
  previewSound(sound: string, customPath: string | null, volume?: number): void;
  setPreviewVolume(volume: number): void;
  stopSound(): void;
  stopPreview(): void;
  addListener(event: 'onPreviewChange', listener: (e: { playing: boolean }) => void): { remove(): void };
  playAyah(verseKey: string, reciter: string): void;
  stopAyah(): void;
  addListener(event: 'onRecitation', listener: (e: RecitationEvent) => void): { remove(): void };
  reloadApp(): boolean;
  dismiss(): void;
  setWidgetData(json: string): void;
};

// Android only; elsewhere (web, tests) every call is a harmless no-op.
const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('PrayerOverlay') : null;

export const PrayerOverlay = {
  screenTurn: (): number => native?.screenTurn?.() ?? 0,
  available: !!native,
  canDrawOverlays: () => native?.canDrawOverlays() ?? false,
  canScheduleExact: () => native?.canScheduleExact() ?? false,
  openOverlaySettings: () => native?.openOverlaySettings(),
  /** «صمت الصلاة»: may this app change the ringer (Do Not Disturb access)? An older native build says no. */
  muteCanChange: (): boolean => {
    try {
      return native?.muteCanChange() ?? false;
    } catch {
      return false;
    }
  },
  /** When the phone is kept quiet until (ms), or 0 when this feature has not muted it. */
  muteUntil: (): number => {
    try {
      return native?.muteUntil() ?? 0;
    } catch {
      return 0;
    }
  },
  endMute: () => {
    try {
      native?.endMute();
    } catch {
      /* older native build */
    }
  },
  openPolicySettings: () => native?.openPolicySettings(),
  /** May the app work in the background? An older native build or another platform says yes (nothing to fix there). */
  batteryAllowed: (): boolean => {
    try {
      return native?.batteryAllowed() ?? true;
    } catch {
      return true;
    }
  },
  openBatterySettings: () => {
    try {
      native?.openBatterySettings();
    } catch {
      /* older native build */
    }
  },
  /** Android 16+: may this app post Live Updates (the always-on display)? An older native build or Android gives false. */
  liveUpdatesAllowed: (): boolean => {
    try {
      return native?.liveUpdatesAllowed() ?? false;
    } catch {
      return false;
    }
  },
  /** Opens the system page for Live Updates (or the app's notification settings). */
  openLiveSettings: () => {
    try {
      native?.openLiveSettings();
    } catch {
      /* older native build */
    }
  },
  schedule: (entries: OverlayEntry[], channelName: string) => native?.scheduleAlarms(JSON.stringify(entries), channelName) ?? 0,
  cancelAll: () => native?.cancelAll(),
  drainAnswers: (): NativeAnswer[] => JSON.parse(native?.drainAnswers() ?? '[]'),
  /** Azkar lists finished on the overlay card ('date|morning' / 'date|evening'). An older native build without it gives none. */
  drainAzkar: (): string[] => {
    try {
      return JSON.parse(native?.drainAzkar?.() ?? '[]');
    } catch {
      return [];
    }
  },
  markLogged: (keys: string[]) => native?.markLogged(keys),
  markPrayed: (keys: string[]) => native?.markPrayed(keys),
  /** Make-ups already done: the reminder strip skips them. */
  markMadeUp: (keys: string[]) => native?.markMadeUp(keys),
  preview: (entry: OverlayEntry) => native?.preview(JSON.stringify(entry)),
  /** `volume` is the 0..1 app gain (D144). An older native build without the argument still plays (full level). */
  previewSound: (sound: string, customPath?: string | null, volume = 1) => {
    try {
      native?.previewSound(sound, customPath ?? null, volume);
    } catch {
      native?.previewSound(sound, customPath ?? null);
    }
  },
  setPreviewVolume: (volume: number) => {
    try {
      native?.setPreviewVolume(volume);
    } catch {
      // older native build: the slider still saves, the live level just waits for the next ▶
    }
  },
  stopSound: () => native?.stopSound(),
  /** Stops only the Settings preview (■, or leaving the screen); a real adhan keeps playing. */
  stopPreview: () => native?.stopPreview(),
  /** Settings ▶ / ■: `listener(true)` when a preview starts, `listener(false)` when it ends. Returns unsubscribe. */
  onPreviewChange: (listener: (playing: boolean) => void) => {
    const sub = native?.addListener('onPreviewChange', (e) => listener(e.playing));
    return () => sub?.remove();
  },
  /** Recite one ayah («2:255») with a reciter folder from `features/quran/reciters.ts`. */
  playAyah: (verseKey: string, reciter: string) => native?.playAyah(verseKey, reciter),
  stopAyah: () => native?.stopAyah(),
  onRecitation: (listener: (e: RecitationEvent) => void) => {
    const sub = native?.addListener('onRecitation', listener);
    return () => sub?.remove();
  },
  /** Restarts the JavaScript side without closing the app; false when it could not (an older native build). */
  reloadApp: (): boolean => {
    try {
      return native?.reloadApp() ?? false;
    } catch {
      return false;
    }
  },
  dismiss: () => native?.dismiss(),
  /** The home-screen widgets' data (D98); the widgets redraw at once. */
  setWidgetData: (json: string) => native?.setWidgetData(json),
};
