// Scripture lookup, search, references and display, independent of the SQLite driver.
// The app opens the bundled files with expo-sqlite (index.ts); the tests use node:sqlite on the
// same files. Stored text is never changed: displayRuns only splits it for the reader.
import books from '../../../content/bible/books.json';
import psalmTitles from '../../../content/bible/psalm_titles.json';
import type { Language } from '../i18n';

export type { Language };
export type Translation = 'KJV' | 'RV1909' | 'KRV' | 'CUVS' | 'CUVT';
export type Book = { code: string; usfm: string; aliases?: string[] } & Record<Language, string>;

/** Each screen language reads one Bible, word for word: KJV, Reina-Valera 1909, 개역한글 (1961), and the
 *  1919 和合本 in Simplified or Traditional characters (never the 1988 edition). */
export const TRANSLATION_OF: Record<Language, Translation> = { en: 'KJV', es: 'RV1909', ko: 'KRV', 'zh-Hans': 'CUVS', 'zh-Hant': 'CUVT' };
export function translationFor(language: string): Translation {
  return TRANSLATION_OF[language as Language] ?? 'KJV';
}

/** The short name shown after every reference and on every share card ("시편 23:1 · 개역한글"). */
export const TRANSLATION_NAME: Record<Translation, string> = { KJV: 'KJV', RV1909: 'RV1909', KRV: '개역한글', CUVS: '和合本', CUVT: '和合本' };

/** The credit line under Korean and Chinese verses, from content/bible/{krv,cuv}_source.json. */
export const TRANSLATION_CREDIT: Partial<Record<Translation, string>> = {
  KRV: '개역한글판 (대한성서공회 번역, 1961)',
  CUVS: '和合本（1919年版，公有领域）',
  CUVT: '和合本（1919年版，公有領域）',
};
export type Verse = { book: string; chapter: number; verse: number; text: string };
export type Reference = { book: string; chapter: number; verse?: number; endVerse?: number };
export type Run = { text: string; italic: boolean };

/** The few calls the store needs; both expo-sqlite and node:sqlite are wrapped to this. */
export interface Driver {
  all<T>(sql: string, params: (string | number)[]): Promise<T[]>;
}

export const BOOKS: readonly Book[] = books;
const byCode = new Map(BOOKS.map(book => [book.code, book]));

/** Lower case, accents removed, punctuation to spaces: the same folding FTS5 applies. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const ordinal: Record<string, string> = {
  first: '1', '1st': '1', i: '1', primera: '1', primero: '1', primer: '1',
  second: '2', '2nd': '2', ii: '2', segunda: '2', segundo: '2',
  third: '3', '3rd': '3', iii: '3', tercera: '3', tercero: '3',
};
function bookKey(name: string): string {
  const words = fold(name).split(' ');
  if (words.length > 1 && ordinal[words[0]]) words[0] = ordinal[words[0]];
  if (words.length > 2 && /^[123]$/.test(words[0]) && words[1] === 'de') words.splice(1, 1);
  return words.join(' ');
}

const names = new Map<string, string>();
for (const book of BOOKS) {
  // Korean and Chinese names too: a reference an answer writes in her Bible's names ("시편 151:2") is checked like any other.
  for (const name of [book.code, book.usfm, book.en, book.es, book.ko, book['zh-Hans'], book['zh-Hant'], ...(book.aliases ?? [])]) {
    const key = bookKey(name);
    const other = names.get(key);
    if (other && other !== book.code) throw new Error(`books.json: "${name}" names both ${other} and ${book.code}`);
    names.set(key, book.code);
  }
}

/** The file code (as stored, e.g. JOH) for an English, Spanish, Korean or Chinese name, a USFM code (JHN) or a file code. */
export function bookCode(name: string): string | null {
  return names.get(bookKey(name)) ?? null;
}

export function bookName(code: string, language: Language): string | null {
  return byCode.get(code)?.[language] ?? null;
}

