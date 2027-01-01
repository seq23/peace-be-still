// "What do you hope for?" and "Say it as if it's here", Mindset door only. Her words are saved on the phone and
// nothing on this screen sends them anywhere.
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { rulesAge, mayWriteOwnNight, onboarded, startRoute } from '../src/model';
import { useSettings } from '../src/settings';
import { BackLink, Body, Card, PillButton, Screen, TextLink, Title } from '../src/ui';
import { wishAsk } from '../src/wish/ask';
import { cut, WISH_MAX } from '../src/wish/book';
import { wishShown } from '../src/wish/open';
import { useWishBook, wishBook } from '../src/wish/phone';
import { AboveKeyboard, Alert, Grid, HerLine, NeedPerson, Unreadable, useWide, useWishT, WritingBox } from '../src/wish/ui';
import { isBareStarter, withStarter } from '../src/wish/words';

type Mode = 'first' | 'add' | 'edit';
const CHIPS = ['love', 'money', 'work', 'home', 'peace', 'myself'] as const;

export default function WishRoute() {
  const { settings } = useSettings();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const saved = useWishBook();
  // The question follows the journey choice once; arriving here is that once.
  useEffect(() => { wishAsk.pending = false; }, []);
  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  const shown = wishShown(settings, saved);
  if (settings.door !== 'mindset' || shown === false) return <Redirect href="/today" />;
  if (shown === null) return null;
  return <WishScreens mode={mode === 'add' || mode === 'edit' ? mode : 'first'} />;
}

function WishScreens({ mode }: { mode: Mode }) {
  const { settings } = useSettings();
  const t = useWishT();
  const router = useRouter();
  const wide = useWide();
  const { book, failed, retry } = useWishBook();
  const [step, setStep] = useState<'hope' | 'now'>(mode === 'edit' ? 'now' : 'hope');
  // null until she touches the box, so a change starts from her saved words.
  const [typed, setTyped] = useState<string | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  const [typing, setTyping] = useState(false);
  const [truer, setTruer] = useState(false);
  const busy = useRef(false);
  const savedHere = useRef(false);

  const leave = () => (mode !== 'first' && router.canGoBack() ? router.back() : router.replace('/today'));
  if (failed) return <Screen>
    <BackLink onPress={leave}>{t('common.back')}</BackLink>
    <Unreadable retry={() => void retry()} />
  </Screen>;
  if (!book) return <Screen>{null}</Screen>;
  // One wish at a time: asking again never writes over the one she has.
  // A wish that arrived makes room for the next one.
  if (mode === 'edit' ? !book.wish : !savedHere.current && book.wish && !book.wish.arrivedAt) return <Redirect href="/today" />;

  const starter = (key: 'have' | 'am' | 'love' | 'thanks' | 'learning' | 'allowed' | 'ready') => t(`wish.now.${key}`);
  const starters = (['have', 'am', 'love', 'thanks', 'learning', 'allowed', 'ready'] as const).map(starter);
  const text = typed ?? (mode === 'edit' ? book.wish?.text ?? '' : '');
  const empty = step === 'hope' ? !text.trim() : isBareStarter(text, starters);
  const chips = CHIPS.filter(chip => chip !== 'love' || rulesAge(settings) === 'adult');
  const examples: string[] = chips.map(chip => t(`wish.example.${chip}`));
  const write = (words: string) => { setNotSaved(false); setTyped(cut(words, WISH_MAX)); };

  async function keep() {
    if (busy.current || empty) return;
    busy.current = true; savedHere.current = true; setNotSaved(false);
    const ok = await wishBook.keepWish(text);
    busy.current = false;
    if (!ok) { setNotSaved(true); return; }
    if (step === 'hope') { setStep('now'); setTyped(null); setTyping(false); }
    else if (mode === 'edit') leave();
    else router.replace('/pages');
  }

  const footer = <View>
    <PillButton disabled={empty} onPress={() => void keep()}>{t(step === 'hope' ? 'wish.hope.keep' : 'wish.now.keep')}</PillButton>
    {mode === 'first' || (mode === 'add' && step === 'now')
      ? <TextLink onPress={() => router.replace('/today')} style={{ alignSelf: 'center' }}>{t('wish.notNow')}</TextLink> : null}
  </View>;
  const box = (label: string) => <WritingBox height={96} accessibilityLabel={label} maxLength={WISH_MAX} value={text}
    onChangeText={write} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} />;
  const starterLink = (key: Parameters<typeof starter>[0]) => <Card key={key} label={starter(key)} onPress={() => write(withStarter(text, starter(key), starters))}
    style={{ width: wide ? '48%' : '100%', flexGrow: 1, minHeight: 44, paddingVertical: 10, justifyContent: 'center' }}>
    <Body muted={false} size={15}>{starter(key)}</Body>
  </Card>;

  return <AboveKeyboard>
    <Screen key={step} footer={footer}>
      {step === 'hope' ? <>
        {mode === 'add' ? <BackLink onPress={leave}>{t('common.back')}</BackLink> : null}
        <Title>{t('wish.hope.title')}</Title>
        {box(t('wish.hope.title'))}
        <Body size={14}>{t(mayWriteOwnNight(settings) ? 'wish.hope.note' : 'wish.hope.noteOnly')}</Body>
        <Grid role="radiogroup" label={t('wish.hope.title')}>
          {chips.map(chip => <Card key={chip} role="radio" selected={text === t(`wish.example.${chip}`)} label={t(`wish.chip.${chip}`)}
            // An example fills an empty box or takes another example's place; it never takes her own words.
            onPress={() => { if (!text.trim() || examples.includes(text)) write(t(`wish.example.${chip}`)); }}
            style={{ width: wide ? '31%' : '47%', flexGrow: 1, minHeight: 44, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' }}>
            <Body muted={false} size={15}>{t(`wish.chip.${chip}`)}</Body>
          </Card>)}
        </Grid>
        <Body size={14}>{t('wish.practice')}</Body>
      </> : <>
        {mode === 'edit' ? <BackLink onPress={leave}>{t('common.back')}</BackLink> : null}
        <Title>{t('wish.now.title')}</Title>
        {mode !== 'edit' && book.wish ? <HerLine text={book.wish.text} typing={typing} /> : null}
        {box(t('wish.now.title'))}
        <Grid>{(['have', 'am', 'love', 'thanks'] as const).map(starterLink)}</Grid>
        {truer ? <Grid>{(['learning', 'allowed', 'ready'] as const).map(starterLink)}</Grid>
          : <TextLink onPress={() => setTruer(true)}>{`${t('wish.now.truer')}  ›`}</TextLink>}
      </>}
      {notSaved ? <Alert>{t('wish.notSaved')}</Alert> : null}
      <NeedPerson />
    </Screen>
  </AboveKeyboard>;
}
