import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from '../ui/Text';
import { t, type Language } from '../i18n';
import { fonts } from '../theme/tokens';
import { BackLink, Body, Card, Label, PillButton, Screen, TextLink, Title, usePalette } from '../ui';
import { madeForYouApi, SessionError, type Ready, type SessionContext, type Shelf } from './api';
import { playedSessionKey } from './played';
import { madeForYouCopy, readyWhen } from './copy';
import { madeForYou } from './switch';
import { crisisLinks } from '../chat/crisisLines';
import { lineLinkProps } from '../chat/HelpLine';

type Props = {
  paid: boolean;
  context: SessionContext;
  close: () => void;
  /** The way to the plans screen, for an adult only. Without it the locked screen says what is free and offers nothing. */
  plans?: () => void;
  play: (row: Ready) => void;
  api?: typeof madeForYouApi;
  /** The crisis reply to show at once (the web preview's ?state=crisis). */
  crisis?: string;
  /** The screen's language (Korean, Chinese...); context.lang is the session's own (English or Spanish audio). */
  ui?: Language;
};

export function MadeForYouScreen({ paid, context, close, plans, play, api = madeForYouApi, crisis, ui = context.lang }: Props) {
  const copy = madeForYouCopy(ui);
  const back = t('common.back', { locale: ui });
  if (!paid) return <Screen>
    <BackLink onPress={close}>{back}</BackLink>
    <Title>{copy('title')}</Title>
    {/* Switched off: an old link or notification still lands here, so it says so. */}
    <Body>{copy(!madeForYou.offered ? 'unavailable' : plans ? 'locked' : 'free')}</Body>
    {madeForYou.offered && plans && <PillButton onPress={plans}>{copy('plans')}</PillButton>}
  </Screen>;
  return <Sessions context={context} close={close} play={play} api={api} crisis={crisis} ui={ui} />;
}

