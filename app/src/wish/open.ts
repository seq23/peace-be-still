// Who sees "My wish". Nobody is offered it while the release hold below is on. A language also waits until a native reader has passed its copy: that phone is not offered it and
// keeps the screens it had. A wish or page already saved is never hidden by switching language: it shows, all in
// English (wishLanguage), so she can still read it and let it go.
import type { Language } from '../i18n';
import { journeyLanguage, type Settings } from '../model';
import type { BookState } from './book';

export const WAITING_FOR_A_READER: readonly Language[] = ['es', 'ko', 'zh-Hans', 'zh-Hant'];

const waits = (language: Language) => WAITING_FOR_A_READER.includes(language);
/** The language the wish screens speak. */
export const wishLanguage = (language: Language): Language => (waits(language) ? 'en' : language);
/** The hold on My wish: off until the public privacy words say a wish and its pages are left out of backups (a
 *  separate change to legal/, waiting for the owner's yes). Off, nobody is offered it and Today keeps "Your scene". */
export const release = {
  privacyWordsPublic: false,
  /** Each way, and the return card ('return'), can be switched off by an over-the-air update: name it here. */
  off: [] as string[],
};
export const isOn = (id: string) => !release.off.includes(id);
/** Whether someone with nothing saved is offered it. */
export const wishOffered = (settings: Settings) => release.privacyWordsPublic && !waits(journeyLanguage(settings));

/** null: a waiting language, and what is saved for her has not been read yet. Unreadable counts as saved. */
export function wishShown(settings: Settings, { book, failed }: Pick<BookState, 'book' | 'failed'>): boolean | null {
  if (wishOffered(settings) || failed) return true;
  return book ? !!book.wish || book.pages.length > 0 || book.seen.length > 0 : null;
}
