// Today's Mindset card: "My wish", or `before` (the "Your scene" card) while her language waits and nothing is saved.
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { boardShown } from '../board/open';
import { boardCanRun, useBoard } from '../board/phone';
import { Text } from '../ui/Text';
import { clock, inSmallHours } from '../clock';
import { useReminder } from '../reminders';
import { useSettings } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, Card, Label, TextLink, hangulWords, styles, usePalette } from '../ui';
import { isMonthly, lettersReady } from './book';
import { openWay, wayFor } from './go';
import { isOn, wishShown } from './open';
import { letWishGo, useCameBack, useWishBook, useWishWays, wishVisit } from './phone';
import { Alert, Unreadable, useWishT } from './ui';
import { isQuiet, offeredDone, practiceDay } from './ways';

export function TodayWish({ before }: { before: React.ReactNode }) {
  const { settings } = useSettings();
  const t = useWishT();
  const c = usePalette();
  const router = useRouter();
  const { book, failed, retry } = useWishBook();
  const { ways } = useWishWays(book?.wish?.id);
  const reminder = useReminder();
  const board = boardShown(settings, useBoard(), boardCanRun());
  const [letting, setLetting] = useState(false);
  const [notSaved, setNotSaved] = useState(false);
  const cameBack = useCameBack(book?.wish?.id, practiceDay(clock.now()));

  if (!wishShown(settings, { book, failed })) return <>{before}</>;

  const card = (body: React.ReactNode, done = false) => (
    <Card>
      <View style={[styles.row, { alignItems: 'flex-start' }]}>
        <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: done ? c.accent : c.line, backgroundColor: done ? c.accent : undefined, marginTop: 2 }} />
        <View style={[styles.grow, { gap: 6 }]}>
          <Label>{t('wish.today.label')}</Label>
          {/* A letter whose day has come is said first, whatever else the card holds. */}
          {book && isOn('letter') && lettersReady(book.letters, practiceDay(clock.now())).length
            ? <TextLink onPress={() => openWay(router, 'letter')}>{`${t('quiet.letter.ready')}  ›`}</TextLink> : null}
          {body}
        </View>
      </View>
    </Card>
  );
  if (failed) return card(<Unreadable retry={() => void retry()} />);
  if (!book) return null;
  const write = (label: string) => <TextLink onPress={() => router.push('/pages')}>{`${label}  ›`}</TextLink>;
  const wish = book.wish;
  // The question is never put to her in the small hours.
  const add = inSmallHours(clock.now()) ? null
    : <TextLink onPress={() => router.push({ pathname: '/wish', params: { mode: 'add' } })}>{`${t('wish.today.add')}  ›`}</TextLink>;
  const myBoard = board ? <TextLink onPress={() => router.push('/board')}>{`${t('board.title')}  ›`}</TextLink> : null;
  if (!wish) return card(<>
    {add}
    {write(t('wish.today.write'))}
    {book.seen.length && isOn('showing') ? <TextLink onPress={() => openWay(router, 'showing')}>{`${t('wish.way.showing')}  ›`}</TextLink> : null}
    {myBoard}
  </>);

  const day = practiceDay(clock.now());
  // On her monthly day Today offers the begin and let go, whatever else she chose.
  const way = isMonthly(book.monthly, clock.now()) && isOn('letgo') ? 'letgo' : wayFor(ways?.chosen, day);
  const onDay = (at: number) => practiceDay(new Date(at)) === day;
  // A page written today counts, except for 3-6-9, which comes back for each part of the day. A line she noticed
  // today is what "It's showing up" asks for.
  const wrote = way !== '369' && book.pages.some(page => onDay(page.savedAt));
  const done = wrote || (way === 'showing' && book.seen.some(line => onDay(line.at))) || (way === 'letter' && book.letters.some(letter => onDay(letter.at)))
    || (!!ways && offeredDone(ways, way, clock.now()));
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
  const hers = <Text lineBreakStrategyIOS={words.lineBreakStrategyIOS} style={[{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 26, color: c.ink }, words.style]}>{wish.text}</Text>;
  const change = <TextLink onPress={() => { wishVisit.dismiss(); router.push({ pathname: '/wish', params: { mode: 'edit' } }); }}>{t('wish.today.change')}</TextLink>;
  const confirm = letting ? <View style={{ gap: 4 }}>
      <Body size={14}>{t('wish.today.letGoNote')}</Body>
      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        <TextLink onPress={() => void letGo()}>{t('wish.today.letGoYes')}</TextLink>
        <TextLink onPress={() => { setLetting(false); setNotSaved(false); }}>{t('wish.today.letGoNo')}</TextLink>
      </View>
      {notSaved ? <Alert>{t('wish.today.letGoFailed')}</Alert> : null}
    </View> : null;
  const letLink = <TextLink onPress={() => setLetting(true)}>{t('wish.today.letGo')}</TextLink>;

  if (wish.arrivedAt) return card(<>
    {hers}
    <Body muted={false} size={15}>{t('wish.today.arrived', { date: new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium' }).format(new Date(wish.arrivedAt)) })}</Body>
    {add}
    {write(t('wish.today.write'))}
    {myBoard}
    {confirm ?? letLink}
  </>, true);

  // Back after a week or more: her wish where she left it, once, and never how long it has been.
  if (cameBack && isOn('return')) {
    const line = book.seen.find(seen => seen.wishId === wish.id);
    return card(<>
      <Text style={[styles.t2, { color: c.ink }]}>{t('wish.return.title')}</Text>
      {line ? <Body size={15}>{line.text}</Body> : null}
      {hers}
      <TextLink onPress={() => { wishVisit.dismiss(); openWay(router, way); }}>{`${t('wish.return.pick')}  ›`}</TextLink>
      {myBoard}
      {confirm ?? <View style={[styles.row, { flexWrap: 'wrap' }]}>{change}{letLink}</View>}
    </>);
  }

  return card(<>
    {hers}
    <Body muted={false} size={15}>{t(done ? doneLine : isQuiet(way) ? `quiet.${way}.today` : `wish.today.way.${way}`)}</Body>
    {done ? write(t('wish.today.write')) : <TextLink onPress={() => openWay(router, way)}>{`${t('wish.today.begin')}  ›`}</TextLink>}
    {myBoard}
    <TextLink onPress={() => router.push('/ways')}>{`${t('wish.ways.title')}  ›`}</TextLink>
    {confirm ?? <View style={[styles.row, { flexWrap: 'wrap' }]}>{change}{letLink}</View>}
  </>, done);
}
