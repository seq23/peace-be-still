// Today's Mindset card: "My wish", or `before` (the "Your scene" card) while her language waits and nothing is saved.
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { clock, inSmallHours } from '../clock';
import { dayKey } from '../model';
import { useReminder } from '../reminders';
import { useSettings } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, Card, Label, TextLink, hangulWords, styles, usePalette } from '../ui';
import { openWay, wayFor } from './go';
import { wishShown } from './open';
import { letWishGo, useWishBook, useWishWays } from './phone';
import { Alert, Unreadable, useWishT } from './ui';
import { offeredDone, practiceDay } from './ways';

export function TodayWish({ now, before }: { now: Date; before: React.ReactNode }) {
  const { settings } = useSettings();
  const t = useWishT();
  const c = usePalette();
  const router = useRouter();
  const { book, failed, retry } = useWishBook();
  const { ways } = useWishWays(book?.wish?.id);
  const reminder = useReminder();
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
  if (!wish) return card(<>
    {/* The question is never put to her in the small hours. */}
    {inSmallHours(clock.now()) ? null : <TextLink onPress={() => router.push({ pathname: '/wish', params: { mode: 'add' } })}>{`${t('wish.today.add')}  ›`}</TextLink>}
    {write(t('wish.today.write'))}
  </>);

  const day = practiceDay(clock.now());
  const way = wayFor(ways?.chosen, day);
  // A page written today counts, except for 3-6-9, which comes back for each part of the day.
  const wrote = way !== '369' && book.pages.some(page => dayKey(new Date(page.savedAt)) === dayKey(now));
  const done = wrote || (!!ways && offeredDone(ways, way, clock.now()));
  const words = hangulWords(wish.text);
  // "See you tonight" is said by day only; from 6 PM to dawn tonight has come.
  const hour = clock.now().getHours();
  const doneLine = hour >= 5 && hour < 18 ? 'wish.today.done' : 'wish.today.doneNight';
  async function letGo() {
    const ok = await letWishGo();
    setNotSaved(!ok);
    if (!ok) return;
    setLetting(false);
    void reminder.off369();
  }
  return card(<>
    <Text lineBreakStrategyIOS={words.lineBreakStrategyIOS} style={[{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 26, color: c.ink }, words.style]}>{wish.text}</Text>
    <Body muted={false} size={15}>{t(done ? doneLine : `wish.today.way.${way}`)}</Body>
    {done ? write(t('wish.today.write')) : <TextLink onPress={() => openWay(router, way)}>{`${t('wish.today.begin')}  ›`}</TextLink>}
    <TextLink onPress={() => router.push('/ways')}>{`${t('wish.ways.title')}  ›`}</TextLink>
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
