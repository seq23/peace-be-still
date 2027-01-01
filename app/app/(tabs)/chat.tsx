import { Redirect, useLocalSearchParams } from 'expo-router';
import React, { useRef } from 'react';
import ChatScreen from '../../src/chat/ChatScreen';
import type { Key } from '../../src/i18n';
import { tabsFor } from '../../src/model';
import { momentById } from '../../src/moments';
import { useSettings, useT } from '../../src/settings';
import { Screen } from '../../src/ui';
import { HomeLink } from '../../src/ui/home';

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
  if (!open && !(opened.current && settings.saidChild)) return <Redirect href="/today" />;
  return <Screen edges={['top']}><HomeLink /><ChatScreen seed={from ? t(`moment.${from.id}.chat` as Key) : undefined} /></Screen>;
}
