// Keeps the letter notices in step with the book, at each open of the app, each change and each return to it (the clock
// or the time zone may have moved). Nothing is drawn. A book that cannot be read leaves the phone's notices as they are.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { clock } from '../clock';
import { reminderApi } from '../reminders';
import { useSettings } from '../settings';
import { syncLetterNotices } from './notify';
import { wishBook } from './phone';
import { useWishT } from './ui';

export function LetterSync() {
  const t = useWishT();
  const { ready } = useSettings();
  const saved = useSyncExternalStore(wishBook.subscribe, wishBook.state, wishBook.state);
  const [returns, setReturns] = useState(0);
  useEffect(() => {
    if (!reminderApi()) return;
    void wishBook.load();
    const listening = AppState.addEventListener('change', next => { if (next === 'active') setReturns(count => count + 1); });
    return () => listening.remove();
  }, []);
  useEffect(() => {
    const api = reminderApi();
    if (!api || !ready || !saved.ready || !saved.book) return;
    void syncLetterNotices(api, saved.book.letters, { title: t('reminder.title'), body: t('quiet.letter.notice') }, clock.now())
      .catch(() => undefined); // the next open tries again
  }, [ready, saved, t, returns]);
  return null;
}
