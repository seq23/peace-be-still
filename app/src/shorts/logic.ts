// Pure Story Shorts helpers (manifest parsing, URLs, and free/paid/teen/crisis gating).
// Kept free of React Native imports so unit tests run directly under node/tsx.
const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

export const FREE_SHORTS_LIMIT = 3;

export type StoryShortItem = {
  id: string;
  storyId: string;
  posterId: string;
  title: string;
  passageRef: string;
  translation: string;
  durationS: number;
  lane?: string;
  lang?: string;
  /** false: the video has no title or verse of its own, so the app writes them. Left out: the video has them. */
  wordsInVideo?: boolean;
};

export type StoryShortsManifest = {
  version: number;
  items: StoryShortItem[];
};

export const EMPTY_SHORTS_MANIFEST: StoryShortsManifest = { version: 0, items: [] };

function validItem(raw: unknown): StoryShortItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !ID.test(r.id)) return null;
  if (typeof r.storyId !== 'string' || !ID.test(r.storyId)) return null;
  const posterId = typeof r.posterId === 'string' && ID.test(r.posterId) ? r.posterId : r.id;
  if (typeof r.title !== 'string' || !r.title.trim()) return null;
  const passageRef = typeof r.passageRef === 'string' ? r.passageRef.trim() : '';
  const translation = typeof r.translation === 'string' && r.translation.trim() ? r.translation.trim() : 'KJV';
  const durationS = typeof r.durationS === 'number' && Number.isFinite(r.durationS) && r.durationS > 0 ? r.durationS : 60;
  const item: StoryShortItem = {
    id: r.id,
    storyId: r.storyId,
    posterId,
    title: r.title.trim(),
    passageRef,
    translation,
    durationS,
  };
  if (typeof r.lane === 'string' && r.lane.trim()) item.lane = r.lane.trim();
  if (typeof r.lang === 'string' && r.lang.trim()) item.lang = r.lang.trim();
  if (r.wordsInVideo === false) item.wordsInVideo = false;
  return item;
}

/** Parse and sanitize a raw manifest response; malformed input always becomes an empty manifest. */
export function parseShortsManifest(raw: unknown): StoryShortsManifest {
  if (!raw || typeof raw !== 'object') return EMPTY_SHORTS_MANIFEST;
  const m = raw as Partial<StoryShortsManifest>;
  const version = Number.isInteger(m.version) && (m.version as number) >= 0 ? (m.version as number) : 0;
  const items = Array.isArray(m.items)
    ? m.items.map(validItem).filter((x): x is StoryShortItem => x !== null)
    : [];
  return { version, items };
}

/**
 * Free/paid gate for Story Shorts:
 * - Today's Short is always free.
 * - The first 3 Shorts (indices 0..2) are free.
 * - Paid members unlock all Shorts.
 * - Past Shorts beyond index 2 require a paid plan (no teen unlimited-free bypass).
 */
export function isShortFree(index: number, isToday: boolean, isPaid: boolean, _isTeen = false): boolean {
  if (isPaid || isToday) return true;
  return index >= 0 && index < FREE_SHORTS_LIMIT;
}

/** Whether to render the upgrade card on a Short (never shown in crisis). */
export function shouldShowShortPaywall(
  index: number,
  isToday: boolean,
  isPaid: boolean,
  isTeen: boolean,
  inCrisis = false,
): boolean {
  if (inCrisis) return false;
  return !isShortFree(index, isToday, isPaid, isTeen);
}

/** The Shorts language of a locale tag: 'es-MX' → 'es', 'zh-Hans' → 'zh', none → 'en' (a short with no lang is English). */
export function shortsLanguage(tag: string | null | undefined): string {
  return (tag ?? '').trim().toLowerCase().split(/[-_]/)[0] || 'en';
}

/**
 * The feed one phone sees: only shorts in its app language; a language with no shorts gets the English ones.
 * Never a mix of languages, and never empty while English shorts exist. The free count (FREE_SHORTS_LIMIT) and
 * Today's short are read from this list, so both stay inside the phone's language.
 */
export function shortsForLanguage(items: StoryShortItem[], language: string | null | undefined): StoryShortItem[] {
  const want = shortsLanguage(language);
  const mine = items.filter(item => shortsLanguage(item.lang) === want);
  return mine.length ? mine : items.filter(item => shortsLanguage(item.lang) === 'en');
}

/**
 * Whether the Shorts feed starts muted. A web browser refuses to start a video with sound before the person
 * has touched the page (autoplay policy), and expo-video's web player leaves that refusal uncaught: a Short
 * opened straight from a link then threw "play() failed because the user didn't interact with the document
 * first" (tap-through, 4 Dec 2026). With no touch yet on the web, the feed starts muted and plays; the
 * Unmute button turns sound on. On a phone, or once the page has been touched, it starts with sound.
 */
export function startsMuted(platform: string, nav?: { userActivation?: { hasBeenActive?: boolean } }): boolean {
  return platform === 'web' && nav?.userActivation?.hasBeenActive === false;
}

/** The 9:16 box that fits an area whole: the video is never cropped and nothing is drawn over it. */
export function fitVideo(areaWidth: number, areaHeight: number): { width: number; height: number } {
  const width = Math.max(0, Math.min(areaWidth, (areaHeight * 9) / 16));
  return { width, height: (width * 16) / 9 };
}

/** The videos end on a drawn card naming both app stores (END_CARD_SECONDS in scripts/shorts/render-story-shorts.mjs).
 *  The app holds the picture a second before it, so a slow phone never shows it. The sound plays on to the end. */
export const END_CARD_SECONDS = 4;
export const HOLD_BEFORE_END_S = END_CARD_SECONDS + 1;
export const holdAt = (durationS: number): number => Math.max(0, durationS - HOLD_BEFORE_END_S);

/** Is the held picture up? Asked with where the player really is, never with a timer. */
export function nextHeld(held: boolean, currentTime: number, durationS: number): boolean {
  if (!(durationS > HOLD_BEFORE_END_S * 2)) return false; // too short to be one of these videos: play it whole
  if (currentTime >= holdAt(durationS)) return true;
  // Replay: the video surface still shows the end card until the first frames are drawn.
  return held && currentTime < 0.2;
}
