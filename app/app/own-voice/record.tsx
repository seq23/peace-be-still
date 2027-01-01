import { Redirect, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { rulesAge, onboarded, startRoute } from '../../src/model';
import { showsOwnVoice } from '../../src/ownVoice/gate';
import { RecordDeclaration } from '../../src/ownVoice/Record';
import { spokenFor } from '../../src/ownVoice/rules';
import { useCanUse } from '../../src/purchases/provider';
import { daily, useDeclaration } from '../../src/screens/daily/Daily';
import { useSettings, useT } from '../../src/settings';
import { Screen } from '../../src/ui';

function Today() {
  const t = useT('journey');
  const { settings } = useSettings();
  const router = useRouter();
  // The words stay the ones she opened, even if midnight passes while she records.
  const [now] = useState(() => new Date());
  const word = useDeclaration(now);
  const spoken = spokenFor(word, word.key ? t(word.key) : word.text!, settings.door, t.locale, word.key === 'daily.prayer');
  return <RecordDeclaration key={spoken.words} spoken={spoken}
    back={() => router.canGoBack() ? router.back() : router.replace('/today')}
    hear={() => router.push('/own-voice')} />;
}

export default function RecordRoute() {
  const { settings } = useSettings();
  const canUse = useCanUse();
  const state = daily.useRecord();
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  if (!showsOwnVoice({ age: rulesAge(settings) })) return <Redirect href="/nights" />;
  if (!canUse('ownNight')) return <Redirect href="/paid" />;
  // Her declaration topic is read first, so the words here match the ones on the page she came from.
  if (!state.ready && !state.failed) return <Screen>{null}</Screen>;
  return <Today />;
}
