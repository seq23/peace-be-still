import { Redirect, useLocalSearchParams } from 'expo-router';
import React, { useRef } from 'react';
import { View } from 'react-native';
import ChatScreen from '../../src/chat/ChatScreen';
import { HelpLine, phoneRegion } from '../../src/chat/HelpLine';
import type { Key } from '../../src/i18n';
import { onboarded, rulesAge, tabsFor } from '../../src/model';
import { momentById } from '../../src/moments';
import { StoreCard, StoreNotice, useStoreCard } from '../../src/parent/StoreScreens';
import { useSettings, useT } from '../../src/settings';
import { fonts } from '../../src/theme/tokens';
import { Body, Screen, Title, usePalette } from '../../src/ui';
import { HomeLink } from '../../src/ui/home';

function ChatOff() {
  const t = useT('journey');
  const c = usePalette();
  return (
    <Screen edges={['top']}>
      <HomeLink />
      <Title>{t('parent.chatOff.title')}</Title>
      <Body>{t('parent.chatOff.body')}</Body>
      <HelpLine testID="chat-off-help" region={phoneRegion()} t={t} style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: c.ink }} link={c.accent} />
    </Screen>
  );
}

export default function Chat() {
  const { settings } = useSettings();
  const t = useT('journey');
  // "Talk it through" from a "For when…" moment (God's Word door only) opens chat with her first words in the box.
  const { moment } = useLocalSearchParams<{ moment?: string }>();
  const from = settings.door === 'faith' ? momentById(moment) : undefined;
  // Under-13s have no chat, even by a typed link. A chat that closed while open keeps its last reply and its help
  // lines on screen (the server answers nothing more than those).
  const open = tabsFor(settings).includes('chat');
  const opened = useRef(open);
  // True while chat holds a conversation or words in the box. The store never takes those off the screen.
  const held = useRef(false);
  const store = useStoreCard(held);
  // Switched off under Teens and parents: a link says so, with the crisis line, instead of landing somewhere else.
  if (settings.aiOff && onboarded(settings) && rulesAge(settings) !== 'child') return <ChatOff />;
  // The store's answer changed the rules, or Google wants her age confirmed: said here first, even where that closes
  // chat. Under 13 the tab itself goes, so when she was not on this screen Today says it. Google's confirm is an
  // ask, so it waits for an empty chat.
  const notice = settings.storeNotice === 'verify' && held.current ? undefined : settings.storeNotice;
  const over = notice ? <StoreNotice t={t} notice={notice} /> : null;
  // Over a conversation, a notice lies on top and she has it back after OK. Where the answer closed chat, nothing
  // is kept under it.
  if (over && (!open || !held.current)) return over;
  if (!over) {
    if (!open && !(opened.current && settings.saidChild)) return <Redirect href="/today" />;
    // Before the first question, the card that says what the phone is about to be asked.
    if (store.gate === 'card') return <StoreCard t={t} onDone={store.open} />;
    if (store.gate === 'checking') return <Screen edges={['top']}><HomeLink /></Screen>;
  }
  return (
    <>
      {over}
      <View style={{ flex: 1, display: over ? 'none' : 'flex' }}>
        <Screen edges={['top']}><HomeLink /><ChatScreen held={held} covered={!!over} seed={from ? t(`moment.${from.id}.chat` as Key) : undefined} /></Screen>
      </View>
    </>
  );
}
