// The board on this phone: small copies of the pictures she picked, and their list, in board/ inside the folder that
// is left out of backups (../ownNight/folder.ts). Only the pictures she picks in the phone's own picker ever reach
// the app, so it asks for no photo access. Nothing here sends anything anywhere. The web preview keeps the same
// in the browser's storage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { BOARD_FOLDER, ensureKeptFolder, excludeKeptFolder, keptFolder } from '../ownNight/folder';
import { safeFile } from '../ownNight/shelf';
import { createBoard, isWholeList, type BoardStorage } from './book';

export const BOARD_KEY = 'peace-be-still-board';
export const BOARD_LIST = 'board.json';
/** The longest side of a kept copy: sharp full screen on a phone, and small enough for an old one. */
export const PICTURE_SIDE = 1400;

/** A build without the picker (an older binary that took this code over the air) is never offered the board. */
export const boardCanRun = () => Platform.OS === 'web'
  || (!!requireOptionalNativeModule('ExponentImagePicker') && !!requireOptionalNativeModule('ExpoImageManipulator'));

// Loaded only when used: each throws as it loads in a build that lacks it.
const picker = () => require('expo-image-picker') as typeof import('expo-image-picker');
const manipulator = () => require('expo-image-manipulator') as typeof import('expo-image-manipulator');

const folder = () => new Directory(keptFolder(), BOARD_FOLDER);
const at = (name: string) => new File(folder(), name);
/** Nothing is written unless the folder is out of backups: "stays on this phone" is never left to chance. */
function ready() {
  ensureKeptFolder();
  if (!excludeKeptFolder()) throw new Error('BACKUP_EXCLUDE_FAILED');
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true });
}

const list = safeFile({
  read(name) { const f = at(name); return f.exists ? f.textSync() : null; },
  write(name, text) { at(name).writeSync(text); },
  move(from, to) { at(from).moveSync(at(to), { overwrite: true }); },
}, BOARD_LIST, `${BOARD_LIST}.tmp`, isWholeList);

const native: BoardStorage = {
  async read() { return list.read(); },
  async write(text) { ready(); list.write(text); },
  async prepare() { ready(); },
  async keep(uri, name) {
    ready();
    const { ImageManipulator, SaveFormat } = manipulator();
    // Decoded no bigger than it is kept, so a very large photo never fills the memory. A new JPEG carries none of
    // the original's details (where and when it was taken).
    const context = ImageManipulator.manipulate(uri, { maxWidth: PICTURE_SIDE, maxHeight: PICTURE_SIDE });
    try {
      const image = await context.renderAsync();
      try {
        const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
        new File(saved.uri).moveSync(at(name));
      } finally { image.release(); }
    } finally { context.release(); }
  },
  async files() { const dir = folder(); return dir.exists ? dir.list().map(entry => entry.name) : []; },
  async remove(name) { const f = at(name); if (f.exists) f.delete(); },
};

const webPicture = (name: string) => `${BOARD_KEY}/${name}`;
const web: BoardStorage = {
  read: () => AsyncStorage.getItem(BOARD_KEY),
  write: text => AsyncStorage.setItem(BOARD_KEY, text),
  prepare: async () => undefined,
  keep: async (uri, name) => localStorage.setItem(webPicture(name), uri),
  files: async () => Object.keys(localStorage).filter(key => key.startsWith(webPicture(''))).map(key => key.slice(webPicture('').length)),
  remove: async name => localStorage.removeItem(webPicture(name)),
};

const here = () => (Platform.OS === 'web' ? web : native);
export const board = createBoard({
  read: () => here().read(),
  write: text => here().write(text),
  prepare: () => here().prepare(),
  keep: (uri, name) => here().keep(uri, name),
  files: () => here().files(),
  remove: name => here().remove(name),
});

/** Where a picture on the board is now; the iPhone moves the app's folder when the app updates. */
export const pictureUri = (file: string) => (Platform.OS === 'web' ? localStorage.getItem(webPicture(file)) ?? '' : at(file).uri);

/** The picker leaves copies of the chosen originals in the app's cache. The board is its only use, so all of them go. */
export function dropPickedCopies() {
  if (Platform.OS === 'web') return;
  try {
    const dir = new Directory(Paths.cache, 'ImagePicker');
    if (dir.exists) dir.delete();
  } catch { /* tried again the next time the board opens */ }
}

/** The phone's own picker, for pictures only, up to `room` of them. Empty when she closes it; throws when it
 *  cannot open. */
export async function pickPictures(room: number): Promise<string[]> {
  const result = await picker().launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    // 0 is "as many as she likes".
    selectionLimit: Number.isFinite(room) ? room : 0,
    orderedSelection: true,
    quality: 1,
    exif: false,
  });
  return result.canceled ? [] : result.assets.map(asset => asset.uri);
}

/** Her board, read when a screen that shows it opens. */
export function useBoard() {
  const state = useSyncExternalStore(board.subscribe, board.state, board.state);
  useEffect(() => { dropPickedCopies(); void board.load(); }, []);
  return { ...state, retry: board.load };
}
