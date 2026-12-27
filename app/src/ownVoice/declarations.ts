// Declarations recorded in her own voice: kept on this phone only (never uploaded), in their own folder inside the
// folder that is left out of backups, so no clean-up of saved nights reaches them. Deleting one deletes its
// recording file first; if the file cannot be deleted it stays listed, so nothing is shown as gone while it is
// still on the phone. Pure, so the tests run it with a fake phone.
import { DECLARATIONS_MAX, RECORDING_MAX_SECONDS } from '../ownNight/limits';
import type { RemoveFile } from '../ownNight/saved';

export type DeclarationDoor = 'faith' | 'mindset';
/** What was on screen when she read it aloud: the words and their verse. */
export type Spoken = {
  door: DeclarationDoor;
  words: string;
  passage?: string;
  /** Korean and Chinese days record the day's prayer with its verse, which is never called a declaration. */
  prayer?: boolean;
};
export type Declaration = Spoken & {
  id: string;
  /** `declarations/<name>.m4a` inside the kept-out folder (a web address in the preview). */
  recording: string;
  seconds: number;
  savedAt: number;
};

export interface DeclarationStorage {
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
}
export type SaveDeclaration = { ok: true; declaration: Declaration; list: Declaration[] } | { ok: false; reason: 'full' | 'invalid' | 'failed' };
export type ChangeDeclarations = { ok: true; list: Declaration[] } | { ok: false; reason: 'failed' };

const WORDS_MAX = 2000;
export const isDeclarationRef = (ref: string) => /^declarations\/[^/]+\.m4a$/.test(ref);
const isPreviewRef = (ref: string) => /^https?:\/\/[^ ]+\/own-night-preview\//.test(ref);

const valid = (n: unknown): n is Declaration => {
  const x = n as Partial<Declaration> | null;
  return !!x && typeof x.id === 'string' && (x.door === 'faith' || x.door === 'mindset')
    && typeof x.words === 'string' && x.words.trim().length > 0 && x.words.length <= WORDS_MAX
    && (x.passage === undefined || typeof x.passage === 'string') && (x.prayer === undefined || typeof x.prayer === 'boolean')
    && typeof x.recording === 'string' && (isDeclarationRef(x.recording) || isPreviewRef(x.recording))
    && Number.isFinite(x.seconds) && x.seconds! > 0 && x.seconds! <= RECORDING_MAX_SECONDS
    && typeof x.savedAt === 'number';
};

/** The same morning's words: one recording is kept for them, and a new one replaces it. */
export const sameWords = (a: Spoken, b: Spoken) => a.door === b.door && a.words === b.words && a.passage === b.passage;
const oldestFirst = (a: Declaration, b: Declaration) => a.savedAt - b.savedAt;

export function createDeclarations(storage: DeclarationStorage, removeFile: RemoveFile, listFiles: () => string[] = () => [],
  removeAll: () => Promise<void> = async () => { throw new Error('CANNOT_REMOVE_ALL'); }, now: () => number = Date.now) {
  // One change at a time: two saves that both read the list first would lose one of the recordings.
  let turn: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(change: () => Promise<T>): Promise<T> => {
    const next = turn.then(change);
    turn = next.catch(() => undefined);
    return next;
  };
  /** Rows this version reads, and any it cannot (kept as they are). Throws when the list is unreadable. */
  const read = async () => {
    const raw = await storage.read();
    const rows: unknown = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(rows)) throw new Error('DECLARATIONS_UNREADABLE');
    return { raw, list: rows.filter(valid).sort(oldestFirst), others: rows.filter(row => !valid(row)) };
  };
  const write = (list: Declaration[], others: unknown[]) => storage.write(JSON.stringify([...list, ...others]));
  /** Oldest first. null: the list could not be read, which is not the same as having none. */
  const list = (): Promise<Declaration[] | null> => inTurn(() => read().then(stored => stored.list, () => null));
  return {
    list,
    /** A new recording for these words replaces the old one. A 21st in one door is refused, never pushes one out. */
    save(spoken: Spoken, recording: string, seconds: number): Promise<SaveDeclaration> {
      return inTurn(async (): Promise<SaveDeclaration> => {
        try {
          const { list: rows, others } = await read();
          const old = rows.find(row => sameWords(row, spoken));
          const savedAt = now();
          const declaration: Declaration = {
            door: spoken.door, words: spoken.words, ...(spoken.passage ? { passage: spoken.passage } : {}),
            ...(spoken.prayer ? { prayer: true } : {}), id: old?.id ?? `d-${savedAt}`, recording, seconds, savedAt,
          };
          if (!valid(declaration)) return { ok: false, reason: 'invalid' };
          if (!old && rows.filter(row => row.door === spoken.door).length >= DECLARATIONS_MAX) return { ok: false, reason: 'full' };
          const next = [...rows.filter(row => row !== old), declaration].sort(oldestFirst);
          await write(next, others);
          // Only now that the new list is saved: the recording it replaced.
          if (old && old.recording !== recording) await removeFile(old.recording).catch(() => undefined);
          return { ok: true, declaration, list: next };
        } catch {
          return { ok: false, reason: 'failed' };
        }
      });
    },
    /** A take that was never saved. */
    discard: (ref: string) => removeFile(ref).catch(() => undefined),
    /** Deletes the recording, then its row. */
    remove(id: string): Promise<ChangeDeclarations> {
      return inTurn(async (): Promise<ChangeDeclarations> => {
        try {
          const { list: rows, others } = await read();
          const row = rows.find(item => item.id === id);
          if (row) await removeFile(row.recording);
          const next = rows.filter(item => item.id !== id);
          await write(next, others);
          return { ok: true, list: next };
        } catch {
          return { ok: false, reason: 'failed' };
        }
      });
    },
    /** Her confirmed way out of a list that cannot be read. It is read once more first: a list that reads is left alone. */
    clear(): Promise<ChangeDeclarations> {
      return inTurn(async (): Promise<ChangeDeclarations> => {
        try {
          return { ok: true, list: (await read()).list };
        } catch {
          try {
            await removeAll();
            return { ok: true, list: [] };
          } catch {
            return { ok: false, reason: 'failed' };
          }
        }
      });
    },
    /** Deletes recording files no row names. Only after the list was read; a missing or unreadable list deletes nothing. */
    sweep(): Promise<void> {
      return inTurn(async () => {
        try {
          const { raw } = await read();
          if (raw === null) return;
          for (const ref of listFiles()) if (!raw.includes(ref)) await removeFile(ref).catch(() => undefined);
        } catch {
          // Nothing is deleted on a failed read or folder listing.
        }
      });
    },
  };
}
export type Declarations = ReturnType<typeof createDeclarations>;
