// Pure Story Shorts helpers (manifest parsing, URLs, and free/paid/teen/crisis gating).
// Kept free of React Native imports so unit tests run directly under node/tsx.
const ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

export const FREE_SHORTS_LIMIT = 10;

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
 * - The first 10 Shorts (indices 0..9) are free.
 * - Paid members unlock all Shorts.
 * - Teens are never shown paywall upsells.
 * - Past Shorts beyond index 9 require a paid plan for adults.
 */
export function isShortFree(index: number, isToday: boolean, isPaid: boolean, isTeen: boolean): boolean {
  if (isPaid || isToday || isTeen) return true;
  return index >= 0 && index < FREE_SHORTS_LIMIT;
}

/** Whether to render the upgrade card on a Short (never shown to teens or in crisis). */
export function shouldShowShortPaywall(
  index: number,
  isToday: boolean,
  isPaid: boolean,
  isTeen: boolean,
  inCrisis = false,
): boolean {
  if (isTeen || inCrisis) return false;
  return !isShortFree(index, isToday, isPaid, isTeen);
}
