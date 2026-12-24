// The paid lane's one call to action (her asks 29 Nov 2026: "A paid plan is not a good CTA and it needs to have a diff
// visual weight a as a button!!!!" and "u should also try to upsell people on the home screen too!!! for those who are
// not paying", "and today screen!"). The design's one still-water pill, verb first, with the store's own prices under
// it; never a trial, a week or a countdown (brain Do-not). Settings shows the button; Today and the empty chat show a
// calm card that can be put away for two weeks. Nobody under 18 is offered anything; someone paid sees their plan.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { offersPlans } from '../gates';
import type { Key } from '../i18n';
import { showsOwnNight } from '../ownNight/Entry';
import { useSettings, useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, Card, Label, LinkRow, NAME_SCALE, PillButton, TextLink, usePalette } from '../ui';
import { usePlanPrices } from './prices';
import { usePurchases } from './provider';
import { APPLE_SUBSCRIPTIONS, PLAY_SUBSCRIPTIONS } from './subscriptions';

export const OFFER_HIDDEN_KEY = 'pbs-paid-offer-hidden-until';
export const OFFER_HIDE_DAYS = 14;

type Who = { age: string | null; door: string | null; language?: string };

/** The button's words: what paid adds on her door, verb first. Only an adult is ever offered it (gates offersPlans). */
export function offerAction(settings: Who): Key {
  return settings.door === 'mindset' ? 'paid.offer.cta.mindset' : 'paid.offer.cta.faith';
}

/** The card's words: a headline and the paid things that matter on her door (each one built: app-review check 13). */
function offerWords(settings: Who): { head: Key; body: Key } {
  if (settings.door !== 'mindset') return { head: 'paid.offer.head.faith', body: 'paid.offer.body.faith' };
  return { head: 'paid.offer.head.mindset', body: showsOwnNight(settings) ? 'paid.offer.body.mindsetOwnNight' : 'paid.offer.body.mindset' };
}

function PriceLine({ t }: { t: ReturnType<typeof useT> }) {
  const c = usePalette();
  const prices = usePlanPrices();
  if (!prices) return null;
  const line = { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, textAlign: 'center', color: c.muted } as const;
  return <View style={{ gap: 2 }}>
    <Text testID="offer-price" maxFontSizeMultiplier={NAME_SCALE} style={line}>{t('paid.offer.price', prices)}</Text>
    <Text maxFontSizeMultiplier={NAME_SCALE} style={line}>{t('paid.keepFree')}</Text>
  </View>;
}

/** Settings: the one button for an adult on the free lane; "Your plan" for someone paid; for a teen on the free lane
 * only restore and cancel, with no price, so a plan already bought can always be managed. Settings is app-level, so it
 * speaks the app language (like the rest of Settings), even inside Mi Refugio. */
export function PaidButton() {
  const { settings } = useSettings();
  const { paid } = usePurchases();
  const t = useT();
  const router = useRouter();
  if (settings.age === 'child') return null;
  if (paid) return <LinkRow label={t('paid.yours')} value={t('paid.yours.value')} onPress={() => router.push('/paid')} />;
  if (!offersPlans(settings.age)) return <ManageOrRestore />;
  return <View testID="paid-button" style={{ gap: 8, marginVertical: 4 }}>
    <PillButton onPress={() => router.push('/paid')}>{t(offerAction(settings))}</PillButton>
    <PriceLine t={t} />
  </View>;
}

/** A teen with no active plan on this phone: restore one, or open the store's own page to cancel one. */
function ManageOrRestore() {
  const { restore, status, store } = usePurchases();
  const t = useT();
  const [linkFailed, setLinkFailed] = useState(false);
  const android = Platform.OS === 'android';
  const message: Key | null = status === 'restoring' ? (android ? 'paid.play.restoring' : 'paid.restoring')
    : status === 'nothingToRestore' ? (android ? 'paid.play.nothingToRestore' : 'paid.nothingToRestore')
    : status === 'restoreFailed' ? 'paid.restoreFailed' : null;
  return <View testID="plan-manage" style={{ gap: 2, marginVertical: 4 }}>
    <TextLink disabled={!store || status === 'restoring'} onPress={() => { void restore(); }}>{t('paid.restore')}</TextLink>
    <TextLink onPress={() => {
      setLinkFailed(false);
      void Linking.openURL(android ? PLAY_SUBSCRIPTIONS : APPLE_SUBSCRIPTIONS).catch(() => setLinkFailed(true));
    }}>{t('paid.cancel')}</TextLink>
    {message && <Body size={14}>{t(message)}</Body>}
    {linkFailed && <Body size={14}>{t('paid.linkFailed')}</Body>}
  </View>;
}

/** Today and the empty chat: one calm card for an adult on the free lane, once the store has said she is not paid. */
export function PaidCard() {
  const { settings } = useSettings();
  const { paid, known } = usePurchases();
  const t = useT('journey');
  const c = usePalette();
  const router = useRouter();
  const [hiddenUntil, setHiddenUntil] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(OFFER_HIDDEN_KEY).then(v => { if (live) setHiddenUntil(Number(v) || 0); }, () => { if (live) setHiddenUntil(0); });
    return () => { live = false; };
  }, []);
  if (!offersPlans(settings.age) || paid || !known || hiddenUntil === null || Date.now() < hiddenUntil) return null;
  const words = offerWords(settings);
  const notNow = () => {
    const until = Date.now() + OFFER_HIDE_DAYS * 86_400_000;
    setHiddenUntil(until);
    void AsyncStorage.setItem(OFFER_HIDDEN_KEY, String(until)).catch(() => undefined);
  };
  return <Card>
    <View testID="paid-card" style={{ gap: 8 }}>
      <Label>{t('paid.offer.label')}</Label>
      <Text maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 26, color: c.ink }}>{t(words.head)}</Text>
      <Body capped>{t(words.body)}</Body>
      <PillButton onPress={() => router.push('/paid')}>{t(offerAction(settings))}</PillButton>
      <PriceLine t={t} />
      <TextLink onPress={notNow} style={{ alignSelf: 'center' }}>{t('paid.offer.notNow')}</TextLink>
    </View>
  </Card>;
}
