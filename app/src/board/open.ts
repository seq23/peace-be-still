// Who sees "My board". It is part of My wish (../wish/open.ts), with its own release hold, and only a build that has
// the phone's picker and picture tools offers it. Pictures already on a board are never hidden by any of those.
import { rulesAge, type Settings } from '../model';
import { wishOffered } from '../wish/open';
import type { BoardState } from './book';

/** The hold on the board. On since the public privacy words say what a board keeps on the phone (legal/privacy.md,
 *  "Pictures you put on My board"). Off, nobody is offered it. */
export const boardRelease = { boardWordsPublic: true };

/** Whether someone with no pictures yet is offered it: a teen or an adult, never a child or an age not yet given. */
export const boardOffered = (settings: Settings, canRun: boolean) =>
  boardRelease.boardWordsPublic && (rulesAge(settings) === 'teen' || rulesAge(settings) === 'adult') && wishOffered(settings) && canRun;

/** null: not offered, and what is on her phone has not been read yet. Unreadable counts as saved. */
export function boardShown(settings: Settings, { photos, failed }: Pick<BoardState, 'photos' | 'failed'>, canRun: boolean): boolean | null {
  if (boardOffered(settings, canRun) || failed) return true;
  return photos ? photos.length > 0 : null;
}
