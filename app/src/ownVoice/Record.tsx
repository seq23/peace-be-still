// One screen to say today's words in her own voice. The recording is kept on this phone only.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { canRecord, declarations, keepDeclaration, previewRecording } from '../ownNight/adapters';
import { DECLARATIONS_MAX } from '../ownNight/limits';
import { PlayBack, useTake } from '../ownNight/Recorder';
import { DeclarationVerse } from '../screens/daily/DeclarationVerse';
import { useT } from '../settings';
import { fonts } from '../theme/tokens';
import { BackLink, Body, Card, PillButton, Screen, SpokenWords, TextLink, Title, usePalette } from '../ui';
import { Text } from '../ui/Text';
import { sameWords, type Declaration, type Declarations, type Spoken } from './declarations';

type Draft = { uri: string; seconds: number };
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const NOTES = { stopped: 'ownVoice.stopped', quiet: 'ownNight.recordQuiet' } as const;
const PROBLEMS = { denied: 'ownVoice.micDenied', failed: 'ownVoice.failed', short: 'ownVoice.short', full: 'ownVoice.full' } as const;

export function RecordDeclaration({ spoken, store = declarations, back, hear }: {
  spoken: Spoken; store?: Declarations; back: () => void; hear: () => void;
}) {
  const t = useT('journey');
  const c = usePalette();
  /** undefined: still reading. null: could not be read, so nothing is recorded over it. */
  const [list, setList] = useState<Declaration[] | null | undefined>(undefined);
  const [draft, setDraft] = useState<Draft>();
  const [problem, setProblem] = useState<'ownVoice.saveFailed' | 'full'>();
  const [elapsed, setElapsed] = useState(0);
  const unsaved = useRef<Draft | undefined>(undefined);
  const read = useCallback(() => { setList(undefined); void store.list().then(setList); }, [store]);
  useEffect(read, [read]);
  // A take she never saved goes when she leaves.
  useEffect(() => () => { if (unsaved.current) void store.discard(unsaved.current.uri); }, [store]);

  const kept = list?.find(row => sameWords(row, spoken));
  const shelfFull = !kept && !!list && list.filter(row => row.door === spoken.door).length >= DECLARATIONS_MAX;

  async function save(take: Draft) {
    unsaved.current = undefined;
    setProblem(undefined);
    const result = await store.save(spoken, take.uri, take.seconds);
    if (result.ok) { setDraft(undefined); setList(result.list); return; }
    unsaved.current = take;
    setDraft(take);
    setProblem(result.reason === 'full' ? 'full' : 'ownVoice.saveFailed');
  }
  function recorded(uri: string, seconds: number, interrupted?: boolean) {
    if (unsaved.current) void store.discard(unsaved.current.uri);
    const take = { uri, seconds };
    setProblem(undefined);
    // Her first take of these words is kept at once when she stopped it or the minute ran out: two taps. One cut off by a
    // call or by leaving the app may be half a saying, and a second take would replace one: both wait for Save.
    if (!kept && !interrupted) { void save(take); return; }
    unsaved.current = take;
    setDraft(take);
  }
  const take = useTake(keepDeclaration, recorded);
  const recording = take.state === 'recording';
  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    setElapsed(0);
    const tick = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    return () => clearInterval(tick);
  }, [recording]);

  const test = canRecord() ? null : previewRecording(t.locale === 'es' ? 'es' : 'en');
  const begin = () => { if (test) recorded(test.uri, test.seconds); else void take.start(); };
  const alert = (words: string) => <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body }}>{words}</Text>;

  return <Screen>
    <BackLink onPress={back}>{t('common.back')}</BackLink>
    <Title>{t('ownVoice.title')}</Title>
    <Card>
      <SpokenWords>{spoken.words}</SpokenWords>
      {spoken.passage ? <DeclarationVerse passage={spoken.passage} /> : null}
    </Card>
    {/* Chinese sentences sit against each other; the others take a space. */}
    <Body size={14}>{t('ownVoice.onlyYourself')}{t.locale.startsWith('zh') ? '' : ' '}{t('ownVoice.stays')}</Body>
    {list === undefined ? <Body>{t('reader.loading')}</Body> : list === null ? <>
      {alert(t('ownVoice.unreadable'))}
      <TextLink onPress={read}>{t('ownVoice.tryAgain')}</TextLink>
    </> : shelfFull ? <>
      <Body muted={false}>{t('ownVoice.shelfFull', { max: DECLARATIONS_MAX })}</Body>
      <PillButton onPress={hear}>{t('ownVoice.hear')}</PillButton>
    </> : recording ? <View style={{ gap: 10 }}>
      <Text accessibilityRole="timer" style={{ color: c.ink, fontFamily: fonts.serif, fontSize: 34 }}>{clock(elapsed)}</Text>
      <Body muted={false}>{t('ownVoice.recording')}</Body>
      <PillButton onPress={take.stop}>{t('ownVoice.stop')}</PillButton>
      <Body size={14}>{t('ownNight.leaveDrops')}</Body>
    </View> : <View style={{ gap: 10 }}>
      {take.state in NOTES && (take.state !== 'stopped' || draft) ? <Body muted={false}>{t(NOTES[take.state as keyof typeof NOTES])}</Body> : null}
      {take.state in PROBLEMS ? alert(t(PROBLEMS[take.state as keyof typeof PROBLEMS])) : null}
      {take.state === 'denied' ? <TextLink onPress={() => void Linking.openSettings()}>{t('reminder.settings.openPhone')}</TextLink> : null}
      {problem ? alert(problem === 'full' ? t('ownVoice.shelfFull', { max: DECLARATIONS_MAX }) : t(problem)) : null}
      {draft ? <>
        <PlayBack key={draft.uri} uri={draft.uri} />
        <PillButton onPress={() => void save(draft)}>{t('ownVoice.save')}</PillButton>
        <TextLink onPress={begin}>{t('ownVoice.again')}</TextLink>
      </> : kept ? <>
        <Body muted={false}>{t('ownVoice.saved')}</Body>
        <PillButton onPress={hear}>{t('ownVoice.hear')}</PillButton>
        <PlayBack key={kept.recording} uri={kept.recording} />
        <TextLink onPress={begin}>{t('ownVoice.again')}</TextLink>
      </> : <PillButton onPress={begin}>{t('ownVoice.record')}</PillButton>}
    </View>}
  </Screen>;
}
