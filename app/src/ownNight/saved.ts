// Saved nights: kept on this phone only (never uploaded, never in chat memory), at most SAVED_NIGHTS_MAX.
// A night is her moment, how long it plays, its voice and language, and (for "my voice") the recording's file.
// Deleting a night deletes its recording file first; if the file cannot be deleted the night stays listed, so
// nothing is ever shown as gone while it is still on the phone.
import { OWN_NIGHT_MINUTES, RECORDING_MAX_SECONDS, SAVED_NIGHTS_MAX, SCENE_MAX, STORY_RECORDING_MAX_SECONDS, STORY_TEXT_MAX, WHO_MAX, WISH_MAX, type OwnNightMinutes } from './limits';

export const SAVED_NIGHTS_KEY = 'peace-be-still-own-nights';
export type NightVoice = 'mine' | 'phone';
export type SavedNight = {
  id: string;
  /** 'story': the future-self story (its text in `scene`), told once and only ever in her own recorded voice.
   *  Its `minutes` is unused (it plays as long as the recording). Versions before the story cannot read such a
   *  row (too long, or no recording), so they keep it as it is. */
  form?: 'story';
  scene: string;
  wish: string;
  who: string;
  lang: 'en' | 'es';
  minutes: OwnNightMinutes;
  voice: NightVoice;
  /** The recording's file name in the app's own-nights folder, for voice 'mine' (a web address in the preview). */
  recording?: string;
  /** How long the recording plays, for the night's schedule. */
  recordingSeconds?: number;
  /** A story's words were changed after it was recorded, so the recording still says the old ones. */
  recordingOld?: boolean;
  /** The moment came back from the AI (shown as written with AI), rather than written by her. */
  ai?: boolean;
  savedAt: number;
};

export interface NightStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}
/** Deletes a recording file; resolves once it is gone (a file already gone counts as gone). */
export type RemoveFile = (ref: string) => Promise<void>;
/**
 * Versions up to 1.0.3 saved the recording's full path, and iPhone moves the app's folder on every update: only
 * the file name stays true. Read this way every time, so an old row needs no one-time rewrite and no file moves.
 * The full path is still what is written, so 1.0.3 can play and delete a night if an update is ever rolled back;
 * it is never trusted on the way back in.
 */
export const recordingRef = (saved: string) => (/^file:.*\/own-nights\/[^/]+$/.test(saved) ? saved.slice(saved.lastIndexOf('/') + 1) : saved);
const withRef = (night: SavedNight): SavedNight => (night.recording ? { ...night, recording: recordingRef(night.recording) } : night);

const valid = (n: unknown): n is SavedNight => {
  const x = n as Partial<SavedNight> | null;
  if (!x || (x.form !== undefined && x.form !== 'story')) return false;
  const story = x.form === 'story';
  const seconds = x.recordingSeconds;
  const timed = typeof x.recording === 'string' && Number.isFinite(seconds) && seconds! >= 1 && seconds! <= (story ? STORY_RECORDING_MAX_SECONDS : RECORDING_MAX_SECONDS);
  // A night in her voice needs its recording. A story may be kept as words and recorded later; the phone
  // voice never tells one.
  const voiced = story ? x.voice === 'mine' && (x.recording === undefined || timed) : x.voice === 'phone' || (x.voice === 'mine' && timed);
  return typeof x.id === 'string' && typeof x.scene === 'string' && x.scene.trim().length > 0 && x.scene.length <= (story ? STORY_TEXT_MAX : SCENE_MAX)
    && typeof x.wish === 'string' && x.wish.length <= WISH_MAX && typeof x.who === 'string' && x.who.length <= WHO_MAX
    && (x.lang === 'en' || x.lang === 'es') && OWN_NIGHT_MINUTES.includes(x.minutes as OwnNightMinutes)
    && voiced && (x.recording === undefined || typeof x.recording === 'string')
    && (x.ai === undefined || typeof x.ai === 'boolean') && (x.recordingOld === undefined || typeof x.recordingOld === 'boolean') && typeof x.savedAt === 'number';
};

/** The stored text as rows: nights this version can read, and any it cannot (kept as they are). Throws if unreadable. */
function parseStored(raw: string | null): { nights: SavedNight[]; others: unknown[] } {
  const list: unknown = raw === null ? [] : JSON.parse(raw);
  if (!Array.isArray(list)) throw new Error('NIGHTS_UNREADABLE');
  const nights = list.filter(valid).slice(0, SAVED_NIGHTS_MAX).map(withRef);
  return { nights, others: list.filter(n => !valid(n)) };
}

