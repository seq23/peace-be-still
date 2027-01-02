// The age range the phone's app store will share (Apple's Declared Age Range, Google Play Age Signals). Only ever a
// band: no birthday or range is kept, and the store's answer only closes things (model.rulesAge).
//
// A phone that cannot be asked is never read as adult: the library itself answers "18 or older" for iPhones before
// iOS 26 and on the web, so the system is checked here before anything is called.
import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import { phoneRegion } from '../chat/HelpLine';
import { rulesAge, type Settings } from '../model';

export type StoreAnswer = 'adult' | 'teen' | 'child' | 'declined' | 'verify' | 'unknown';
type Library = typeof import('expo-age-range');

/** How long a screen waits before it carries on. A later answer still applies. */
export const ANSWER_WAIT_MS = 4000;
/** After her tap the store shows its own sheet, which she reads. Only a store that never answers reaches this. */
export const SHEET_WAIT_MS = 120_000;

/** null where there is no store to ask: the web, an iPhone before iOS 26, or a build made without the library. */
function library(): Library | null {
  const asks = Platform.OS === 'android' || (Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26);
  // The library throws as it loads when its native half is missing, so that is looked for first.
  return asks && requireOptionalNativeModule('ExpoAgeRange') ? (require('expo-age-range') as Library) : null;
}

export const storeName = (): 'Apple' | 'Google' | null => (library() ? (Platform.OS === 'ios' ? 'Apple' : 'Google') : null);

/** US phones, and any phone where the store says sharing is required. */
export async function mayAsk(): Promise<boolean> {
  const store = library();
  if (!store) return false;
  if (phoneRegion() === 'US') return true;
  try { return (await store.isEligibleForAgeFeaturesAsync()) === true; } catch { return false; }
}

/** The younger reading of a range. No range, or one that fits nothing, is unknown. */
export function bandOf(range: { lowerBound?: number | null; upperBound?: number | null } | null | undefined): StoreAnswer {
  const low = typeof range?.lowerBound === 'number' ? range.lowerBound : null;
  const high = typeof range?.upperBound === 'number' ? range.upperBound : null;
  if (low !== null) return low >= 18 ? 'adult' : low >= 13 ? 'teen' : 'child';
  // Nothing below: under the first age asked about (13), or under 18.
  if (high !== null) return high <= 13 ? 'child' : high <= 18 ? 'teen' : 'unknown';
  return 'unknown';
}

/** One question to the store. `access` is Google's request that shows its own sheet: only after her tap.
 *  Every failure is unknown, which changes nothing. */
export async function askStore(access: boolean): Promise<StoreAnswer> {
  try {
    const store = library();
    if (!store) return 'unknown';
    if (access && Platform.OS === 'android') {
      const status = await store.requestAgeSignalsAccessAsync();
      if (status === 'VERIFICATION_REQUIRED') return 'verify';
      if (status === 'NOT_SHARED') return 'declined';
    }
    return bandOf(await store.requestAgeRangeAsync({ threshold1: 13, threshold2: 18 }));
  } catch (error) {
    // Closing Google's sheet is her "no", like Apple's decline: the card does not come back every day.
    // Each code is its own platform's: TASK_CANCELLED is documented for Google's sheet only.
    const code = (error as { code?: string } | null)?.code;
    const no = code === 'ERR_AGE_RANGE_USER_DECLINED' || (code === 'ERR_AGE_RANGE_TASK_CANCELLED' && Platform.OS === 'android');
    return no ? 'declined' : 'unknown';
  }
}

const today = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

/** A new answer replaces the last one from the store and touches no other mark. Declined and unknown leave it. */
export function withStoreAnswer(s: Settings, answer: StoreAnswer, now = new Date()): Settings {
  const next: Settings = { ...s, storeChecked: today(now) };
  if (answer === 'unknown') return next;
  if (answer === 'declined') return { ...next, storeAsk: 'declined' };
  // Google's card shows once, not on every check.
  if (answer === 'verify') return { ...next, storeAsk: 'verify', storeNotice: s.storeAsk === 'verify' ? s.storeNotice : 'verify' };
  next.storeAsk = 'answered';
  next.storeAge = answer === 'adult' ? undefined : answer;
  const band = rulesAge(next);
  // A card only where the answer changed the rules of someone already using the app.
  next.storeNotice = s.age && band !== rulesAge(s) && (band === 'teen' || band === 'child') ? band
    : s.storeNotice === band ? s.storeNotice : undefined;
  return next;
}

/** A birth year just saved that is older than the store's range: the rules it gets are the store's, so say why. */
export const sayWhy = (s: Settings): Settings =>
  s.storeAge && s.storeAge === rulesAge(s) && s.age !== s.storeAge ? { ...s, storeNotice: s.storeAge } : s;

/** Whether the card that comes before the question is due: never answered, and not already tried today. */
export const cardDue = (s: Settings, now = new Date()) => !!s.age && !s.storeAsk && s.storeChecked !== today(now);

/** Google's later checks show nothing, so they run once a day. Apple's can show its sheet, so after the first answer
 *  it is asked again only when she taps "Check again". */
export const quietCheckDue = (s: Settings, now = new Date()) =>
  Platform.OS === 'android' && !!s.storeAsk && s.storeChecked !== today(now);
