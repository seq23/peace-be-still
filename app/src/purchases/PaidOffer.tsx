// The paid lane's one call to action (her asks 29 Nov 2026: "A paid plan is not a good CTA and it needs to have a diff
// visual weight a as a button!!!!" and "u should also try to upsell people on the home screen too!!! for those who are
// not paying", "and today screen!"). The design's one still-water pill, verb first, with the store's own prices under
// it; never a trial, a week or a countdown (brain Do-not). Settings shows the button; Today and the empty chat show a
// calm card that can be put away for two weeks. Nobody under 13 is offered anything; someone paid sees their plan.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../ui/Text';
import { offersPlans, PAID_CHAT_MESSAGES } from '../gates';
import type { Key } from '../i18n';
import { madeForYou } from '../madeForYou/switch';
import { rulesAge } from '../model';
import { showsOwnNight } from '../ownNight/Entry';
import { useSettings, useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, Card, Label, LinkRow, NAME_SCALE, PillButton, TextLink, usePalette } from '../ui';
import { usePlanPrices } from './prices';
import { usePurchases } from './provider';

export const OFFER_HIDDEN_KEY = 'pbs-paid-offer-hidden-until';
export const OFFER_HIDE_DAYS = 14;

type Who = { age: string | null; door: string | null; language?: string; saidTeen?: boolean; saidChild?: boolean; parentAge?: 'teen' | 'child'; storeAge?: 'teen' | 'child'; aiOff?: boolean };

/** The button's words: what paid adds on her door, verb first. Who is offered it: gates offersPlans. */
export function offerAction(settings: Who): Key {
  return settings.door === 'mindset' ? 'paid.offer.cta.mindset' : 'paid.offer.cta.faith';
}

/** The card's words: a headline and the paid things that matter on her door (each one built: app-review check 13). */
function offerWords(settings: Who): { head: Key; body: Key } {
  const on = madeForYou.offered;
  // Chat memory is for ages 18 and over: anyone else is offered the same plan without the memory words.
  if (settings.door !== 'mindset') return { head: 'paid.offer.head.faith', body: rulesAge(settings) === 'adult'
    ? (on ? 'paid.offer.body.faithMadeForYou' : 'paid.offer.body.faith')
    : (on ? 'paid.offer.body.faithMadeForYouTeen' : 'paid.offer.body.faithTeen') };
  return { head: 'paid.offer.head.mindset', body: showsOwnNight(settings)
    ? (on ? 'paid.offer.body.mindsetOwnNightMadeForYou' : 'paid.offer.body.mindsetOwnNight')
    : (on ? 'paid.offer.body.mindsetMadeForYou' : 'paid.offer.body.mindset') };
}

/** Her ruling 24 Dec 2026: the word "Unlimited" never shows without this whole line beside it. One text key per
 * reader (a teen's words are never training data on any route), so it changes in one place. */
export function UnlimitedNote({ age, t }: { age: string | null; t: ReturnType<typeof useT> }) {
  const c = usePalette();
  return <Text testID="unlimited-note" maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 18, textAlign: 'center', color: c.muted }}>
    {t(age === 'teen' ? 'paid.fairUseTeen' : 'paid.fairUse', { count: PAID_CHAT_MESSAGES })}
  </Text>;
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

/** Settings: the one button for anyone 13 and over on the free lane; "Your plan" for someone paid. Neither the
 * button nor the card below sells chat while the AI is switched off (Teens and parents). Settings is
 * app-level, so it speaks the app language (like the rest of Settings), even inside Mi Refugio. */
export function PaidButton() {
  const { settings } = useSettings();
  const { paid } = usePurchases();
  const t = useT();
  const router = useRouter();
  if (rulesAge(settings) === 'child') return null;
  if (paid) return <LinkRow label={t('paid.yours')} value={t('paid.yours.value')} onPress={() => router.push('/paid')} />;
  if (settings.aiOff) return null;
  return <View testID="paid-button" style={{ gap: 8, marginVertical: 4 }}>
    <PillButton onPress={() => router.push('/paid')}>{t(offerAction(settings))}</PillButton>
    <UnlimitedNote age={rulesAge(settings)} t={t} />
    <PriceLine t={t} />
  </View>;
}

/** Today and the empty chat: one calm card for anyone 13 and over on the free lane, once the store has said she is not paid. */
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
  if (settings.aiOff || !offersPlans(rulesAge(settings)) || paid || !known || hiddenUntil === null || Date.now() < hiddenUntil) return null;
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
      <UnlimitedNote age={rulesAge(settings)} t={t} />
      <PriceLine t={t} />
      <TextLink onPress={notNow} style={{ alignSelf: 'center' }}>{t('paid.offer.notNow')}</TextLink>
    </View>
  </Card>;
}
