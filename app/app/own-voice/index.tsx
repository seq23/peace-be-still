import { Redirect, useRouter } from 'expo-router';
import React from 'react';
import { onboarded, startRoute } from '../../src/model';
import { showsOwnVoice } from '../../src/ownVoice/gate';
import { DeclarationShelf } from '../../src/ownVoice/Shelf';
import { useCanUse } from '../../src/purchases/provider';
import { useSettings } from '../../src/settings';

export default function OwnVoiceRoute() {
  const { settings } = useSettings();
  const canUse = useCanUse();
  const router = useRouter();
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  if (!showsOwnVoice(settings)) return <Redirect href="/nights" />;
  // Without a plan the recordings are still hers: play each one back, or delete it.
  return <DeclarationShelf paid={canUse('ownNight')} back={() => router.canGoBack() ? router.back() : router.replace('/nights')} />;
}
