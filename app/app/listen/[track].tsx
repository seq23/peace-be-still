import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { contentLanguage } from '../../src/i18n';
import { listenTracks } from '../../src/screens/listen/preview';
import { onboarded, startRoute } from '../../src/model';
import { useSettings, useT } from '../../src/settings';
import { Body, BackLink, Screen } from '../../src/ui';
import { MadeForYouListen } from '../../src/madeForYou/Listen';
import { NowPlaying } from '../../src/screens/listen/NowPlaying';
import { trackBelongsToDoor } from '../../src/screens/listen/catalog';

export default function Listen() {
  const { settings } = useSettings();
  const { track: id, play } = useLocalSearchParams<{ track: string; play?: string }>();
  const router = useRouter();
  const t = useT('journey');
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  if (typeof id === 'string' && id.startsWith('made-for-you-') && settings.door && settings.age) {
    return <MadeForYouListen key={`${id}:${settings.age}:${settings.door}:${t.locale}`}
      id={id.slice('made-for-you-'.length)} age={settings.age} door={settings.door} />;
  }
  // The lists offer contentLanguage audio (English on a Korean or Chinese phone), so the player takes the same.
  const track = listenTracks().find(item => item.sha256 === id && item.lang === contentLanguage(t.locale) && trackBelongsToDoor(item, settings.door));
  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/nights');
  }
  if (!track) return <Screen><BackLink onPress={close}>{t('common.back')}</BackLink><Body>{t('listen.emptyShelf')}</Body></Screen>;
  return <NowPlaying key={track.file} track={track} close={close} autoplay={play === '1'} />;
}