/** "John 3:16", "Juan 3:16-18", "1 John 4:8", "Primera de Juan 4:8", "JHN 3:16", "Psalm 23". */
export function parseReference(text: string): Reference | null {
  const match = text.trim().match(/^(.+?)\.?\s+(\d{1,3})(?:\s*[:.]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/u);
  if (!match) return null;
  const book = bookCode(match[1]);
  if (!book) return null;
  const reference: Reference = { book, chapter: Number(match[2]) };
  if (match[3]) reference.verse = Number(match[3]);
  if (match[4]) {
    reference.endVerse = Number(match[4]);
    if (reference.endVerse < reference.verse!) return null;
  }
  return reference;
}

/** A reference as a reader writes it. One psalm is "Psalm 4:8" in English (the book is Psalms); Spanish keeps
 * "Salmos 4:8", as the Reina-Valera writes it. */
export function formatReference(reference: Reference, language: Language): string {
  const name = reference.book === 'PSA' && language === 'en' ? 'Psalm' : bookName(reference.book, language) ?? reference.book;
  if (reference.verse === undefined) return `${name} ${reference.chapter}`;
  const end = reference.endVerse && reference.endVerse !== reference.verse ? `-${reference.endVerse}` : '';
  return `${name} ${reference.chapter}:${reference.verse}${end}`;
}

/** True when the KJV marks the verse as the start of a paragraph (a leading ¶). */
export function startsParagraph(text: string): boolean {
  return text.startsWith('¶');
}

/**
 * The stored text split for the reader. Square brackets mark the words the translators supplied
 * ("darkness [was] upon the face"); printed Bibles set them in italics, so the reader does too.
 * The KJV's paragraph mark is left out here; the reader starts a new paragraph (startsParagraph).
 */
export function displayRuns(text: string): Run[] {
  const runs: Run[] = [];
  for (const part of text.replace(/^¶\s*/, '').split(/(\[[^\]]*\])/)) {
    if (!part) continue;
    const italic = part.startsWith('[') && part.endsWith(']');
    runs.push({ text: italic ? part.slice(1, -1) : part, italic });
  }
  return runs;
}

const TITLES: Record<string, string[]> = psalmTitles;

/**
 * A psalm's heading ("A Psalm of David, when he fled from Absalom his son.") is printed by these stores inside the
 * verse under it. This hands the two back apart, so the heading is drawn on its own line and left off share cards.
 * Stored text never changes; content/bible/psalm_titles.json lists each heading exactly as each translation has it.
 */
export function splitTitle(text: string, at: { book: string; chapter: number; verse?: number } | null): { title: string; text: string } {
  const body = text.replace(/^¶\s*/, '');
  const title = at?.book === 'PSA' ? TITLES[`${at.chapter}:${at.verse}`]?.find(heading => body.startsWith(heading)) : undefined;
  return title ? { title, text: body.slice(title.length).trim() } : { title: '', text };
}

/** Search words as an FTS5 query: every word must appear, the last one may be the start of a word. */
export function ftsQuery(query: string): string | null {
  const words = fold(query).split(' ').filter(Boolean).slice(0, 12);
  if (!words.length) return null;
  return words.map((word, i) => `"${word}"${i === words.length - 1 ? '*' : ''}`).join(' ');
}

const columns = 'v.book, v.chapter, v.verse, v.text';

/** A file in app storage, as expo-file-system's File has it: copy and move finish later, so both are awaited. */
export interface StoredFile<F> {
  readonly exists: boolean;
  copy(to: F, options: { overwrite: boolean }): Promise<void>;
  move(to: F, options: { overwrite: boolean }): Promise<void>;
}

/** What opening a bundled translation needs: the copy on the device, and the bundled file. */
export interface Installed<F extends StoredFile<F>, D> {
  /** The device copy. */
  target: F;
  /** The bundled file. */
  source(): Promise<F>;
  /** A name beside the device copy to copy into, with the folder made. */
  temporary(): F;
  /** Opens the device copy on a connection of its own. */
  open(): Promise<D>;
  first<T>(db: D, sql: string): Promise<T | null>;
  close(db: D): Promise<void>;
}

