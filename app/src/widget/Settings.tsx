// The choice to show her wish's words on the widget, in Settings. Off unless she turns it on, and only for the wish
// she turned it on for: a new wish is hidden again. Nothing is offered on a phone without the widget.
import React from 'react';
import { View } from 'react-native';
import { useSettings, useT } from '../settings';
import { Body, Label, SwitchRow } from '../ui';
import { wishShown } from '../wish/open';
import { useWishBook } from '../wish/phone';
import { widgetAvailable } from './native';

export function WidgetSettings() {
  const { settings } = useSettings();
  return settings.door === 'mindset' && widgetAvailable() ? <Choice /> : null;
}

function Choice() {
  const { settings, save } = useSettings();
  const t = useT();
  const saved = useWishBook();
  const wish = saved.book?.wish;
  if (!wish || wish.arrivedAt || wishShown(settings, saved) !== true) return null;
  return (
    <View style={{ gap: 10, marginTop: 10 }}>
      <Label>{t('widget.title')}</Label>
      <SwitchRow title={t('widget.show')} detail={t('widget.seen')} value={settings.widgetWish === wish.id}
        onChange={on => save({ ...settings, widgetWish: on ? wish.id : undefined })} />
      <Body size={14}>{t('widget.how')}</Body>
    </View>
  );
}
