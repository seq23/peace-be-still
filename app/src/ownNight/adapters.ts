// The phone side of a night: the bed and a recording through expo-audio (in the app's one audio session, so the
// screen can lock), the phone's own voice through expo-speech (on-device, $0, no server voice), and the recording
// files kept under the app's documents folder. Kept apart from night.ts and saved.ts so the tests run those with fakes.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo-modules-core';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { prepareAudioSession } from '../player/adapters';
import { isOwnNightPreview } from './api';
import { RECORDING_MAX_SECONDS } from './limits';
import { fadeAt, type BedOutput, type VoiceOutput } from './night';
import { createDeclarations, isDeclarationRef } from '../ownVoice/declarations';
import { backupExclude, DECLARATIONS_FOLDER, emptyNightsFolder, ensureKeptFolder, excludeKeptFolder, keptFolder } from './folder';
import { createSavedNights, recordingRef, type RemoveFile, SAVED_NIGHTS_KEY } from './saved';
import { createShelf, safeFile, type DraftShelf } from './shelf';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const BED = require('../../assets/audio/night-bed.mp3');

/** Slower and a little lower than the phone's normal voice, so it reads softly. */
export const PHONE_VOICE = { rate: 0.8, pitch: 0.95 } as const;
const speechLanguage = (lang: 'en' | 'es') => (lang === 'es' ? 'es-MX' : 'en-US');

export function bedOutput(title: string): BedOutput {
  let player: AudioPlayer | null = null;
  let listening: { remove(): void } | null = null;
  const stop = () => {
    listening?.remove();
    listening = null;
    if (!player) return;
    player.pause();
    player.clearLockScreenControls();
    player.remove();
    player = null;
  };
  return {
    start(volume, changed) {
      stop();
      player = createAudioPlayer(BED);
      player.loop = true;
      player.volume = volume;
      // The night shows on the lock screen like any session; it has no seek (it is a timed night, not a file).
      player.setActiveForLockScreen(true, { title, artist: 'Peace Be Still' }, { showSeekBackward: false, showSeekForward: false, isLiveStream: true });
      // A call, or headphones pulled out, pauses the player on the phone's side; this is how the night hears of it.
      listening = player.addListener('playbackStatusUpdate', () => changed?.());
      player.play();
    },
    playing: () => !!player?.playing,
    resume: () => { player?.play(); },
    setVolume(volume) { if (player) player.volume = Math.max(0, Math.min(1, volume)); },
    stop,
  };
}

/**
 * Whether this binary has what the feature needs. An over-the-air update reaches every phone of the same app
 * version (scripts/ota-update.sh): a binary built before Write your own night has no ExpoSpeech module and no
 * microphone question, so asking for either there would crash. Such a phone never shows the entry or the route.
 */
export const ownNightSupported = () => Platform.OS === 'web'
  || (!!requireOptionalNativeModule('ExpoSpeech') && (Platform.OS !== 'ios' || !!backupExclude()));
// Loaded on first use only, never at startup, so an older binary that reached this code by update never loads it.
const speech = () => require('expo-speech') as typeof import('expo-speech'); // eslint-disable-line @typescript-eslint/no-require-imports

export function phoneVoice(scene: string, lang: 'en' | 'es'): VoiceOutput {
  return {
    say: volume => new Promise<void>((resolve, reject) => {
      speech().speak(scene, { language: speechLanguage(lang), ...PHONE_VOICE, volume, onDone: () => resolve(), onStopped: () => resolve(), onError: error => reject(error) });
    }),
    stop: () => { void speech().stop(); },
  };
}

