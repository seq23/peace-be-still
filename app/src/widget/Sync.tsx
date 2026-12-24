// Keeps the widget in step with the app: the choice, the wish, the door and the language. Nothing is drawn.
import { useEffect, useSyncExternalStore } from 'react';
import { t } from '../i18n';
import { journeyLanguage } from '../model';
import { useSettings } from '../settings';
import { wishLanguage } from '../wish/open';
import { wishBook } from '../wish/phone';
import { widgetContent } from './content';
import { showOnWidget, widgetAvailable } from './native';

export function WidgetSync() {
  const { settings, ready, readFailed } = useSettings();
  const saved = useSyncExternalStore(wishBook.subscribe, wishBook.state, wishBook.state);
  const needsBook = !!settings.widgetWish;
  useEffect(() => { if (needsBook && widgetAvailable()) void wishBook.load(); }, [needsBook]);
  useEffect(() => {
    if (!ready) return;
    const quiet = t('widget.quiet', { locale: wishLanguage(journeyLanguage(settings)) });
    // Choices that cannot be read hide her words: the choice to show them cannot be known.
    const shown = readFailed ? { line: quiet } : widgetContent(settings, saved, quiet);
    if (shown) showOnWidget(shown, { line: quiet });
  }, [settings, ready, readFailed, saved]);
  return null;
}
