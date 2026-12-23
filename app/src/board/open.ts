// Who sees "My board". It is part of My wish (../wish/open.ts), with its own release hold, and only a build that has
// the phone's picker and picture tools offers it. Pictures already on a board are never hidden by any of those.
import type { Settings } from '../model';
import { wishOffered } from '../wish/open';
import type { BoardState } from './book';

/** The hold on the board: off until the public privacy words say what a board keeps on the phone (a separate change
 *  to legal/, waiting for the owner's yes). Off, nobody is offered it. */
export const boardRelease = { boardWordsPublic: false };

/** Whether someone with no pictures yet is offered it. */
export const boardOffered = (settings: Settings, canRun: boolean) =>
  boardRelease.boardWordsPublic && wishOffered(settings) && canRun;

/** null: not offered, and what is on her phone has not been read yet. Unreadable counts as saved. */
export function boardShown(settings: Settings, { photos, failed }: Pick<BoardState, 'photos' | 'failed'>, canRun: boolean): boolean | null {
  if (boardOffered(settings, canRun) || failed) return true;
  return photos ? photos.length > 0 : null;
}
