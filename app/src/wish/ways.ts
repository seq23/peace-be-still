// The counted ways (3-6-9, 55x5, repeat it, mirror, whisper) and the way she chose. Kept in its own file beside the
// wish, so a damaged count never locks her wish or pages. Every count belongs to one wish: a write for a wish she
// has let go is refused, and a new wish starts at nothing. Nothing is ever "missed": 3-6-9 is counted per practice
// day, and 55x5 moves on only when a set of 55 is complete, however many days that takes.
import { cut, type BookState, type BookStorage } from './book';

export const WAY_IDS = ['pages', '369', '55x5', 'thanks', 'declaration', 'repeat', 'mirror', 'whisper', 'one', 'scene', 'showing', 'letgo', 'letter', 'rewrite', 'wheel', 'minute', 'cups', 'pillow'] as const;
export type WayId = (typeof WAY_IDS)[number];
/** The quiet ways: their words are under quiet.* (the others are under wish.*). */
export const QUIET_WAYS = ['letter', 'rewrite', 'wheel', 'minute', 'cups', 'pillow'] as const;
export type QuietWay = (typeof QUIET_WAYS)[number];
export const isQuiet = (way: string): way is QuietWay => (QUIET_WAYS as readonly string[]).includes(way);

export const PARTS = ['morning', 'midday', 'night'] as const;
export const TARGETS_369 = [3, 6, 9] as const;
export const LINES_55 = 55;
export const ROUND_55 = 5;
export const DAYS_55 = 5;
/** Say it three times: the mirror, the whisper, and the point where "Repeat it" counts as done. */
export const SAY_TIMES = 3;
export const LINE_MAX = 280;
export type Tap = 'repeat' | 'mirror' | 'whisper';

/** A night that runs past midnight is still the same day: a new practice day starts at 4 a.m. */
export const DAY_STARTS_AT = 4;
export function practiceDay(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < DAY_STARTS_AT ? 1 : 0), 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Which part of a 3-6-9 day the clock is in: 0 morning, 1 midday, 2 night. */
export function partNow(now: Date): 0 | 1 | 2 {
  const hour = now.getHours();
  return hour < DAY_STARTS_AT || hour >= 17 ? 2 : hour < 12 ? 0 : 1;
}

/** `thing`: today's one small thing (also "mine to do"); `then`: her if-something-gets-in-the-way line. */
export interface Day { three: [number, number, number]; repeat: number; mirror: number; whisper: number; thing: string; then: string; did: number; released: number; quiet: number }
/** `sets`: days of 55 complete; `lines`: lines in the set now open; `last`: the day the last set was completed. */
export interface Run55 { sets: number; lines: number; last: string | null }
export interface Ways { chosen: WayId | null; days: Record<string, Day>; run: Run55; draft: string }

interface Raw { v: 1; wishId: string; chosen?: WayId; days: Record<string, Day>; run: Run55; draft?: string }

const count = (value: unknown, max = 100_000) => (Number.isInteger(value) && (value as number) > 0 ? Math.min(value as number, max) : 0);
const dayOf = (value: unknown): Day => {
  const d = (value && typeof value === 'object' ? value : {}) as Partial<Day>;
  const three = Array.isArray(d.three) ? d.three : [];
  return {
    three: [count(three[0], TARGETS_369[0]), count(three[1], TARGETS_369[1]), count(three[2], TARGETS_369[2])],
    repeat: count(d.repeat), mirror: count(d.mirror), whisper: count(d.whisper),
    thing: typeof d.thing === 'string' ? cut(d.thing, LINE_MAX) : '',
    then: typeof d.then === 'string' ? cut(d.then, LINE_MAX) : '',
    did: count(d.did, 1), released: count(d.released), quiet: count(d.quiet, 1),
  };
};
const empty = (wishId: string): Raw => ({ v: 1, wishId, days: {}, run: { sets: 0, lines: 0, last: null } });

