// More: every row opens a real screen (her catch 24 Nov 2026: the live app showed two rows that opened nothing).
// Saved verses live in the Bible, so the row shows only where the Bible tab does (tabsFor: none on the Mindset
// door, where /bible/* redirects to Today). The journal is on both doors (today/[page] has it outside faithOnly).
import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { boardShown } from '../../src/board/open';
import { boardCanRun, useBoard } from '../../src/board/phone';
import { tabsFor } from '../../src/model';
import { useSettings, useT } from '../../src/settings';
import { LinkRow, Screen, Title } from '../../src/ui';
import { HomeLink } from '../../src/ui/home';
import { useWishT } from '../../src/wish/ui';

export default function More() {
  const t = useT('journey');
  const { settings } = useSettings();
  const router = useRouter();
  const board = useWishT()('board.title');
  // My board is the Mindset door's; a board with pictures keeps its row whatever else changes.
  const boardRow = boardShown(settings, useBoard(), boardCanRun()) === true && settings.door === 'mindset';
  return (
    <Screen edges={['top']}>
      <HomeLink />
      <View style={{ marginTop: 8, marginBottom: 6 }}><Title>{t('tabs.more')}</Title></View>
      <LinkRow label={t('more.settings')} onPress={() => router.push('/settings')} />
      {boardRow && <LinkRow label={board} onPress={() => router.push('/board')} />}
      {tabsFor(settings).includes('bible') && <LinkRow label={t('more.saved')} onPress={() => router.push('/bible/saved')} />}
      <LinkRow label={t('more.journal')} onPress={() => router.push('/today/journal')} />
    </Screen>
  );
}
