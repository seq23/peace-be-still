// Her recordings: play one back, delete it, or (with a plan) start the night with all of them.
import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { declarations } from '../ownNight/adapters';
import { OWN_NIGHT_MINUTES, type OwnNightMinutes } from '../ownNight/limits';
import { PlayBack } from '../ownNight/Recorder';
import { Choices } from '../ownNight/Screen';
import { useT } from '../settings';
import { fonts } from '../theme/tokens';
import { BackLink, Body, Card, Label, PillButton, Screen, TextLink, Title, usePalette } from '../ui';
import { Text } from '../ui/Text';
import type { Declaration, Declarations } from './declarations';
import { DeclarationPlay } from './Play';

export function DeclarationShelf({ paid, store = declarations, back }: { paid: boolean; store?: Declarations; back: () => void }) {
  const t = useT('journey');
  const c = usePalette();
  const [list, setList] = useState<Declaration[] | null | undefined>(undefined);
  /** The recording she is being asked about, or all of an unreadable list. */
  const [asking, setAsking] = useState<string>();
  const [problem, setProblem] = useState<'ownVoice.deleteFailed' | 'ownVoice.deleteAllFailed'>();
  const [minutes, setMinutes] = useState<OwnNightMinutes>(OWN_NIGHT_MINUTES[0]);
  const [playing, setPlaying] = useState(false);
  const read = useCallback(() => {
    setList(undefined);
    // Files no row names (a take cut off by a crash) are cleared once the list has been read.
    void store.list().then(rows => { setList(rows); if (rows) void store.sweep(); });
  }, [store]);
  useEffect(read, [read]);

  async function remove(id: string) {
    setProblem(undefined);
    const result = await store.remove(id);
    setAsking(undefined);
    if (result.ok) setList(result.list); else setProblem('ownVoice.deleteFailed');
  }
  async function removeAll() {
    setProblem(undefined);
    const result = await store.clear();
    setAsking(undefined);
    if (result.ok) setList(result.list); else setProblem('ownVoice.deleteAllFailed');
  }
  const alert = (words: string) => <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body }}>{words}</Text>;

  if (playing && paid && list?.length) return <DeclarationPlay list={list} minutes={minutes} close={() => setPlaying(false)} />;
  return <Screen>
    <BackLink onPress={back}>{t('common.back')}</BackLink>
    <Title>{t('ownVoice.title')}</Title>
    {problem ? alert(t(problem)) : null}
    {list === undefined ? <Body>{t('reader.loading')}</Body> : list === null ? <>
      {alert(t('ownVoice.unreadable'))}
      <TextLink onPress={read}>{t('ownVoice.tryAgain')}</TextLink>
      {asking === 'all' ? <View style={{ gap: 6 }}>
        <Body muted={false}>{t('ownVoice.deleteAllConfirm')}</Body>
        <TextLink danger onPress={() => void removeAll()}>{t('ownVoice.deleteAllYes')}</TextLink>
        <TextLink onPress={() => setAsking(undefined)}>{t('ownVoice.deleteAllNo')}</TextLink>
      </View> : <TextLink danger onPress={() => setAsking('all')}>{t('ownVoice.deleteAll')}</TextLink>}
    </> : !list.length ? <Body muted={false}>{t('ownVoice.empty')}</Body> : <>
      {paid ? <>
        <Choices<OwnNightMinutes> label={t('ownNight.length')} value={minutes} onChange={setMinutes}
          options={OWN_NIGHT_MINUTES.map(m => ({ value: m, text: t('listen.minutes', { minutes: m }) }))} />
        <PillButton onPress={() => setPlaying(true)}>{t('ownVoice.start')}</PillButton>
      </> : <Body muted={false}>{t('ownVoice.locked')}</Body>}
      {list.map(row => <Card key={row.id} style={{ gap: 6 }}>
        <Label>{new Date(row.savedAt).toLocaleDateString(t.locale, { month: 'short', day: 'numeric' })}</Label>
        <Body muted={false} style={{ fontFamily: fonts.serif }}>{row.words}</Body>
        <PlayBack key={row.recording} uri={row.recording} />
        {asking === row.id ? <>
          <Body muted={false}>{t('ownVoice.deleteConfirm')}</Body>
          <TextLink danger onPress={() => void remove(row.id)}>{t('ownVoice.deleteYes')}</TextLink>
          <TextLink onPress={() => setAsking(undefined)}>{t('ownVoice.deleteNo')}</TextLink>
        </> : <TextLink onPress={() => setAsking(row.id)}>{t('ownVoice.delete')}</TextLink>}
      </Card>)}
      <Body size={14}>{t('ownVoice.liveOnly')}</Body>
    </>}
  </Screen>;
}
