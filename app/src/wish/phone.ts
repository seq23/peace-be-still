// The phone's one wish book, and beside it the counts for the counted ways. On a phone each is a file kept with 243's
// safe save (../ownNight/shelf.ts: a new copy is written beside it, then moved into place), in the folder that is left
// out of backups (../ownNight/folder.ts); the web preview keeps them in the browser's storage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { hushWidget } from '../widget/native';
import { ensureKeptFolder, excludeKeptFolder, keptFolder, WAYS_FILE, WISH_FILE } from '../ownNight/folder';
import { DRAFT_FILE, safeFile } from '../ownNight/shelf';
import { createVisit } from './back';
import { createBook, isWholeBook, type BookStorage } from './book';
import { createWays, isWholeWays, wishIdOf } from './ways';

export const WISH_KEY = 'peace-be-still-wish';
export const WAYS_KEY = 'peace-be-still-wish-ways';
/** A wish's id and a day, nothing of hers. */
export const VISIT_KEY = 'peace-be-still-wish-visit';

const at = (name: string) => new File(keptFolder(), name);
function kept(key: string, name: string, whole: (text: string | null) => boolean): BookStorage & { remove(): Promise<void> } {
  const file = safeFile({
    read(n) { const f = at(n); return f.exists ? f.textSync() : null; },
    write(n, text) { at(n).writeSync(text); },
    move(from, to) { at(from).moveSync(at(to), { overwrite: true }); },
  }, name, `${name}.tmp`, whole);
  return {
    read: async () => (Platform.OS === 'web' ? AsyncStorage.getItem(key) : file.read()),
    write: async text => {
      if (Platform.OS === 'web') return AsyncStorage.setItem(key, text);
      // Nothing is written unless the folder is out of backups: "stays on this phone" is never left to chance.
      ensureKeptFolder();
      if (!excludeKeptFolder()) throw new Error('BACKUP_EXCLUDE_FAILED');
      file.write(text);
    },
    async remove() {
      if (Platform.OS === 'web') return AsyncStorage.removeItem(key);
      // The copy goes first: left behind alone, it would be read as the file.
      for (const n of [`${name}.tmp`, name]) if (at(n).exists) at(n).delete();
    },
  };
}

export const wishBook = createBook(kept(WISH_KEY, WISH_FILE, isWholeBook));

export const wishWays = createWays(kept(WAYS_KEY, WAYS_FILE, isWholeWays), async () => {
  await wishBook.load();
  return wishIdOf(wishBook.state());
});

export const wishVisit = createVisit({
  read: () => AsyncStorage.getItem(VISIT_KEY),
  write: text => AsyncStorage.setItem(VISIT_KEY, text),
});

/** Whether she has just come back to this wish after a week or more. `day` is today's practice day. */
export function useCameBack(wishId: string | undefined, day: string) {
  const back = useSyncExternalStore(wishVisit.subscribe, wishVisit.state, wishVisit.state);
  useEffect(() => { if (wishId) void wishVisit.visit(wishId, day); }, [wishId, day]);
  return !!wishId && back === wishId;
}

/** Her wish and pages, read when a screen that shows them opens. */
export function useWishBook() {
  const state = useSyncExternalStore(wishBook.subscribe, wishBook.state, wishBook.state);
  useEffect(() => { void wishBook.load().then(() => wishWays.sweep()); }, []);
  return { ...state, retry: wishBook.load };
}

/** The counts for this wish; `ways` is null until they are read, or when they cannot be (`failed`). */
export function useWishWays(wishId: string | null | undefined) {
  const state = useSyncExternalStore(wishWays.subscribe, wishWays.state, wishWays.state);
  useEffect(() => { if (wishId) void wishWays.load(wishId); }, [wishId]);
  const mine = !!wishId && state.wishId === wishId;
  return { ways: mine ? state.ways : null, failed: mine && state.failed, retry: () => wishId ? wishWays.load(wishId) : Promise.resolve() };
}

/** An unsaved night (ownNight/adapters nightDrafts keeps it under this key and file). */
const nightDraft = kept('peace-be-still-own-night-draft', DRAFT_FILE, text => text !== null);
/** A night she has not saved can still hold the wish in its box. It is not a saved night, so it goes with the wish.
 *  A draft that cannot be read as one goes too: nothing says it is free of her words. */
async function dropDraftOf(words: string) {
  const raw = await nightDraft.read();
  if (!raw) return;
  let held = true;
  try { held = String((JSON.parse(raw) as { wish?: unknown }).wish ?? '').includes(words); } catch { /* unreadable */ }
  if (held) await nightDraft.remove();
}

/** She lets this one go: the draft night holding it, the wish, then its counts (the line she was typing is in them).
 *  False: still here. */
export async function letWishGo() {
  // Her words leave the home screen before anything else; a phone with no widget, or a failed write, never stops this.
  hushWidget();
  const words = wishBook.state().book?.wish?.text.trim();
  try { if (words) await dropDraftOf(words); } catch { return false; }
  return wishWays.clear(() => wishBook.letGo());
}