function parse(text: string | null, wishId: string): Raw {
  if (text === null) return empty(wishId);
  let raw: Partial<Raw>;
  try { raw = JSON.parse(text) as Partial<Raw>; } catch { throw new Error('WISH_WAYS_UNREADABLE'); }
  if (!raw || raw.v !== 1 || typeof raw.wishId !== 'string') throw new Error('WISH_WAYS_UNREADABLE');
  // Another wish's counts are not this one's.
  if (raw.wishId !== wishId) return empty(wishId);
  const days: Record<string, Day> = {};
  for (const [key, value] of Object.entries(raw.days ?? {})) days[key] = dayOf(value);
  const run = raw.run ?? { sets: 0, lines: 0, last: null };
  return {
    v: 1, wishId, days,
    run: { sets: count(run.sets, DAYS_55), lines: count(run.lines, LINES_55 - 1), last: typeof run.last === 'string' ? run.last : null },
    ...(WAY_IDS.includes(raw.chosen as WayId) && { chosen: raw.chosen }),
    ...(typeof raw.draft === 'string' && { draft: cut(raw.draft, LINE_MAX) }),
  };
}

export const isWholeWays = (text: string | null) => {
  if (text === null) return false;
  try { return (JSON.parse(text) as { v?: unknown }).v !== undefined; } catch { return false; }
};

const view = (raw: Raw): Ways => ({ chosen: raw.chosen ?? null, days: raw.days, run: raw.run, draft: raw.draft ?? '' });
export const todayOf = (ways: Ways, day: string): Day => ways.days[day] ?? dayOf(null);
/** A set of 55 was finished today: the next opens tomorrow. */
export const setDoneToday = (run: Run55, day: string) => run.last === day;
export const runFinished = (run: Run55) => run.sets >= DAYS_55;

/** Has she done a whole way today? (Pages are counted by the wish book, not here.) */
export function wayDoneToday(ways: Ways, day: string): boolean {
  const today = todayOf(ways, day);
  return today.three.some((n, i) => n >= TARGETS_369[i]) || setDoneToday(ways.run, day)
    || today.repeat >= SAY_TIMES || today.mirror >= SAY_TIMES || today.whisper >= SAY_TIMES
    || today.did > 0 || today.released > 0 || today.quiet > 0;
}

/** Is the way Today offers already done? 3-6-9 comes back for each part of the day, so only the part due now counts. */
export function offeredDone(ways: Ways, way: WayId, now: Date): boolean {
  if (way !== '369') return wayDoneToday(ways, practiceDay(now));
  const part = partNow(now);
  return todayOf(ways, practiceDay(now)).three[part] >= TARGETS_369[part];
}

export interface WaysState { wishId: string | null; ways: Ways | null; failed: boolean }
export interface WaysStorage extends BookStorage { remove(): Promise<void> }

/** Which wish the phone holds: null when it was read and holds none, undefined when it could not be read. */
export const wishIdOf = ({ book, failed }: BookState): string | null | undefined =>
  (failed || !book ? undefined : book.wish?.id ?? null);

