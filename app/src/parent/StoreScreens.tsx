// What a person sees of the store's age range: the card before the first question on Chat, the notice when the
// answer changes the rules, Google's "confirm your age" card, and the links for a wrong birthday and a paid plan.
// The card, the notices and Google's card each carry the crisis line.
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { HelpLine, phoneRegion } from '../chat/HelpLine';
import { rulesAge, type Settings } from '../model';
import { APPLE_SUBSCRIPTIONS, PLAY_SUBSCRIPTIONS } from '../purchases/subscriptions';
import { useSettings, useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, PillButton, Screen, TextLink, Title, usePalette } from '../ui';
import { HomeLink } from '../ui/home';
import { Text } from '../ui/Text';
import { ANSWER_WAIT_MS, SHEET_WAIT_MS, askStore, cardDue, mayAsk, quietCheckDue, storeName, withStoreAnswer, type StoreAnswer } from './storeAge';

type T = ReturnType<typeof useT>;

/** The store on this phone, by name, for the words and links below. */
const named = () => storeName() ?? (Platform.OS === 'ios' ? 'Apple' : 'Google');
// Apple's "Update the birthday associated with an Apple Account" and Google's own birthday page.
const FIX_BIRTHDAY = { Apple: 'https://support.apple.com/102473', Google: 'https://myaccount.google.com/birthday' };
const REFUND = { Apple: 'https://reportaproblem.apple.com', Google: 'https://support.google.com/googleplay/answer/2479637' };
const PLAY_STORE = 'https://play.google.com/store';

/** Ask the store after her tap. The screen waits while she reads the store's sheet; an answer that comes after
 *  SHEET_WAIT_MS still applies. */
export function useStoreAsk() {
  const { update } = useSettings();
  const [waiting, setWaiting] = useState(false);
  function ask(then?: (answer: StoreAnswer) => void) {
    setWaiting(true);
    let open = true;
    const done = (answer: StoreAnswer) => { if (!open) return; open = false; setWaiting(false); then?.(answer); };
    // No answer yet counts as unknown: carry on, and try again another day.
    const timer = setTimeout(() => { update(now => withStoreAnswer(now, 'unknown')); done('unknown'); }, SHEET_WAIT_MS);
    void askStore(true).then(answer => {
      clearTimeout(timer);
      update(now => withStoreAnswer(now, answer));
      done(answer);
    });
  }
  return { waiting, ask };
}

/** "Check again" always ends in something on screen. Null where the words above have changed by themselves. */
function useCheckAgain() {
  const { settings } = useSettings();
  const { waiting, ask } = useStoreAsk();
  const [checked, setChecked] = useState<'same' | 'adult' | 'verify' | null>(null);
  function again() {
    const before = settings.storeAge;
    setChecked(null);
    ask(answer => setChecked(
      answer === 'verify' ? 'verify'
        : answer === 'adult' && before ? 'adult'
          : (answer === 'teen' || answer === 'child') && answer !== before ? null
            : 'same'));
  }
  return { waiting, checked, again };
}

/** What Chat shows before itself: 'checking' (whether this phone is one to ask), 'card', or nothing. */
export function useStoreCard(held: { current: boolean }) {
  const { settings, update } = useSettings();
  const [gate, setGate] = useState<'checking' | 'card' | 'open'>(() => (cardDue(settings) && storeName() ? 'checking' : 'open'));
  useEffect(() => {
    if (gate !== 'checking') return;
    let live = true;
    const show = (yes: boolean) => { if (live) { live = false; setGate(yes ? 'card' : 'open'); } };
    const timer = setTimeout(() => show(false), ANSWER_WAIT_MS);
    void mayAsk().then(show);
    return () => { live = false; clearTimeout(timer); };
  }, [gate]);
  // Chat stays open behind the other tabs, so each visit looks again: a first ask that failed is tried the next day.
  // Never over a conversation or words in the box: then the card waits for an empty chat.
  const [visits, setVisits] = useState(0);
  useFocusEffect(useCallback(() => { setVisits(n => n + 1); }, []));
  useEffect(() => {
    if (!visits || gate !== 'open' || !cardDue(settings) || !storeName()) return;
    let live = true;
    void mayAsk().then(yes => { if (live && yes && !held.current) setGate('card'); });
    return () => { live = false; };
    // Only a visit looks again, never a change made on this screen.
  }, [visits]);
  // Google's later checks show nothing on screen.
  const quiet = gate === 'open' && quietCheckDue(settings) && !!storeName();
  useEffect(() => {
    if (quiet) void mayAsk().then(async yes => { if (yes) { const answer = await askStore(false); update(now => withStoreAnswer(now, answer)); } });
  }, [quiet, update]);
  return { gate, open: () => setGate('open') };
}

