// The expo side of the player: expo-audio (one native player per night, audio-output.ts), expo-brightness, expo-file-system, AsyncStorage.
// Kept apart from player.ts / dimmer.ts / downloads.ts so the tests run those with fakes.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as ExpoBrightness from 'expo-brightness';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import type { Brightness } from './dimmer';
import type { DownloadFiles } from './downloads';
import { audioOutput } from './audio-output';
import type { AudioOutput, Store } from './player';

/** Once at start: plays with the ringer switch off, keeps playing when the screen locks, pauses for a call. */
export function prepareAudioSession(): Promise<void> {
  return setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
}

export function expoAudioOutput(): AudioOutput {
  return audioOutput((uri) => createAudioPlayer({ uri }, { updateInterval: 250 }), { web: Platform.OS === 'web' });
}

export const expoBrightness: Brightness = {
  get: () => ExpoBrightness.getBrightnessAsync(),
  set: (level) => ExpoBrightness.setBrightnessAsync(level),
};

export function expoDownloadFiles(): DownloadFiles {
  // The web player streams without touching the native filesystem. Resolve the
  // directory only when the offline feature actually performs a file operation.
  const folder = () => new Directory(Paths.document, 'audio');
  const file = (name: string) => new File(folder(), name);
  return {
    exists: (name) => file(name).exists,
    uri: (name) => file(name).uri,
    async download(url, name) {
      const dir = folder();
      if (!dir.exists) dir.create({ intermediates: true });
      await File.downloadFileAsync(url, file(name));
    },
    sha256: (name) => file(name).digest('SHA-256'),
    move: (from, to) => file(from).move(file(to)),
    remove: (name) => file(name).delete(),
  };
}

export const store: Store = AsyncStorage;
