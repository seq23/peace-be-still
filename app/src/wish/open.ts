// Who sees "My wish". Nobody is offered it while the release hold below is on. A language can also be held (none is):
// that phone is not offered it and keeps the screens it had. A wish or page already saved is never hidden by switching
// to a held language: it shows, all in English (wishLanguage), so she can still read it and let it go.
import type { Language } from '../i18n';
import { journeyLanguage, type Settings } from '../model';
import type { BookState } from './book';

/** Held only while the privacy page its readers are shown does not cover My wish. Korean and Chinese phones are shown the
 *  English page (app/paid), Spanish phones the Spanish one; both name My wish. No native-reader hold (owner ruling 23 Dec 2026).
 *  Also held: a language whose phone could ever send a wish off with no notice in that language (test/wishStays.unit.ts). */
export const HELD_LANGUAGES: Language[] = [];

const held = (language: Language) => HELD_LANGUAGES.includes(language);
/** The language the wish screens speak. */
export const wishLanguage = (language: Language): Language => (held(language) ? 'en' : language);
/** The hold on My wish: off until the public privacy words say a wish and its pages are left out of backups (a
 *  separate change to legal/). On: both privacy pages say so. Off, nobody is offered it and Today keeps "Your scene". */
export const release = {
  privacyWordsPublic: true,
  /** Each way, and the return card ('return'), can be switched off by an over-the-air update: name it here. */
  off: [] as string[],
};
export const isOn = (id: string) => !release.off.includes(id);
/** Whether someone with nothing saved is offered it. */
export const wishOffered = (settings: Settings) => release.privacyWordsPublic && !held(journeyLanguage(settings));

type Saved = Pick<BookState, 'book' | 'failed'>;

/** null: a held language, and what is saved for her has not been read yet. Unreadable counts as saved. */
export function wishShown(settings: Settings, { book, failed }: Saved): boolean | null {
  if (wishOffered(settings) || failed) return true;
  return book ? !!book.wish || book.pages.length > 0 || book.seen.length > 0 || book.letters.length > 0 || !!book.letterDraft : null;
}

/** Her saved wish, for Own night, which can send it off the phone: never in a held language, even where the wish
 *  screens still show it, and elsewhere only where they do. */
export const wishHope = (settings: Settings, saved: Saved) =>
  !held(journeyLanguage(settings)) && wishShown(settings, saved) ? saved.book?.wish?.text : undefined;
