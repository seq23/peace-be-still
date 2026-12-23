// Today's Mindset card: "My wish", or `before` (the "Your scene" card) while her language waits and nothing is saved.
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { boardShown } from '../board/open';
import { boardCanRun, useBoard } from '../board/phone';
import { clock, inSmallHours } from '../clock';
import { dayKey } from '../model';
import { useSettings } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, Card, Label, TextLink, hangulWords, styles, usePalette } from '../ui';
import { wishShown } from './open';
import { useWishBook, wishBook } from './phone';
import { Alert, Unreadable, useWishT } from './ui';

export function TodayWish({ now, before }: { now: Date; before: React.ReactNode }) {
  const { settings } = useSettings();
  const t = useWishT();
  const c = usePalette();
  const router = useRouter();
  const { book, failed, retry } = useWishBook();
  const board = boardShown(settings, useBoard(), boardCanRun());
  const [letting, setLetting] = useState(false);
  const [notSaved, setNotSaved] = useState(false);

  if (!wishShown(settings, { book, failed })) return <>{before}</>;

  const card = (body: React.ReactNode, done = false) => (
    <Card>
      <View style={[styles.row, { alignItems: 'flex-start' }]}>
        <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: done ? c.accent : c.line, backgroundColor: done ? c.accent : undefined, marginTop: 2 }} />
        <View style={[styles.grow, { gap: 6 }]}>
          <Label>{t('wish.today.label')}</Label>
          {body}
        </View>
      </View>
    </Card>
  );
  if (failed) return card(<Unreadable retry={() => void retry()} />);
  if (!book) return null;
  const write = (label: string) => <TextLink onPress={() => router.push('/pages')}>{`${label}  ›`}</TextLink>;
  const wish = book.wish;
  const myBoard = board ? <TextLink onPress={() => router.push('/board')}>{`${t('board.title')}  ›`}</TextLink> : null;
  if (!wish) return card(<>
    {/* The question is never put to her in the small hours. */}
    {inSmallHours(clock.now()) ? null : <TextLink onPress={() => router.push({ pathname: '/wish', params: { mode: 'add' } })}>{`${t('wish.today.add')}  ›`}</TextLink>}
    {write(t('wish.today.write'))}
    {myBoard}
  </>);

  const done = book.pages.some(page => dayKey(new Date(page.savedAt)) === dayKey(now));
  const words = hangulWords(wish.text);
  // "See you tonight" is said by day only; from 6 PM to dawn tonight has come.
  const hour = clock.now().getHours();
  const doneLine = hour >= 5 && hour < 18 ? 'wish.today.done' : 'wish.today.doneNight';
  async function letGo() {
    const ok = await wishBook.letGo();
    setNotSaved(!ok);
    if (ok) setLetting(false);
  }
  return card(<>
    <Text lineBreakStrategyIOS={words.lineBreakStrategyIOS} style={[{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 26, color: c.ink }, words.style]}>{wish.text}</Text>
    <Body muted={false} size={15}>{t(done ? doneLine : 'wish.pages.firstTitle')}</Body>
    {write(t(done ? 'wish.today.write' : 'wish.today.begin'))}
    {myBoard}
    {letting ? <View style={{ gap: 4 }}>
      <Body size={14}>{t('wish.today.letGoNote')}</Body>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        <TextLink onPress={() => void letGo()}>{t('wish.today.letGoYes')}</TextLink>
        <TextLink onPress={() => { setLetting(false); setNotSaved(false); }}>{t('wish.today.letGoNo')}</TextLink>
      </View>
      {notSaved ? <Alert>{t('wish.today.letGoFailed')}</Alert> : null}
    </View> : <View style={[styles.row, { flexWrap: 'wrap' }]}>
      <TextLink onPress={() => router.push({ pathname: '/wish', params: { mode: 'edit' } })}>{t('wish.today.change')}</TextLink>
      <TextLink onPress={() => setLetting(true)}>{t('wish.today.letGo')}</TextLink>
    </View>}
  </>, done);
}
