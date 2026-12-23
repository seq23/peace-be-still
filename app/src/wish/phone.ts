// The phone's one wish book. On a phone it is a file kept with 243's safe save (../ownNight/shelf.ts: a new copy
// is written beside it, then moved into place), in the folder that is left out of backups (../ownNight/folder.ts);
// the web preview keeps it in the browser's storage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { ensureKeptFolder, excludeKeptFolder, keptFolder, WISH_FILE } from '../ownNight/folder';
import { safeFile } from '../ownNight/shelf';
import { createBook, isWholeBook } from './book';

export const WISH_KEY = 'peace-be-still-wish';

const at = (name: string) => new File(keptFolder(), name);
const file = safeFile({
  read(name) { const f = at(name); return f.exists ? f.textSync() : null; },
  write(name, text) { at(name).writeSync(text); },
  move(from, to) { at(from).moveSync(at(to), { overwrite: true }); },
}, WISH_FILE, `${WISH_FILE}.tmp`, isWholeBook);

export const wishBook = createBook({
  read: async () => (Platform.OS === 'web' ? AsyncStorage.getItem(WISH_KEY) : file.read()),
  write: async text => {
    if (Platform.OS === 'web') return AsyncStorage.setItem(WISH_KEY, text);
    // Nothing is written unless the folder is out of backups: "stays on this phone" is never left to chance.
    ensureKeptFolder();
    if (!excludeKeptFolder()) throw new Error('BACKUP_EXCLUDE_FAILED');
    file.write(text);
  },
});

/** Her wish and pages, read when a screen that shows them opens. */
export function useWishBook() {
  const state = useSyncExternalStore(wishBook.subscribe, wishBook.state, wishBook.state);
  useEffect(() => { void wishBook.load(); }, []);
  return { ...state, retry: wishBook.load };
}