/** An open, whole copy of the wanted version. Null when it is older, empty, half-copied or damaged, with nothing left open. */
async function openWhole<F extends StoredFile<F>, D>(wanted: string, file: Installed<F, D>): Promise<D | null> {
  let db: D;
  try { db = await file.open(); } catch { return null; }
  try {
    const sound = await file.first<{ quick_check: string }>(db, 'PRAGMA quick_check(1)');
    const version = await file.first<{ value: string }>(db, "SELECT value FROM meta WHERE key = 'version'");
    if (sound?.quick_check === 'ok' && version?.value === wanted) return db;
  } catch {
    // A file SQLite cannot read is replaced like an older one.
  }
  await file.close(db).catch(() => {});
  return null;
}

/**
 * Open the device copy, replacing it first when it is not a whole copy of the bundled file's version. The new copy is
 * written beside it and moved into place only when it is complete, so the device copy is never a part of a file.
 */
export async function openCurrent<F extends StoredFile<F>, D>(wanted: string, file: Installed<F, D>): Promise<D> {
  if (file.target.exists) {
    const db = await openWhole(wanted, file);
    if (db !== null) return db;
  }
  const temporary = file.temporary();
  await (await file.source()).copy(temporary, { overwrite: true });
  await temporary.move(file.target, { overwrite: true });
  const fresh = await openWhole(wanted, file);
  if (fresh === null) throw new Error(`Bible file could not be read after copying, expected ${wanted}`);
  return fresh;
}

/** One open per translation at a time, shared by every caller. A failed one is dropped, so the next call tries again. */
export function shareOpens<B>(open: (translation: Translation) => Promise<B>): (translation: Translation) => Promise<B> {
  const opened = new Map<Translation, Promise<B>>();
  return translation => {
    let ready = opened.get(translation);
    if (!ready) {
      ready = open(translation);
      ready.catch(() => opened.delete(translation));
      opened.set(translation, ready);
    }
    return ready;
  };
}

/** Waits before each new try when opening or reading the Bible fails (a cold start can fail once). */
export const VERSE_RETRY_MS = [300, 1200, 4000] as const;
/** The wait between tries once those are spent. */
export const VERSE_AGAIN_MS = 15000;

/**
 * Reads until it works, and returns a stop. `show` gets the value of the first read that succeeds. Once the quick tries
 * are spent it gets null, and the slow tries go on, so a screen left open still gets its words.
 */
export function keepReading<T>(read: () => Promise<T>, show: (value: T | null) => void): () => void {
  let active = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const attempt = (tried: number) => {
    void read().then(
      value => { if (active) show(value); },
      () => {
        if (!active) return;
        if (tried >= VERSE_RETRY_MS.length) show(null);
        timer = setTimeout(() => attempt(tried + 1), VERSE_RETRY_MS[tried] ?? VERSE_AGAIN_MS);
      },
    );
  };
  attempt(0);
  return () => { active = false; if (timer !== undefined) clearTimeout(timer); };
}