const FADE_STEP_MS = 50;
/** Her recording, once per saying; a file that is missing, will not play or never ends is a failed saying, never a hang. */
export function recordingVoice(ref: string, fade = false, maxSeconds: number = RECORDING_MAX_SECONDS): VoiceOutput {
  let player: AudioPlayer | null = null;
  let settle: (() => void) | null = null;
  const release = () => { player?.pause(); player?.remove(); player = null; };
  /** Stopping ends the saying too, so nothing waits on a player that is gone. */
  const stop = () => { settle?.(); release(); };
  return {
    say: volume => new Promise<void>((resolve, reject) => {
      stop();
      if (!recordingExists(ref)) { reject(new Error('RECORDING_MISSING')); return; }
      const current = createAudioPlayer({ uri: recordingUri(ref) });
      player = current;
      current.volume = fade ? 0 : volume;
      let sub: { remove(): void } | null = null;
      const easing = fade ? setInterval(() => { if (player === current) current.volume = volume * fadeAt(current.currentTime, current.duration); }, FADE_STEP_MS) : null;
      const done = (error?: unknown) => {
        if (easing) clearInterval(easing);
        clearTimeout(timer); sub?.remove(); settle = null;
        if (error) reject(error); else resolve();
      };
      const timer = setTimeout(() => done(new Error('RECORDING_TIMEOUT')), (maxSeconds + 15) * 1000);
      sub = current.addListener('playbackStatusUpdate', status => { if (status.didJustFinish) done(); });
      settle = () => done();
      try { current.play(); } catch (error) { done(error); }
    }),
    stop,
  };
}

/** A minute of her voice is about 1 MB; with less room than this the phone is as good as full. */
const ROOM_BYTES = 20_000_000;
/** False when the space cannot be read: the recording is tried, and a failed one still says so. */
export function lowOnSpace(): boolean {
  try { return Paths.availableDiskSpace < ROOM_BYTES; } catch { return false; }
}

/** Recording only on iPhone: Android keeps RECORD_AUDIO blocked (app.config.ts), so it offers the phone voice. */
export const canRecord = () => Platform.OS === 'ios';

/** The marked TEST recording, on the web preview only (app/public is part of the web export, never a store build). */
export function previewRecording(lang: 'en' | 'es'): { uri: string; seconds: number } | null {
  if (!isOwnNightPreview()) return null;
  const origin = (globalThis as { location?: Location }).location?.origin;
  if (!origin) return null;
  return { uri: `${origin}/own-night-preview/test-recording-${lang}.mp3`, seconds: lang === 'es' ? 11 : 9 };
}

const folder = keptFolder;
/**
 * The one folder for saved nights and recordings, kept out of iCloud and device backups before anything is
 * written (shelf.ts): the iPhone marks it at run time; Android leaves files/own-nights/ out by build-time rules
 * (plugins/own-night-backup.js), so there the mark is the build's. The web preview (no phone) keeps its TEST nights in the browser.
 */
const shelf = createShelf({
  ensureFolder: ensureKeptFolder,
  excludeFolder: excludeKeptFolder,
  read(name) { const file = new File(folder(), name); return file.exists ? file.textSync() : null; },
  write(name, text) { new File(folder(), name).writeSync(text); },
  move(from, to) { new File(folder(), from).moveSync(new File(folder(), to), { overwrite: true }); },
});
/** Recordings made since the app opened: one still in the editor is on no row yet, and is never swept. */
const madeNow = new Set<string>();
/**
 * Moves a finished recording from the recorder's cache into the app's own-nights folder, named for its night,
 * and returns that name. A night is found by this name alone: the folder's full path changes with app updates.
 */
export function keepRecording(from: string, nightId: string): string {
  shelf.ready();
  const name = `${nightId}-${Date.now()}.m4a`;
  const target = new File(folder(), name);
  new File(from).moveSync(target);
  if (!target.exists) throw new Error('RECORDING_NOT_KEPT');
  madeNow.add(name);
  return name;
}

const declarationsFolder = () => new Directory(folder(), DECLARATIONS_FOLDER);
function declarationsReady() {
  shelf.ready();
  const dir = declarationsFolder();
  if (!dir.exists) dir.create({ intermediates: true });
}
/** The same, for a recorded declaration: its own folder inside the kept-out one. Returns its reference. */
export function keepDeclaration(from: string): string {
  declarationsReady();
  const name = `take-${Date.now()}.m4a`;
  const target = new File(declarationsFolder(), name);
  new File(from).moveSync(target);
  if (!target.exists) throw new Error('RECORDING_NOT_KEPT');
  const ref = `${DECLARATIONS_FOLDER}/${name}`;
  madeNow.add(ref);
  return ref;
}

/** The recorder's own file in the cache, when its audio is not being kept. */
export function dropCapture(uri: string | null): void {
  try {
    const file = uri ? new File(uri) : null;
    if (file?.exists) file.delete();
  } catch { /* the phone clears its cache by itself */ }
}

