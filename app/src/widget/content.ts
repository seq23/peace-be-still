// What the home-screen widget is given. It is a copy kept outside the app's own files (the App Group on iPhone,
// shared preferences on Android), so her words go there only after she chose to show this wish (Settings.widgetWish
// holds that wish's id). Everything else, and every doubt, gets the quiet line.
import type { Settings } from '../model';
import type { BookState } from '../wish/book';
import { wishShown } from '../wish/open';

export type Shown = { line: string };

/** Null: her book is not read yet, so the widget is left as it is until it is. */
export function widgetContent(settings: Settings, saved: Pick<BookState, 'book' | 'failed'>, quiet: string, choicesUnread = false): Shown | null {
  const hidden = { line: quiet };
  // Saved choices that cannot be read hide her words: her choice to show them cannot be known.
  if (choicesUnread || settings.door !== 'mindset' || !settings.widgetWish || saved.failed) return hidden;
  if (!saved.book) return null;
  const wish = saved.book.wish;
  if (!wish || wish.arrivedAt || wish.id !== settings.widgetWish || wishShown(settings, saved) !== true) return hidden;
  return { line: wish.text };
}
