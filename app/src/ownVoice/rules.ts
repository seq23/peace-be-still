// Who is offered her own voice, and which words she records. No phone or screen code here, so tests can run it.
import { isCjk, type Language } from '../i18n';
import type { Spoken } from './declarations';

/** The first version that has it. A build or an update numbered lower shows nothing of it. */
export const OWN_VOICE_VERSION = '1.1.0';

export function versionAtLeast(version: string | undefined, least: string): boolean {
  if (!version) return false;
  const have = version.split('.').map(Number);
  const need = least.split('.').map(Number);
  for (let i = 0; i < need.length; i++) {
    const part = have[i] ?? 0;
    if (!Number.isFinite(part)) return false;
    if (part !== need[i]) return part > need[i];
  }
  return true;
}

/** Adults only, on a phone that can record and keep it (the iPhone), or the marked web preview. */
export const offersOwnVoice = (age: string | null, phone: boolean, version: string | undefined) =>
  age === 'adult' && phone && versionAtLeast(version, OWN_VOICE_VERSION);

/**
 * Today's words as she will say them: the declaration with its verse; in Korean and Chinese the day's prayer with its
 * verse; on a 새벽기도 morning that day's written prayer. A prayer is never named a declaration.
 */
export function spokenFor(word: { passage?: string; dawn?: { word: { prayer: string; ref: string } } }, line: string,
  door: string | null, locale: Language, prayerLine: boolean): Spoken {
  if (word.dawn) return { door: 'faith', words: word.dawn.word.prayer, passage: word.dawn.word.ref, prayer: true };
  return {
    door: door === 'mindset' ? 'mindset' : 'faith', words: line,
    ...(word.passage ? { passage: word.passage } : {}), ...(prayerLine || isCjk(locale) ? { prayer: true } : {}),
  };
}
