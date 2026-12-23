// Who sees "My wish". Nobody is offered it while the release hold below is on. A language also waits until a native
// reader has passed its copy (owner ruling): a phone set to it sees no part of the wish, in any language, and keeps
// the screens it had. What she saved before she switched stays on the phone and shows again when she switches back.
import type { Language } from '../i18n';
import { journeyLanguage, type Settings } from '../model';
import type { BookState } from './book';

export const WAITING_FOR_A_READER: readonly Language[] = ['es', 'ko', 'zh-Hans', 'zh-Hant'];

const waits = (settings: Settings) => WAITING_FOR_A_READER.includes(journeyLanguage(settings));
/** The hold on My wish: off until the public privacy words say a wish and its pages are left out of backups (a
 *  separate change to legal/, waiting for the owner's yes). Off, nobody is offered it and Today keeps "Your scene". */
export const release = { privacyWordsPublic: false };
/** Whether someone with nothing saved is offered it. */
export const wishOffered = (settings: Settings) => release.privacyWordsPublic && !waits(settings);

type Saved = Pick<BookState, 'book' | 'failed'>;

/** null: what is saved for her has not been read yet. Unreadable counts as saved. */
export function wishShown(settings: Settings, { book, failed }: Saved): boolean | null {
  if (waits(settings)) return false;
  if (wishOffered(settings) || failed) return true;
  return book ? !!book.wish || book.pages.length > 0 : null;
}

/** Her saved wish, for a screen outside the wish's own (Own night): only where the wish itself shows. */
export const wishHope = (settings: Settings, saved: Saved) => (wishShown(settings, saved) ? saved.book?.wish?.text : undefined);