function useLink() {
  const [failed, setFailed] = useState(false);
  const open = (url: string) => { setFailed(false); void Promise.resolve(Linking.openURL(url)).catch(() => setFailed(true)); };
  return { failed, open };
}

function Help({ t }: { t: T }) {
  const c = usePalette();
  return <HelpLine testID="store-help" region={phoneRegion()} t={t} style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: c.ink }} link={c.accent} />;
}

function Failed({ t, failed }: { t: T; failed: boolean }) {
  return failed ? <Body size={14}><Text accessibilityRole="alert">{t('paid.linkFailed')}</Text></Body> : null;
}

/** What "Check again" came back with. */
function Checked({ t, checked }: { t: T; checked: ReturnType<typeof useCheckAgain>['checked'] }) {
  if (!checked) return null;
  const store = named();
  return (
    <View style={{ gap: 6 }} testID="store-checked">
      <Body muted={false}><Text accessibilityRole="alert">{t(checked === 'adult' ? 'store.checked.adult' : checked === 'verify' ? 'store.verify' : 'store.checked.same', { store })}</Text></Body>
      {checked === 'same' && store === 'Apple' ? <Body size={14}>{t('store.checked.apple')}</Body> : null}
    </View>
  );
}

/** A wrong birthday, a paid plan, and asking again. Under the notice on Chat and on Teens and parents. */
function StoreHelp({ t, check }: { t: T; check: ReturnType<typeof useCheckAgain> }) {
  const link = useLink();
  const store = named();
  return (
    <View style={{ gap: 10 }}>
      <TextLink onPress={() => link.open(FIX_BIRTHDAY[store])}>{t('store.fix', { store })}</TextLink>
      {check.waiting ? <Body size={14}>{t('age.checking')}</Body> : <TextLink onPress={check.again}>{t('store.again')}</TextLink>}
      <Checked t={t} checked={check.checked} />
      <Body size={14}>{t('store.plan', { store })}</Body>
      <TextLink onPress={() => link.open(Platform.OS === 'ios' ? APPLE_SUBSCRIPTIONS : PLAY_SUBSCRIPTIONS)}>{t('parent.manage')}</TextLink>
      <TextLink onPress={() => link.open(REFUND[store])}>{t('store.refund', { store })}</TextLink>
      <Failed t={t} failed={link.failed} />
    </View>
  );
}

/** The card before the first question. Nothing is asked until she taps. */
export function StoreCard({ t, onDone }: { t: T; onDone: () => void }) {
  const { waiting, ask } = useStoreAsk();
  return (
    <Screen edges={['top']}>
      <HomeLink />
      <Title>{t('store.card.title')}</Title>
      <Body>{t('store.card.body')}</Body>
      {waiting ? <Body muted={false}>{t('age.checking')}</Body> : <PillButton onPress={() => ask(onDone)}>{t('store.card.continue')}</PillButton>}
      <Help t={t} />
    </Screen>
  );
}

/** The answer changed the rules, or Google wants her age confirmed first. Gone once she says so. */
export function StoreNotice({ t, notice }: { t: T; notice: NonNullable<Settings['storeNotice']> }) {
  const { update } = useSettings();
  const link = useLink();
  const check = useCheckAgain();
  const close = () => update(now => ({ ...now, storeNotice: undefined }));
  const store = named();
  return (
    <Screen edges={['top']}>
      <HomeLink />
      {notice === 'verify' ? (
        <>
          <Body muted={false}>{t('store.verify')}</Body>
          <PillButton onPress={() => link.open(PLAY_STORE)}>{t('store.verify.open')}</PillButton>
          <TextLink onPress={close}>{t('store.verify.later')}</TextLink>
          <Failed t={t} failed={link.failed} />
        </>
      ) : (
        <>
          <Title>{t(`store.${notice}.title`)}</Title>
          <Body>{t(`store.${notice}.body`, { store })}</Body>
          <PillButton onPress={close}>{t('store.ok')}</PillButton>
          <StoreHelp t={t} check={check} />
        </>
      )}
      <Help t={t} />
    </Screen>
  );
}

/** On Teens and parents, while the store's answer is holding the rules down. */
export function StoreShows({ t }: { t: T }) {
  const { settings } = useSettings();
  const check = useCheckAgain();
  if (rulesAge(settings) === null) return null;
  // The store's rule just lifted: the lines go, and what happened is said in their place.
  if (!settings.storeAge) return <Checked t={t} checked={check.checked} />;
  return (
    <View style={{ gap: 10 }} testID="store-shows">
      <Body muted={false}>{t(`store.shows.${settings.storeAge}`, { store: named() })}</Body>
      <StoreHelp t={t} check={check} />
    </View>
  );
}