function Sessions({ context, close, play, api, crisis: shownCrisis, ui }: Pick<Props, 'context' | 'close' | 'play' | 'crisis'> & { api: typeof madeForYouApi; ui: Language }) {
  const { age, door, kind, lang } = context;
  const copy = madeForYouCopy(ui);
  const palette = usePalette();
  const focused = useIsFocused();
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [unplayed, setUnplayed] = useState<string | null>(null);
  const newest = shelf?.ready[0]?.id;
  useEffect(() => {
    if (!focused || !newest) return;
    let active = true;
    void AsyncStorage.getItem(playedSessionKey(newest)).then(played => {
      if (active) setUnplayed(played ? null : newest);
    }, () => { if (active) setUnplayed(null); });
    return () => { active = false; };
  }, [focused, newest]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, refresh] = useState(0);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<'limit' | 'failed' | 'preview' | 'full' | null>(null);
  const [crisis, setCrisis] = useState(shownCrisis ?? '');
  const submission = useRef(false);
  const requestVersion = useRef(0);

  useEffect(() => {
    if (!focused) return;
    const controller = new AbortController();
    const version = ++requestVersion.current;
    setLoadFailed(false);
    void api.list({ age, door, kind, lang }, controller.signal).then(result => {
      if (!controller.signal.aborted && version === requestVersion.current) setShelf(result);
    }, error => {
      if (controller.signal.aborted || version !== requestVersion.current) return;
      // A server that says the feature is closed (she has no session) is an empty shelf, not a failed load.
      if (error instanceof SessionError && error.code === 'NOT_AVAILABLE') setShelf({ ready: [], pending: null, ended: null, requestedToday: false, next: null });
      else setLoadFailed(true);
    });
    return () => controller.abort();
  }, [age, api, door, focused, kind, lang, revision]);

  async function submit() {
    const note = text.trim();
    if (submission.current || !note || note.length > 500) return;
    submission.current = true;
    setSending(true);
    setNotice(null);
    setCrisis('');
    try {
      const response = await api.submit(context, note);
      setText('');
      if (response.status === 'crisis') setCrisis(response.text);
      else if (response.status === 'preview') setNotice('preview');
      else {
        ++requestVersion.current;
        setShelf(previous => ({
          ready: previous?.ready ?? [], ended: null, requestedToday: true, next: previous?.next ?? null,
          pending: { id: response.id, day: response.day, dueAt: response.dueAt, late: false, retrying: false },
        }));
        refresh(value => value + 1);
      }
    } catch (error) {
      const code = error instanceof SessionError ? error.code : '';
      setNotice(code === 'DAILY_LIMIT' ? 'limit' : code === 'FULL' ? 'full' : 'failed');
      if (code === 'FULL' || code === 'DAILY_LIMIT') refresh(value => value + 1);
    } finally {
      submission.current = false;
      setSending(false);
    }
  }

  const journey = t(kind === 'psalm' ? 'journey.psalmNights.name' : 'journey.imaginationNights.name', { locale: ui });
  const date = new Intl.DateTimeFormat(ui, { dateStyle: 'long', timeZone: 'UTC' });
  const minutes = new Intl.NumberFormat(ui, { style: 'unit', unit: 'minute', unitDisplay: 'short' });
  const pending = shelf?.pending;
  const alert = (message: string) => <Text accessibilityRole="alert" style={{ color: palette.wine, fontFamily: fonts.body }}>{message}</Text>;
  // The form shows only when a request can really be taken: none waiting, none today, and a night with room.
  const canAsk = madeForYou.offered && !!shelf && !pending && !shelf.requestedToday && shelf.next !== null;

  return <Screen>
    <BackLink onPress={close}>{t('common.back', { locale: ui })}</BackLink>
    <Title>{copy('title')}</Title>
    <Label>{journey}</Label>
    {loadFailed && alert(copy('error'))}
    {pending && <Card>
      <Body muted={false}>{pending.late ? copy('late') : copy('readyStatus', { when: readyWhen(pending.dueAt, ui) })}</Body>
      {!pending.late && <Body size={14}>{copy(pending.retrying ? 'retrying' : 'pendingDetail')}</Body>}
    </Card>}
    {!pending && shelf?.ended && <Card><Body muted={false}>{copy(shelf.ended)}</Body></Card>}
    {!!shelf?.ready.length && <>
      <Label>{copy('shelf')}</Label>
      {shelf.ready.map(row => <Card key={row.id} onPress={() => play(row)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Body muted={false}>{`${journey} · ${minutes.format(Math.max(1, Math.round(row.seconds / 60)))}`}</Body>
          <Body size={14}>{date.format(new Date(row.day))}</Body>
          {row.id === newest && row.id === unplayed && <Label>{copy('new')}</Label>}
        </View>
        <Text aria-hidden style={{ color: palette.accent, fontSize: 21 }}>›</Text>
      </Card>)}
    </>}
    {(loadFailed || pending) && <TextLink onPress={() => refresh(value => value + 1)}>{copy('refresh')}</TextLink>}
    {!shelf && !loadFailed && <Body>{copy('loading')}</Body>}
    {!madeForYou.offered && shelf && !pending && !shelf.ended && !shelf.ready.length && <Body>{copy('unavailable')}</Body>}
    {crisis ? <View style={{ gap: 10 }}>
      <Text accessibilityRole="alert" style={{ color: palette.ink, fontFamily: fonts.body, fontSize: 17, lineHeight: 25 }}>{crisis}</Text>
      {/* The same one-tap help as chat: nobody in crisis at bedtime should have to copy a number. */}
      {crisisLinks(crisis, ui).map(link => <Pressable key={link.url} accessibilityRole="link" {...lineLinkProps(link.url)}
        style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 18, borderWidth: 1, borderColor: palette.accent, borderRadius: 24 }}>
        <Text style={{ color: palette.ink, fontFamily: fonts.strong, fontSize: 16 }}>{t(link.label, { ...link.values, locale: ui })}</Text>
      </Pressable>)}
      {/* A way back for a reply that fired on the wrong words: nothing was kept, and she can write again. */}
      <Body>{copy('crisisNothingSaved')}</Body>
      <Pressable accessibilityRole="button" onPress={() => { setCrisis(''); setText(''); }} style={{ minHeight: 48, justifyContent: 'center' }}>
        <Text style={{ color: palette.accent, fontFamily: fonts.strong, fontSize: 16 }}>{copy('writeAgain')}</Text>
      </Pressable>
    </View>
      : madeForYou.offered && shelf && !pending && !canAsk ? <Body>{copy(shelf.requestedToday ? 'usedToday' : 'full')}</Body>
      : canAsk && <React.Fragment>
        <Body>{copy('description')}</Body>
        <Body muted={false}>{copy('note')}</Body>
        <TextInput accessibilityLabel={copy('note')} multiline maxLength={500} editable={!sending}
          value={text} onChangeText={setText} style={{
            minHeight: 116, borderWidth: 1, borderColor: palette.line, borderRadius: 16, padding: 14,
            color: palette.ink, backgroundColor: palette.card, fontFamily: fonts.body, fontSize: 17, textAlignVertical: 'top',
          }} />
        <Body size={14}>{copy('counter', { count: text.length })}</Body>
        <Body size={14}>{copy(age === 'teen' ? 'privacyTeen' : 'privacy')}</Body>
        <Body size={14}>{copy('formPromise', { when: readyWhen(shelf!.next!, ui) })}</Body>
        {notice === 'preview' ? <Body>{copy(notice)}</Body> : notice && alert(copy(notice))}
        {sending ? <Body>{copy('sending')}</Body> : <PillButton disabled={!text.trim()} onPress={() => void submit()}>{copy('submit')}</PillButton>}
      </React.Fragment>}
  </Screen>;
}