/** The preview's TEST recording is a web address: nothing on the phone. */
const onWeb = (ref: string) => /^https?:/.test(ref);
/** Where a saved recording is now. Only a file in the app's own own-nights folder is ever opened or deleted. */
export function recordingUri(ref: string): string {
  if (onWeb(ref)) return ref;
  const name = recordingRef(ref);
  if ((name.includes('/') && !isDeclarationRef(name)) || !name.endsWith('.m4a')) throw new Error('NOT_OUR_FILE');
  return new File(folder(), ...name.split('/')).uri;
}
/** False also when the phone cannot say: nothing is played that was not seen. */
export function recordingExists(ref: string): boolean {
  try { return onWeb(ref) || new File(recordingUri(ref)).exists; } catch { return false; }
}
/** Deletes a recording file on this phone. */
export const removeRecording: RemoveFile = async ref => {
  if (onWeb(ref)) return;
  const file = new File(recordingUri(ref));
  if (file.exists) file.delete();
};
/** The recording files an interrupted delete or an unsaved editor may have left behind. */
function listRecordings(): string[] {
  if (!canRecord() || !folder().exists) return [];
  return folder().list().filter(entry => entry instanceof File && entry.name.endsWith('.m4a') && !madeNow.has(entry.name)).map(entry => entry.name);
}

/** Recording needs the session to allow the microphone; afterwards playback goes back to the speaker. */
export const recordingSession = (on: boolean) => on
  ? setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
  : setAudioModeAsync({ allowsRecording: false }).then(prepareAudioSession);

const DRAFT_KEY = 'peace-be-still-own-night-draft';
/** What was typed and not saved yet, so closing the app does not lose it. */
export const nightDrafts: DraftShelf = {
  load: () => (Platform.OS === 'web' ? AsyncStorage.getItem(DRAFT_KEY) : shelf.drafts.load()),
  keep: async text => { await (Platform.OS === 'web' ? AsyncStorage.setItem(DRAFT_KEY, text) : shelf.drafts.keep(text)); },
};

/** The phone's one shelf of saved nights. */
const nightStorage = () => (Platform.OS === 'web' ? AsyncStorage : shelf.storage);
export const savedNights = createSavedNights({
  getItem: key => nightStorage().getItem(key),
  setItem: (key, value) => nightStorage().setItem(key, value),
}, removeRecording, listRecordings, {
  fullPath: ref => (ref.includes('/') || !ref.endsWith('.m4a') ? ref : new File(folder(), ref).uri),
  async removeAll() {
    if (Platform.OS === 'web') { await AsyncStorage.removeItem(DRAFT_KEY); return AsyncStorage.removeItem(SAVED_NIGHTS_KEY); }
    emptyNightsFolder();
    madeNow.clear();
  },
});

const DECLARATIONS_KEY = 'peace-be-still-declarations';
const declarationFiles = safeFile({
  read(name) { const file = new File(declarationsFolder(), name); return file.exists ? file.textSync() : null; },
  write(name, text) { new File(declarationsFolder(), name).writeSync(text); },
  move(from, to) { new File(declarationsFolder(), from).moveSync(new File(declarationsFolder(), to), { overwrite: true }); },
}, 'declarations.json', 'declarations.json.tmp', text => {
  if (text === null) return false;
  try { return Array.isArray(JSON.parse(text)); } catch { return false; }
});
/** The declarations she recorded, on this phone only. The web preview keeps its TEST ones in the browser. */
export const declarations = createDeclarations({
  async read() {
    if (Platform.OS === 'web') return AsyncStorage.getItem(DECLARATIONS_KEY);
    // Reading writes nothing that matters, so a mark that fails never makes a good list look damaged.
    try { declarationsReady(); } catch { /* the next write still refuses */ }
    return declarationFiles.read();
  },
  async write(text) {
    if (Platform.OS === 'web') { await AsyncStorage.setItem(DECLARATIONS_KEY, text); return; }
    declarationsReady();
    declarationFiles.write(text);
  },
}, removeRecording, () => {
  if (!canRecord() || !declarationsFolder().exists) return [];
  return declarationsFolder().list().filter(entry => entry instanceof File && entry.name.endsWith('.m4a'))
    .map(entry => `${DECLARATIONS_FOLDER}/${entry.name}`).filter(ref => !madeNow.has(ref));
}, async () => {
  if (Platform.OS === 'web') { await AsyncStorage.removeItem(DECLARATIONS_KEY); return; }
  if (declarationsFolder().exists) declarationsFolder().delete();
});