export function parseNights(raw: string | null): SavedNight[] {
  try {
    return parseStored(raw).nights;
  } catch {
    return [];
  }
}

export type SaveResult = { ok: true; nights: SavedNight[] } | { ok: false; reason: 'full' | 'invalid' | 'failed' };
export type DeleteResult = { ok: true; nights: SavedNight[] } | { ok: false; reason: 'failed' };

export type Phone = {
  /** The full path of a recording's file name, as it is today. */
  fullPath?: (ref: string) => string;
  /** Removes every saved night and recording on this phone. */
  removeAll?: () => Promise<void>;
};

export function createSavedNights(storage: NightStorage, removeFile: RemoveFile, listRecordings: () => string[] = () => [], phone: Phone = {}) {
  const { fullPath = (ref: string) => ref, removeAll = async () => { throw new Error('CANNOT_REMOVE_ALL'); } } = phone;
  const read = async () => {
    const raw = await storage.getItem(SAVED_NIGHTS_KEY);
    return { raw, ...parseStored(raw) };
  };
  // A row this version cannot read goes back exactly as it was: a save never drops it or its recording.
  const write = (nights: SavedNight[], others: unknown[]) => storage.setItem(SAVED_NIGHTS_KEY, JSON.stringify([
    ...nights.map(n => (n.recording ? { ...n, recording: fullPath(n.recording) } : n)), ...others]));
  /** null: the list could not be read, which is not the same as having none. */
  const list = (): Promise<SavedNight[] | null> => read().then(stored => stored.nights, () => null);
  return {
    list,
    /** Her confirmed way out of a list that cannot be read. It is read once more first: a list that reads is left alone. */
    async clear(): Promise<DeleteResult> {
      const again = await list();
      if (again) return { ok: true, nights: again };
      try {
        await removeAll();
        return { ok: true, nights: [] };
      } catch {
        return { ok: false, reason: 'failed' };
      }
    },
    /**
     * Deletes recording files that no row names (a recording never saved, or left by an edit). Only after the
     * list was read; a missing or unreadable list deletes nothing.
     */
    async sweep(): Promise<void> {
      try {
        const { raw } = await read();
        if (raw === null) return;
        for (const name of listRecordings()) if (!raw.includes(name)) await removeFile(name).catch(() => undefined);
      } catch {
        // Nothing is deleted on a failed read or folder listing.
      }
    },
    /** A new night, or an edit of one already saved (same id). A 21st new night is refused, never pushes one out. */
    async save(night: SavedNight): Promise<SaveResult> {
      const clean = withRef({ ...night, scene: night.scene.trim(), wish: night.wish.trim(), who: night.who.trim() });
      if (!valid(clean)) return { ok: false, reason: 'invalid' };
      try {
        const { nights, others } = await read();
        const at = nights.findIndex(n => n.id === clean.id);
        if (at < 0 && nights.length >= SAVED_NIGHTS_MAX) return { ok: false, reason: 'full' };
        const old = at >= 0 ? nights[at] : null;
        // A new night keeps no copy of what she hoped for: nothing reads it after a save, and a copy here would
        // outlive "Let this one go". A night already saved keeps what it has, except a story: saving its
        // recording is a second save, so a story never keeps the hope at all.
        const row = clean.form === 'story' ? { ...clean, wish: '' } : clean;
        const next = at >= 0 ? nights.map((n, i) => (i === at ? row : n)) : [{ ...row, wish: '' }, ...nights];
        await write(next, others);
        // An edit that replaced or dropped the recording deletes the old file (the new list is already saved).
        if (old?.recording && old.recording !== clean.recording) await removeFile(old.recording).catch(() => undefined);
        return { ok: true, nights: next };
      } catch {
        return { ok: false, reason: 'failed' };
      }
    },
    /** A recording made in the editor and never saved (cancelled, re-recorded, or the phone voice chosen). */
    discard: (ref: string) => removeFile(ref).catch(() => undefined),
    /** Deletes the night's recording, then the night. */
    async remove(id: string): Promise<DeleteResult> {
      try {
        const { nights, others } = await read();
        const night = nights.find(n => n.id === id);
        if (night?.recording) await removeFile(night.recording);
        const next = nights.filter(n => n.id !== id);
        await write(next, others);
        return { ok: true, nights: next };
      } catch {
        return { ok: false, reason: 'failed' };
      }
    },
  };
}
export type SavedNights = ReturnType<typeof createSavedNights>;