export function createBible(driver: Driver) {
  // The web build of SQLite has no FTS5 (the web preview only); there search scans the folded text.
  // The rows are read and folded once per translation, so later searches only filter memory.
  let hasFts: Promise<boolean> | undefined;
  const fts = () => (hasFts ??= driver.all('SELECT rowid FROM verses_fts LIMIT 0', []).then(() => true, () => false));
  let folded: Promise<{ verse: Verse; text: string }[]> | undefined;
  const foldedRows = () => (folded ??= driver.all<Verse>(`SELECT ${columns} FROM verses v ORDER BY v.id`, [])
    .then(rows => rows.map(verse => ({ verse, text: ` ${fold(verse.text)} ` }))));
  async function scan(query: string, limit: number): Promise<Verse[]> {
    const words = fold(query).split(' ').filter(Boolean);
    const needles = words.map((word, i) => (i === words.length - 1 ? ` ${word}` : ` ${word} `));
    const phrase = ` ${words.join(' ')}`;
    const exact: Verse[] = [];
    const other: Verse[] = [];
    for (const row of await foldedRows()) {
      if (needles.every(needle => row.text.includes(needle))) (row.text.includes(phrase) ? exact : other).push(row.verse);
      if (exact.length === limit) break;
    }
    return [...exact, ...other].slice(0, limit);
  }
  return {
    async verse(book: string, chapter: number, verse: number): Promise<Verse | null> {
      const code = bookCode(book);
      if (!code) return null;
      const rows = await driver.all<Verse>(`SELECT ${columns} FROM verses v WHERE book = ? AND chapter = ? AND verse = ?`, [code, chapter, verse]);
      return rows[0] ?? null;
    },
    /** Every verse of a chapter in order. A few RV1909 verses are empty in the source and stay empty. */
    async chapter(book: string, chapter: number): Promise<Verse[]> {
      const code = bookCode(book);
      if (!code) return [];
      return driver.all<Verse>(`SELECT ${columns} FROM verses v WHERE book = ? AND chapter = ? ORDER BY verse`, [code, chapter]);
    },
    /** The verses a reference names: one verse, a range, or a whole chapter. */
    async passage(reference: Reference): Promise<Verse[]> {
      const first = reference.verse ?? 1;
      const last = reference.endVerse ?? reference.verse ?? 999;
      return driver.all<Verse>(`SELECT ${columns} FROM verses v WHERE book = ? AND chapter = ? AND verse BETWEEN ? AND ? ORDER BY verse`, [reference.book, reference.chapter, first, last]);
    },
    /** Verses with the words as typed, side by side, come first, then the rest by bm25, so "peace be still"
     *  opens on Mark 4:39. Accents and case are ignored, so "corazon" finds "corazón". */
    async search(query: string, limit = 50): Promise<Verse[]> {
      const match = ftsQuery(query);
      if (!match) return [];
      const count = Math.max(1, Math.min(200, Math.floor(limit) || 1));
      if (!(await fts())) return scan(query, count);
      const ranked = (fts5: string) => driver.all<Verse>(
        `SELECT ${columns} FROM verses_fts f JOIN verses v ON v.id = f.rowid WHERE verses_fts MATCH ? ORDER BY bm25(verses_fts), v.id LIMIT ?`,
        [fts5, count],
      );
      const [exact, any] = await Promise.all([ranked(`"${fold(query).split(' ').filter(Boolean).slice(0, 12).join(' ')}"*`), ranked(match)]);
      return [...new Map([...exact, ...any].map(row => [`${row.book} ${row.chapter}:${row.verse}`, row])).values()].slice(0, count);
    },
  };
}
export type Bible = ReturnType<typeof createBible>;

/** "Psalm 23:1 · KJV"; a translation with a credit line names itself there once ("시편 23:1", then
 *  "개역한글판 (대한성서공회 번역, 1961)" on its own line), never twice. Every verse screen and share card cites
 *  through this, so a Korean or Chinese verse never shows without its credit. */
export function citation(reference: string, translation: Translation): string {
  const credit = TRANSLATION_CREDIT[translation];
  return credit ? `${reference}\n${credit}` : `${reference} · ${TRANSLATION_NAME[translation]}`;
}

/** Korean and Chinese letters are never spaced apart: the small-caps letter-spacing of a label is for Latin
 *  letters only ("새 벽 말 씀" reads as four words). True when any text inside has a Han or Hangul letter. */
export function hasCjk(node: unknown): boolean {
  if (typeof node === 'string') return /[\p{Script=Han}\p{Script=Hangul}]/u.test(node);
  if (Array.isArray(node)) return node.some(hasCjk);
  return false;
}