/** `wishNow` says which wish is on the phone at this moment (see `wishIdOf`). */
export function createWays(storage: WaysStorage, wishNow: () => Promise<string | null | undefined>) {
  let state: WaysState = { wishId: null, ways: null, failed: false };
  let line: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();
  const publish = (next: WaysState) => { state = next; listeners.forEach(listener => listener()); };
  const next = <T,>(job: () => Promise<T>) => {
    const run = line.then(job);
    line = run.catch(() => undefined);
    return run;
  };
  const read = async (wishId: string) => {
    try {
      const raw = parse(await storage.read(), wishId);
      publish({ wishId, ways: view(raw), failed: false });
      return raw;
    } catch (error) {
      publish({ wishId, ways: null, failed: true });
      throw error;
    }
  };
  /** False: nothing was saved. */
  const change = (wishId: string, edit: (raw: Raw) => Raw) => next(async () => {
    if (await wishNow() !== wishId) return false;
    const changed = edit(await read(wishId));
    await storage.write(JSON.stringify(changed));
    publish({ wishId, ways: view(changed), failed: false });
    return true;
  }).catch(() => false);
  const onDay = (raw: Raw, day: string, edit: (d: Day) => Day): Raw => {
    const days = { ...raw.days, [day]: edit(dayOf(raw.days[day])) };
    // A fortnight of counts is plenty; nothing reads further back.
    for (const old of Object.keys(days).sort().slice(0, -14)) delete days[old];
    return { ...raw, days };
  };
  const add55 = (raw: Raw, day: string, lines: number): Raw => {
    const { run } = raw;
    if (runFinished(run) || setDoneToday(run, day)) return raw;
    const total = run.lines + lines;
    return { ...raw, run: total >= LINES_55 ? { sets: run.sets + 1, lines: 0, last: day } : { ...run, lines: total } };
  };
  const add369 = (raw: Raw, day: string, part: 0 | 1 | 2, lines: number) => onDay(raw, day, d => {
    const three: Day['three'] = [...d.three];
    three[part] = Math.min(three[part] + lines, TARGETS_369[part]);
    return { ...d, three };
  });

  return {
    state: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    load: (wishId: string) => next(() => read(wishId)).then(() => undefined, () => undefined),
    choose: (wishId: string, way: WayId) => change(wishId, raw => ({ ...raw, chosen: way })),
    /** The line she is typing, kept so closing the app loses nothing. */
    keepDraft: (wishId: string, text: string) => change(wishId, raw => ({ ...raw, draft: cut(text, LINE_MAX) })),
    /** One typed line: counted, and the box is cleared. */
    line369: (wishId: string, day: string, part: 0 | 1 | 2) => change(wishId, raw => ({ ...add369(raw, day, part, 1), draft: '' })),
    /** She wrote this part on paper: it counts the same. */
    paper369: (wishId: string, day: string, part: 0 | 1 | 2) => change(wishId, raw => add369(raw, day, part, TARGETS_369[part])),
    line55: (wishId: string, day: string) => change(wishId, raw => ({ ...add55(raw, day, 1), draft: '' })),
    /** A round of five on paper; near the end of a set it fills what is left. */
    paper55: (wishId: string, day: string) => change(wishId, raw => add55(raw, day, ROUND_55)),
    restart55: (wishId: string) => change(wishId, raw => ({ ...raw, run: { sets: 0, lines: 0, last: null } })),
    /** Repeating has no ceiling; the mirror and the whisper stop at three, however fast she taps. */
    tap: (wishId: string, day: string, tap: Tap) => change(wishId, raw => onDay(raw, day, d => ({ ...d, [tap]: tap === 'repeat' ? d[tap] + 1 : Math.min(d[tap] + 1, SAY_TIMES) }))),
    /** Kept as she types, empty included: clearing the box is her choice. */
    thing: (wishId: string, day: string, field: 'thing' | 'then', text: string) => change(wishId, raw => onDay(raw, day, d => ({ ...d, [field]: cut(text, LINE_MAX) }))),
    did: (wishId: string, day: string) => change(wishId, raw => onDay(raw, day, d => ({ ...d, did: 1 }))),
    /** A minute, two cups or the pillow, done today: nothing is kept but that. */
    quiet: (wishId: string, day: string) => change(wishId, raw => onDay(raw, day, d => ({ ...d, quiet: 1 }))),
    /** She let something go. Only that it happened is kept: the words never reach this store. */
    release: (wishId: string, day: string) => change(wishId, raw => onDay(raw, day, d => ({ ...d, released: d.released + 1 }))),
    /** A file whose wish was let go but would not delete (or the app died in between) goes now, so no typed line of
     *  hers stays behind. Only when the wish is known to be gone: an unreadable wish book keeps every count. */
    sweep: () => next(async () => { if (await wishNow() === null) await storage.remove(); }).catch(() => undefined),
    /** Takes the file off the phone: her letting a wish go (`then`), or starting a damaged count again. The wish
     *  goes first, so a let-go that cannot be saved costs her no count. A count tapped meanwhile waits for this
     *  turn, then finds its wish gone and writes nothing. */
    clear: (then?: () => Promise<boolean>) => next(async () => {
      if (then && !(await then())) return false;
      // Once the wish is gone, a file that will not delete belongs to no wish and is never read again.
      await (then ? storage.remove().catch(() => undefined) : storage.remove());
      publish({ wishId: null, ways: null, failed: false });
      return true;
    }).catch(() => false),
  };
}

export type WishWays = ReturnType<typeof createWays>;
