// My wish and her pages, kept on the phone as one file. Nothing here sends anything anywhere.
// Promises: a save that fails leaves what was saved; a file that cannot be read is "unknown", never "empty"
// (so nothing is written over it); a row this build does not understand is written back untouched.
// Pure, so the tests run it with a fake phone.

export const WISH_MAX = 140;
export const PAGE_MAX = 10000;

export interface Wish { id: string; text: string; at: number }
export interface Page { id: string; wishId: string | null; prompt: number; text: string; at: number; savedAt: number }
export interface Book { wish: Wish | null; pages: Page[] }

export interface BookStorage {
  /** The whole file, or null when nothing was ever saved. Throws when the phone cannot read it. */
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
}

type Raw = { v: 1; wish?: unknown; past?: unknown[]; pages: unknown[] };

const row = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object';
const isWish = (x: unknown): x is Wish => row(x) && typeof x.id === 'string' && typeof x.text === 'string' && !!x.text && typeof x.at === 'number';
const isPage = (x: unknown): x is Page => row(x) && typeof x.id === 'string' && typeof x.text === 'string' && typeof x.savedAt === 'number';

/** True when a text is a complete book (of any version), so a copy cut off mid-write is never taken for one. */
export const isWholeBook = (text: string | null) => {
  if (text === null) return false;
  try { return Array.isArray((JSON.parse(text) as Raw | null)?.pages); } catch { return false; }
};

function parse(text: string | null): Raw {
  if (text === null) return { v: 1, pages: [] };
  const raw = JSON.parse(text) as Raw | null;
  // A newer build's file is not ours to rewrite.
  if (!raw || raw.v !== 1 || !Array.isArray(raw.pages)) throw new Error('WISH_BOOK_UNREADABLE');
  return raw;
}

const view = (raw: Raw): Book => ({
  wish: isWish(raw.wish) ? raw.wish : null,
  pages: raw.pages.filter(isPage).sort((a, b) => b.savedAt - a.savedAt),
});

/** At most `max` characters, never ending on half of an emoji. */
export const cut = (text: string, max: number) => text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '');

export const newId = (now = Date.now()) => `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export interface BookState { book: Book | null; ready: boolean; failed: boolean }

export function createBook(storage: BookStorage, now: () => number = Date.now) {
  let state: BookState = { book: null, ready: false, failed: false };
  // One line of reads and writes: two quick saves never overwrite each other.
  let line: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();
  const publish = (next: BookState) => { state = next; listeners.forEach(listener => listener()); };
  const next = <T,>(job: () => Promise<T>) => {
    const run = line.then(job);
    line = run.catch(() => undefined);
    return run;
  };
  const read = async () => {
    try {
      const raw = parse(await storage.read());
      publish({ book: view(raw), ready: true, failed: false });
      return raw;
    } catch (error) {
      publish({ book: null, ready: false, failed: true });
      throw error;
    }
  };
  /** Reads what is on the phone now, changes it and writes it. False: nothing was saved. */
  const change = (edit: (raw: Raw) => Raw) => next(async () => {
    const changed = edit(await read());
    await storage.write(JSON.stringify(changed));
    publish({ book: view(changed), ready: true, failed: false });
  }).then(() => true, () => false);

  return {
    state: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    load: () => next(read).then(() => undefined, () => undefined),
    /** Adds her wish, or changes its words. Empty words are not a wish. */
    keepWish(words: string) {
      const text = cut(words.trim(), WISH_MAX);
      if (!text) return Promise.resolve(false);
      return change(raw => isWish(raw.wish)
        ? { ...raw, wish: { ...raw.wish, text } }
        // A wish row this build cannot read is set aside, never overwritten.
        : { ...raw, past: raw.wish ? [...(raw.past ?? []), raw.wish] : raw.past, wish: { id: newId(now()), text, at: now() } });
    },
    /** She lets this one go: the wish is deleted from the phone, with any set aside before it. Her pages stay. */
    letGo: () => change(raw => {
      const left: Raw = { ...raw, wish: null };
      delete left.past;
      return left;
    }),
    /** Saves one page under its own id. Empty words never replace saved ones. */
    savePage(page: { id: string; prompt: number; text: string }) {
      const text = cut(page.text, PAGE_MAX);
      if (!text.trim()) return Promise.resolve(true);
      return change(raw => {
        const at = raw.pages.findIndex(p => isPage(p) && p.id === page.id);
        const old = at < 0 ? null : raw.pages[at] as Page;
        const saved: Page = {
          id: page.id, prompt: page.prompt, text, savedAt: now(),
          at: old?.at ?? now(), wishId: old ? old.wishId : isWish(raw.wish) ? raw.wish.id : null,
        };
        return { ...raw, pages: old ? raw.pages.map((p, i) => (i === at ? saved : p)) : [...raw.pages, saved] };
      });
    },
    deletePage: (id: string) => change(raw => ({ ...raw, pages: raw.pages.filter(p => !(isPage(p) && p.id === id)) })),
  };
}

export type WishBook = ReturnType<typeof createBook>;
