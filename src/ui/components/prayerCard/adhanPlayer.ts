/** The adhan inside the app: iPhone only (Android's card has its own player in the native module). */
export type AdhanPlayback = {
  /** The chosen sound ('full', 'short', 'tone', 'voice:x', 'silent') and the person's own file, if any. */
  sound: string;
  customPath: string | null;
  /** Seconds already passed since the prayer time. */
  from: number;
  onSilent: boolean;
  volume: number;
  /** 0–1 while playing; null when it ended or could not play. */
  onProgress: (progress: number | null) => void;
};

export type AdhanPlayer = { stop: () => void; setVolume: (volume: number) => void };

export function playAdhan(a: AdhanPlayback): AdhanPlayer {
  a.onProgress(null);
  return { stop: () => undefined, setVolume: () => undefined };
}
