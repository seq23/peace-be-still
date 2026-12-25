import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { contentLanguage } from '../i18n';
import { Text } from '../ui/Text';
import { useSettings, useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, Label, TextLink, usePalette } from '../ui';
import { madeForYouApi } from './api';
import { madeForYouCopy } from './copy';
import { madeForYou } from './switch';

/** Settings: "Delete my made-for-you sessions" (privacy policy: delete them in Settings at any time). */
export function MadeForYouSettings({ api = madeForYouApi }: { api?: Pick<typeof madeForYouApi, 'remove' | 'list'> }) {
  const { settings } = useSettings();
  const { locale } = useT('journey');
  const palette = usePalette();
  const [step, setStep] = useState<'idle' | 'confirm' | 'deleting' | 'done' | 'failed'>('idle');
  const age = settings.age;
  const door = settings.door;
  const router = useRouter();
  const [hasSessions, setHasSessions] = useState(false);
  useEffect(() => {
    if (madeForYou.offered || !age || age === 'child' || !door) return;
    const controller = new AbortController();
    const context = { age, door, kind: door === 'faith' ? 'psalm' : 'imagination', lang: contentLanguage(locale), shown: locale } as const;
    // A refusal (not subscribed, offline, never used) shows no link; the delete control below never depends on it.
    void api.list(context, controller.signal).then(shelf => setHasSessions(!!shelf.ready?.length || !!shelf.pending), () => undefined);
    return () => controller.abort();
  }, [age, api, door, locale]);
  if (!age || age === 'child') return null;
  const copy = madeForYouCopy(locale);
  async function erase() {
    setStep('deleting');
    try { await api.remove({ age: age! }); setStep('done'); } catch (error) {
      // No install token means nothing was ever sent, so there is nothing to delete.
      setStep(error instanceof Error && error.message === 'Install unavailable' ? 'done' : 'failed');
    }
  }
  return <>
    <Label>{copy('title')}</Label>
    {hasSessions && step !== 'done' && <TextLink onPress={() => router.push('/made-for-you')}>{copy('shelf')}</TextLink>}
    {step === 'done' ? <Body>{copy('settingsDone')}</Body>
      : step === 'idle' ? <TextLink onPress={() => setStep('confirm')}>{copy('settingsDelete')}</TextLink>
      : <>
        {step === 'failed'
          ? <Text accessibilityRole="alert" style={{ color: palette.wine, fontFamily: fonts.body }}>{copy('deleteFailed')}</Text>
          : <Body>{copy('settingsAsk')}</Body>}
        {step !== 'deleting' && <TextLink danger onPress={() => void erase()}>{copy('deleteYes')}</TextLink>}
        {step !== 'deleting' && <TextLink onPress={() => setStep('idle')}>{copy('deleteNo')}</TextLink>}
      </>}
  </>;
}
