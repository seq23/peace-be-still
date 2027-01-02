// What a person sees of the store's age range: the card before the first question on Chat, the notice when the
// answer changes the rules, Google's "confirm your age" card, and the links for a wrong birthday and a paid plan.
// The card, the notices and Google's card each carry the crisis line.
import React, { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { HelpLine, phoneRegion } from '../chat/HelpLine';
import { rulesAge, type Settings } from '../model';
import { APPLE_SUBSCRIPTIONS, PLAY_SUBSCRIPTIONS } from '../purchases/subscriptions';
import { useSettings, useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, PillButton, Screen, TextLink, Title, usePalette } from '../ui';
import { HomeLink } from '../ui/home';
import { Text } from '../ui/Text';
import { ANSWER_WAIT_MS, askStore, cardDue, mayAsk, quietCheckDue, storeName, withStoreAnswer } from './storeAge';

type T = ReturnType<typeof useT>;

/** The store on this phone, by name, for the words and links below. */
const named = () => storeName() ?? (Platform.OS === 'ios' ? 'Apple' : 'Google');
const FIX_BIRTHDAY = { Apple: 'https://support.apple.com/122770', Google: 'https://myaccount.google.com/birthday' };
const REFUND = { Apple: 'https://reportaproblem.apple.com', Google: 'https://support.google.com/googleplay/answer/2479637' };
const PLAY_STORE = 'https://play.google.com/store';

/** Ask the store after her tap. The screen waits at most ANSWER_WAIT_MS; an answer that comes later still applies. */
export function useStoreAsk() {
  const { update } = useSettings();
  const [waiting, setWaiting] = useState(false);
  function ask(then?: () => void) {
    setWaiting(true);
    let open = true;
    const done = () => { if (!open) return; open = false; setWaiting(false); then?.(); };
    // No answer yet counts as unknown: carry on, and try again another day.
    const timer = setTimeout(() => { update(now => withStoreAnswer(now, 'unknown')); done(); }, ANSWER_WAIT_MS);
    void askStore(true).then(answer => {
      clearTimeout(timer);
      update(now => withStoreAnswer(now, answer));
      done();
    });
  }
  return { waiting, ask };
}

/** What Chat shows before itself: 'checking' (whether this phone is one to ask), 'card', or nothing. */
export function useStoreCard() {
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

/** A wrong birthday, a paid plan, and asking again. Under the notice on Chat and on Teens and parents. */
export function StoreHelp({ t }: { t: T }) {
  const { waiting, ask } = useStoreAsk();
  const link = useLink();
  const store = named();
  return (
    <View style={{ gap: 10 }}>
      <TextLink onPress={() => link.open(FIX_BIRTHDAY[store])}>{t('store.fix', { store })}</TextLink>
      {waiting ? <Body size={14}>{t('age.checking')}</Body> : <TextLink onPress={() => ask()}>{t('store.again')}</TextLink>}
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
          <StoreHelp t={t} />
        </>
      )}
      <Help t={t} />
    </Screen>
  );
}

/** On Teens and parents, while the store's answer is holding the rules down. */
export function StoreShows({ t }: { t: T }) {
  const { settings } = useSettings();
  if (!settings.storeAge || rulesAge(settings) === null) return null;
  return (
    <View style={{ gap: 10 }} testID="store-shows">
      <Body muted={false}>{t(`store.shows.${settings.storeAge}`, { store: named() })}</Body>
      <StoreHelp t={t} />
    </View>
  );
}
