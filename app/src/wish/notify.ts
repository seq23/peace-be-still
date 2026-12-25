// The notice on the day a sealed letter opens. It is set on this phone, only for a letter she asked about, and it says
// nothing of the letter: the app's name and one plain line, with no data riding on it.
import type { Letter } from './book';

export const LETTER_PREFIX = 'pbs-letter-';
/** Midday, not the start of her day: a few hours of travel west still leaves it on or after the day it opens. */
export const NOTICE_HOUR = 12;

export type LetterNotifications = {
  scheduled(): Promise<string[]>;
  cancel(id: string): Promise<void>;
  scheduleAt(id: string, content: { title: string; body: string }, date: Date): Promise<void>;
};

/** One notice for each day that has a closed letter she asked to hear about, only for a moment still to come. */
export function letterNotices(letters: readonly Letter[], now: Date): { id: string; date: Date }[] {
  const days = [...new Set(letters.filter(letter => letter.tell && !letter.openedAt).map(letter => letter.opensOn))].sort();
  return days.map(day => {
    const [year, month, date] = day.split('-').map(Number);
    return { id: LETTER_PREFIX + day, date: new Date(year, month - 1, date, NOTICE_HOUR) };
  }).filter(notice => notice.date.getTime() > now.getTime());
}

// One at a time, in the order asked: a delete right after a seal can never be overtaken by it.
let line: Promise<unknown> = Promise.resolve();

/** Makes the phone's letter notices match the book: a deleted or opened letter's is cancelled, the rest are set again
 *  for midday where the phone is now. The daily reminder's entries are left alone. */
export function syncLetterNotices(api: LetterNotifications, letters: readonly Letter[], content: { title: string; body: string }, now: Date): Promise<void> {
  const run = line.then(async () => {
    const wanted = letterNotices(letters, now);
    const keep = new Set(wanted.map(notice => notice.id));
    for (const id of await api.scheduled()) if (id.startsWith(LETTER_PREFIX) && !keep.has(id)) await api.cancel(id);
    for (const notice of wanted) await api.scheduleAt(notice.id, content, notice.date);
  });
  line = run.catch(() => undefined);
  return run;
}
