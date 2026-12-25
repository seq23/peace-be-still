// Where Write your own night keeps things on the phone: one folder (own-nights) holding the saved nights
// (nights.json) and the recordings. The folder is kept out of iCloud and device backups before anything is
// written into it (iPhone: marked at run time by modules/backup-exclude; Android: build-time rules,
// plugins/own-night-backup.js), so "never uploaded" is true. If the mark cannot be set and read back, nothing is
// written: saving fails and says so. Pure, so the tests run it with a fake file system.
import { SAVED_NIGHTS_KEY, type NightStorage } from './saved';

export const NIGHTS_FILE = 'nights.json';
/** A new list is written here first and then moved into place, so a write that fails never touches the good one. */
export const NIGHTS_NEXT = 'nights.json.tmp';

export interface ShelfFiles {
  /** Creates the folder if it is not there. */
  ensureFolder(): void;
  /** Marks the folder excluded from backups; true only when the mark was read back. */
  excludeFolder(): boolean;
  read(name: string): string | null;
  write(name: string, text: string): void;
  /** Moves a file over another. The iPhone removes the target first, so for a moment only `from` exists. */
  move(from: string, to: string): void;
}

const isList = (text: string | null) => {
  if (text === null) return false;
  try { return Array.isArray(JSON.parse(text)); } catch { return false; }
};

/** Words typed in the editor and not saved yet: in the same kept-out folder, so "Delete all" takes them too. */
export const DRAFT_FILE = 'draft.json';
export const DRAFT_NEXT = 'draft.json.tmp';
export interface DraftShelf { load(): Promise<string | null>; keep(text: string): Promise<void> }

const isRecord = (text: string | null) => {
  if (text === null) return false;
  try { const value: unknown = JSON.parse(text); return typeof value === 'object' && value !== null && !Array.isArray(value); } catch { return false; }
};

/** The one safe way to keep a whole file: a new copy is written beside it and then moved into place, so a write
 *  that fails (a full phone) or is cut off never touches the good one. `whole` says a text is complete.
 *  Saved nights (below) and My wish (../wish/phone.ts) both keep their file this way. */
export function safeFile(files: Pick<ShelfFiles, 'read' | 'write' | 'move'>, name: string, nextName: string, whole: (text: string | null) => boolean) {
  /** The file; or, when it is gone or unreadable, the finished copy beside it. Null only when nothing is there. */
  const current = (): { text: string | null; spare: boolean } => {
    let text: string | null = null;
    let failed: { error: unknown } | null = null;
    try { text = files.read(name); } catch (error) { failed = { error }; }
    if (!whole(text)) {
      let next: string | null = null;
      try { next = files.read(nextName); } catch { /* a copy cut off mid-write is no copy */ }
      if (whole(next)) return { text: next, spare: true };
    }
    if (failed) throw failed.error;
    return { text, spare: false };
  };
  return {
    read: () => current().text,
    write(value: string) {
      // When the copy is the only good one, it goes into place before the copy is written again.
      let spare = false;
      try { spare = current().spare; } catch { /* neither can be read: there is nothing to keep */ }
      if (spare) files.move(nextName, name);
      files.write(nextName, value);
      files.move(nextName, name);
    },
  };
}

export function createShelf(files: ShelfFiles) {
  /** The folder, created and marked out of backups on every use (the mark is read back each time, so a folder made
   *  again by anything else is marked again); throws, and nothing is written, when it cannot be kept out. */
  const ready = () => {
    files.ensureFolder();
    if (!files.excludeFolder()) throw new Error('BACKUP_EXCLUDE_FAILED');
  };
  const only = (key: string) => { if (key !== SAVED_NIGHTS_KEY) throw new Error(`NOT_A_NIGHTS_KEY: ${key}`); };
  const list = safeFile(files, NIGHTS_FILE, NIGHTS_NEXT, isList);
  const storage: NightStorage = {
    async getItem(key) {
      only(key);
      // Reading writes nothing, so a mark that fails never makes a good list look damaged (and offered for deletion).
      try { ready(); } catch { /* the next write still refuses */ }
      return list.read();
    },
    async setItem(key, value) {
      only(key); ready();
      list.write(value);
    },
  };
  const typed = safeFile(files, DRAFT_FILE, DRAFT_NEXT, isRecord);
  const drafts: DraftShelf = {
    async load() {
      try { ready(); } catch { /* as for the list: reading writes nothing */ }
      return typed.read();
    },
    async keep(text) { ready(); typed.write(text); },
  };
  return { ready, storage, drafts };
}
