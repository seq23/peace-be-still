// The picture board's list: which of her pictures are on it, in what order. Nothing here sends anything anywhere.
// It keeps file names, never full paths (the iPhone moves the app's folder when the app updates).
// Promises: nothing is written over a list that cannot be read; a row this build does not understand is written
// back untouched; a picture file is deleted only when the saved list no longer names it.
// Pure, so the tests run it with a fake phone.
import { newId } from '../wish/book';

/** Pictures on the board without a plan (the panel, 22 Dec 2026). Pictures already on it are never taken away. */
export const FREE_BOARD = 6;
/** The only names the board gives, reads or deletes. */
const NAME = /^p-[a-z0-9-]+\.jpg$/;

export interface Photo { file: string; at: number }

export interface BoardStorage {
  /** The whole list, or null when none was ever saved. Throws when the phone cannot read it. */
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
  /** Throws when nothing may be saved at all (the folder cannot be left out of backups). */
  prepare(): Promise<void>;
  /** Puts a copy of a picked picture, made smaller, into the board's folder under `name`. Throws when it cannot. */
  keep(uri: string, name: string): Promise<void>;
  /** The names of the files in the board's folder. */
  files(): Promise<string[]>;
  remove(name: string): Promise<void>;
}

type Raw = { v: 1; photos: unknown[] };

const isPhoto = (x: unknown): x is Photo =>
  !!x && typeof x === 'object' && typeof (x as Photo).file === 'string' && NAME.test((x as Photo).file) && typeof (x as Photo).at === 'number';

/** True when a text is a complete list (of any version), so a copy cut off mid-write is never taken for one. */
export const isWholeList = (text: string | null) => {
  if (text === null) return false;
  try { return Array.isArray((JSON.parse(text) as Raw | null)?.photos); } catch { return false; }
};

function parse(text: string | null): Raw {
  if (text === null) return { v: 1, photos: [] };
  const raw = JSON.parse(text) as Raw | null;
  // A newer build's list is not ours to rewrite.
  if (!raw || raw.v !== 1 || !Array.isArray(raw.photos)) throw new Error('BOARD_UNREADABLE');
  return raw;
}

export interface BoardState { photos: Photo[] | null; ready: boolean; failed: boolean }
/** How an add went: pictures put on, pictures the phone could not copy, and false when the list could not be saved. */
export interface Added { added: number; missed: number; saved: boolean }

export function createBoard(storage: BoardStorage, now: () => number = Date.now, name: () => string = () => `p-${newId(now())}.jpg`) {
  let state: BoardState = { photos: null, ready: false, failed: false };
  // One line of reads and writes: two quick taps never overwrite each other.
  let line: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();
  const publish = (next: BoardState) => { state = next; listeners.forEach(listener => listener()); };
  const shown = (raw: Raw) => publish({ photos: raw.photos.filter(isPhoto), ready: true, failed: false });
  const next = <T,>(job: () => Promise<T>) => {
    const run = line.then(job);
    line = run.catch(() => undefined);
    return run;
  };
  const read = async () => {
    try {
      const text = await storage.read();
      const raw = parse(text);
      shown(raw);
      return { text, raw };
    } catch (error) {
      publish({ photos: null, ready: false, failed: true });
      throw error;
    }
  };
  /** Deletes the picture files the saved list does not name. A file that will not go is tried again next time. */
  const sweep = async (text: string) => {
    try {
      for (const file of await storage.files()) {
        if (NAME.test(file) && !text.includes(`"${file}"`)) await storage.remove(file).catch(() => undefined);
      }
    } catch { /* the folder cannot be listed: nothing is deleted */ }
  };
  /** Saves the list changed, then deletes what it no longer names. False: nothing was changed. */
  const change = (edit: (raw: Raw) => Raw) => next(async () => {
    const changed = edit((await read()).raw);
    const text = JSON.stringify(changed);
    await storage.write(text);
    shown(changed);
    await sweep(text);
  }).then(() => true, () => false);

  return {
    state: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    load: () => next(async () => {
      const { text } = await read();
      // With no list at all there is nothing to judge a file by, so none is deleted.
      if (text !== null) await sweep(text);
    }).then(() => undefined, () => undefined),
    /** Puts picked pictures on the board, one at a time, up to `max` on it altogether. */
    async add(uris: readonly string[], max: number): Promise<Added> {
      const result: Added = { added: 0, missed: 0, saved: true };
      await next(async () => {
        let { raw } = await read();
        // Asked once first: "nothing can be saved" is never reported as pictures that could not be copied.
        await storage.prepare();
        for (const uri of uris) {
          if (raw.photos.filter(isPhoto).length >= max) break;
          const file = name();
          try { await storage.keep(uri, file); } catch {
            result.missed += 1;
            await storage.remove(file).catch(() => undefined);
            continue;
          }
          const changed: Raw = { ...raw, photos: [...raw.photos, { file, at: now() }] };
          // A save that fails leaves the copy for the next sweep: the list may or may not name it by now.
          await storage.write(JSON.stringify(changed));
          raw = changed;
          result.added += 1;
          shown(raw);
        }
      }).catch(() => { result.saved = false; });
      return result;
    },
    remove: (file: string) => change(raw => ({ ...raw, photos: raw.photos.filter(x => !(isPhoto(x) && x.file === file)) })),
    removeAll: () => change(raw => ({ ...raw, photos: raw.photos.filter(x => !isPhoto(x)) })),
    /** Moves a picture one place earlier (-1) or later (1). At either end it stays. */
    move: (file: string, by: -1 | 1) => change(raw => {
      const places = raw.photos.map((x, i) => (isPhoto(x) ? i : -1)).filter(i => i >= 0);
      const at = places.findIndex(i => (raw.photos[i] as Photo).file === file);
      const to = places[at + by];
      if (at < 0 || to === undefined) return raw;
      const photos = [...raw.photos];
      [photos[places[at]!], photos[to]] = [photos[to], photos[places[at]!]];
      return { ...raw, photos };
    }),
  };
}
