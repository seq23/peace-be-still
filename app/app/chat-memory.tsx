// "What the chat remembers" (Settings): the one note paid chat keeps about her, read from the server with her
// signed token, and a delete that asks first. A read that fails says so; "nothing remembered" is shown only when
// the server said so. Not offered under 13. Memory is for ages 18 and over: ages 13 to 17 see only that, and
// can still delete a note saved earlier. "No saved note" is never said while an earlier note still waits to be deleted.
import { Redirect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { Text } from '../src/ui/Text';
import { ageSettled, deleteChatMemory, deletePending, readChatMemory } from '../src/chat/api';
import { rulesAge, onboarded, startRoute } from '../src/model';
import { usePurchases } from '../src/purchases/provider';
import { useSettings, useT } from '../src/settings';
import { fonts } from '../src/theme/tokens';
import { BackLink, Body, Card, Label, Screen, TextLink, Title, usePalette } from '../src/ui';

type Read = { state: 'loading' } | { state: 'failed' } | { state: 'read'; summary: string | null; deleting: boolean };
type Erase = 'idle' | 'confirm' | 'deleting' | 'done' | 'failed';

export default function ChatMemoryScreen() {
  const { settings } = useSettings();
  const t = useT();
  const c = usePalette();
  const router = useRouter();
  const { paid } = usePurchases();
  const [read, setRead] = useState<Read>({ state: 'loading' });
  const [erase, setErase] = useState<Erase>('idle');
  const blocked = !onboarded(settings) || rulesAge(settings) === 'child';
  const adult = rulesAge(settings) === 'adult';

  const load = useCallback(async () => {
    setRead({ state: 'loading' });
    // First the age is settled and waiting deletes run, so what is read is true for her age now.
    try { await ageSettled(settings.age); setRead({ state: 'read', ...(await readChatMemory()) }); } catch { setRead({ state: 'failed' }); }
  }, [settings.age]);
  useEffect(() => { if (!blocked) void load(); }, [blocked, load]);

  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  if (rulesAge(settings) === 'child') return <Redirect href="/settings" />;

  async function remove() {
    setErase('deleting');
    try {
      await deleteChatMemory();
      const deleting = await deletePending();
      setErase('done');
      setRead({ state: 'read', summary: null, deleting });
    } catch { setErase('failed'); }
  }
  const alert = (text: string) => <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body, fontSize: 16, lineHeight: 23 }}>{text}</Text>;
  // A note on screen, or a read that failed (she may still want it gone), can be deleted.
  const canDelete = erase !== 'done' && ((read.state === 'read' && !!read.summary) || read.state === 'failed');

  return (
    <Screen>
      <BackLink onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}>{t('settings.title')}</BackLink>
      <Title>{t(adult ? 'memory.title' : 'memory.teen.title')}</Title>
      <Body>{t(!adult ? 'memory.teen.intro' : paid ? 'memory.intro.paid' : 'memory.intro.free')}</Body>
      {read.state === 'loading' ? <ActivityIndicator color={c.accent} accessibilityLabel={t('memory.loading')} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
        : read.state === 'failed' ? <>
          {alert(t(adult ? 'memory.failed' : 'memory.teen.failed'))}
          <TextLink onPress={() => void load()}>{t('memory.retry')}</TextLink>
        </>
        : read.summary ? <>
          <Label>{t('memory.note')}</Label>
          <Card><Body muted={false}>{read.summary}</Body></Card>
          {!adult && <Body muted={false}>{t('memory.teen.kept')}</Body>}
        </>
        : erase === 'done' ? <Body muted={false}>{t('memory.done')}</Body>
        : !read.deleting && <Body muted={false}>{t(adult ? 'memory.none' : 'memory.teen.none')}</Body>}
      {read.state === 'read' && read.deleting && <>
        <Body muted={false}>{t('memory.pending')}</Body>
        <TextLink onPress={() => void load()}>{t('memory.retry')}</TextLink>
      </>}
      {canDelete && (erase === 'idle'
        ? <TextLink onPress={() => setErase('confirm')}>{t(adult ? 'memory.delete' : 'memory.teen.delete')}</TextLink>
        : <>
          {erase === 'failed' ? alert(t('memory.deleteFailed')) : <Body muted={false}>{t(erase === 'deleting' ? 'memory.deleting' : 'memory.ask')}</Body>}
          {erase !== 'deleting' && <TextLink onPress={() => void remove()}>{t('memory.yes')}</TextLink>}
          {erase !== 'deleting' && <TextLink onPress={() => setErase('idle')}>{t('memory.no')}</TextLink>}
        </>)}
    </Screen>
  );
}
