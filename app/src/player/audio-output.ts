// The AudioOutput over expo-audio, with no React Native import, so the tests run it on a fake native player.
// adapters.ts gives it expo-audio's createAudioPlayer.
import { audioStatus, type AudioOutput, type AudioStatus } from './player';

/** The part of expo-audio's AudioPlayer this uses. */
export interface NativePlayer {
  addListener(event: 'playbackStatusUpdate', listener: (status: { playing: boolean; isLoaded: boolean; didJustFinish: boolean; error?: unknown }) => void): { remove(): void };
  play(): void;
  pause(): void;
  seekTo(seconds: number, toleranceMillisBefore?: number, toleranceMillisAfter?: number): Promise<void>;
  readonly currentTime: number;
  volume: number;
  setActiveForLockScreen(active: boolean, metadata?: { title?: string; artist?: string }, options?: { showSeekBackward?: boolean; showSeekForward?: boolean; isLiveStream?: boolean }): void;
  clearLockScreenControls(): void;
  remove(): void;
  release(): void;
}

/**
 * One native player per load. expo-audio's status names no source (its load error comes once, on AVPlayerItem
 * .failed, and says nothing of which item), so with one player replaced in place a late error from the last night
 * could not be told from this one's. Here each native player's statuses carry the number of the load that made it,
 * and the last one is stopped, unsubscribed and released before the next is made.
 */
export function audioOutput(create: (uri: string) => NativePlayer, options: { web: boolean }): AudioOutput {
  let player: NativePlayer | null = null;
  let subscription: { remove(): void } | null = null;
  let loads = 0;
  // Our own view of "this load's source is ready".
  let ready = false;
  let volume = 1;
  const listeners = new Set<(status: AudioStatus) => void>();
  const drop = () => {
    if (!player) return;
    subscription?.remove();
    player.pause();
    player.clearLockScreenControls();
    player.remove();
    player.release();
    player = null;
    subscription = null;
  };
  return {
    load(uri, title, allowSeek) {
      drop();
      const load = ++loads;
      ready = false;
      const next = create(uri);
      next.volume = volume;
      subscription = next.addListener('playbackStatusUpdate', (status) => {
        if (load !== loads) return;
        if (status.isLoaded) ready = true;
        const forwarded = audioStatus(status, ready, load);
        for (const listener of listeners) listener(forwarded);
      });
      player = next;
      if (!allowSeek && options.web) {
        // Expo Web always installs seek-to when it registers a media session.
        next.clearLockScreenControls();
        return load;
      }
      next.setActiveForLockScreen(true, { title, artist: 'Peace Be Still' }, {
        showSeekBackward: allowSeek, showSeekForward: allowSeek,
        // Expo's live presentation disables native scrubbing as well as hiding skip buttons.
        isLiveStream: !allowSeek,
      });
      return load;
    },
    play: () => player?.play(),
    pause: () => player?.pause(),
    seekTo: async (seconds) => { await player?.seekTo(seconds, 0, 0); },
    get isLoaded() { return ready; },
    get currentTime() { return player?.currentTime ?? 0; },
    get volume() { return volume; },
    set volume(value: number) { volume = Math.max(0, Math.min(1, value)); if (player) player.volume = volume; },
    onStatus(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    dispose() { listeners.clear(); drop(); },
  };
}
