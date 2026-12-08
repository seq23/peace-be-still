import type { Age } from './model';
import type { Track } from './player/library';

// The one native store rating ask (SKStoreReviewController on iOS, Play In-App Review on Android).
// The platform sheet decides itself whether to show and enforces its own caps (Apple: 3 in 365 days).
// On top of that:
// - triggers only after a real win: at least 1 completed whispered sleep session (Psalm Nights,
//   Imagination Nights, or Made-for-You), checked on a calm daytime open (never in the small hours);
// - never on first launch, and never on the web preview;
// - never for under-18 / teen-only or under-13 gated flows (adults 18+ only);
// - never more than once per 90 days;
// - fails silently if StoreReview is unavailable or throws;
// - no satisfaction question before the native sheet (review gating is banned by Google policy and the FTC).
export const RATING_PROMPT_KEY = 'peace-be-still-rating-prompt';
export const DAY_MS = 86_400_000;
export const COOLDOWN_DAYS = 90;
export const COOLDOWN_MS = COOLDOWN_DAYS * DAY_MS;

export interface ReviewSheet {
  isAvailableAsync(): Promise<boolean>;
  requestReview(): Promise<void>;
}

export interface RatingStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export type RatingRecord = {
  firstOpenedAt?: string;
  completedSleepSessions: number;
  lastCompletedSleepAt?: string;
  lastAskedAt?: string;
};

export interface RatingState {
  read(): Promise<RatingRecord>;
  recordFirstOpen(now: Date): Promise<RatingRecord>;
  recordSleepSessionCompleted(now: Date): Promise<RatingRecord>;
  markAsked(now: Date): Promise<RatingRecord>;
}

/** Whispered sleep sessions that count toward the "Aha!" win (excludes 3 AM back-to-sleep, Bible chapters, and stories). */
export function isWhisperedSleepTrack(track: Pick<Track, 'kind' | 'journey'>): boolean {
  if (track.journey === 'back-to-sleep') return false;
  return track.kind === 'psalm-night' || track.kind === 'imagination-night' || track.kind === 'made-for-you';
}

const validIso = (value: unknown): string | undefined =>
  typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : undefined;

/** Reads what was saved; anything missing or unreadable falls back to a clean record. */
export function parseRatingRecord(raw: string | null): RatingRecord {
  try {
    const saved = raw ? (JSON.parse(raw) as Partial<RatingRecord>) : {};
    if (!saved || typeof saved !== 'object') return { completedSleepSessions: 0 };
    const count =
      typeof saved.completedSleepSessions === 'number' &&
      Number.isInteger(saved.completedSleepSessions) &&
      saved.completedSleepSessions >= 0
        ? saved.completedSleepSessions
        : 0;
    const firstOpenedAt = validIso(saved.firstOpenedAt);
    const lastCompletedSleepAt = validIso(saved.lastCompletedSleepAt);
    const lastAskedAt = validIso(saved.lastAskedAt);
    return {
      completedSleepSessions: count,
      ...(firstOpenedAt ? { firstOpenedAt } : {}),
      ...(lastCompletedSleepAt ? { lastCompletedSleepAt } : {}),
      ...(lastAskedAt ? { lastAskedAt } : {}),
    };
  } catch {
    return { completedSleepSessions: 0 };
  }
}

/** On-device rating prompt state stored alongside the app's other AsyncStorage records. */
export function ratingState(store: RatingStore): RatingState {
  const read = async () => parseRatingRecord(await store.getItem(RATING_PROMPT_KEY));
  const write = async (record: RatingRecord) => {
    await store.setItem(RATING_PROMPT_KEY, JSON.stringify(record));
    return record;
  };
  return {
    read,
    async recordFirstOpen(now) {
      const current = await read();
      if (current.firstOpenedAt) return current;
      return write({ ...current, firstOpenedAt: now.toISOString() });
    },
    async recordSleepSessionCompleted(now) {
      const current = await read();
      const iso = now.toISOString();
      return write({
        ...current,
        firstOpenedAt: current.firstOpenedAt ?? iso,
        completedSleepSessions: current.completedSleepSessions + 1,
        lastCompletedSleepAt: iso,
      });
    },
    async markAsked(now) {
      const current = await read();
      return write({ ...current, lastAskedAt: now.toISOString() });
    },
  };
}

export type RatingResult =
  | 'asked'
  | 'restricted-age'
  | 'small-hours'
  | 'first-launch'
  | 'no-completed-session'
  | 'cooldown'
  | 'unavailable'
  | 'failed';

/**
 * Call on a calm app open (e.g. next morning after completing a whispered sleep session).
 * Never throws: a rating ask must never interrupt or break the app.
 */
export async function askForRating(
  deps: { state: RatingState; sheet: ReviewSheet; age: Age | null; smallHours?: boolean },
  now = new Date(),
): Promise<RatingResult> {
  try {
    if (deps.age !== 'adult') return 'restricted-age';
    if (deps.smallHours) return 'small-hours';
    const record = await deps.state.read();
    if (!record.firstOpenedAt) {
      await deps.state.recordFirstOpen(now);
      return 'first-launch';
    }
    if (record.completedSleepSessions < 1) return 'no-completed-session';
    if (record.lastAskedAt && now.getTime() - Date.parse(record.lastAskedAt) < COOLDOWN_MS) return 'cooldown';
    if (!(await deps.sheet.isAvailableAsync())) return 'unavailable';
    // Marked before the sheet opens, so a crash or throw mid-sheet can never lead to a second ask within 90 days.
    await deps.state.markAsked(now);
    await deps.sheet.requestReview();
    return 'asked';
  } catch {
    return 'failed';
  }
}
