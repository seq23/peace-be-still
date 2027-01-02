import { Redirect, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import { Text, TextInput } from '../../src/ui/Text';
import type { PurchasesPackage } from 'react-native-purchases';
import { reviewOpen, type ReviewResult } from '../../src/chat/api';
import { PAID_CHAT_MESSAGES } from '../../src/gates';
import { aiOpen, onboarded, rulesAge, startRoute } from '../../src/model';
import { usePurchases } from '../../src/purchases/provider';
import { plansFrom, type Plan } from '../../src/purchases/revenuecat';
import { yearlySaving } from '../../src/purchases/saving';
import { APPLE_SUBSCRIPTIONS, PLAY_SUBSCRIPTIONS } from '../../src/purchases/subscriptions';
import type { Key } from '../../src/i18n';
import { siteLinks } from '../../src/links';
import { useSettings, useT } from '../../src/settings';
import { fonts } from '../../src/theme/tokens';
import { Body, Card, NAME_SCALE, PillButton, Screen, TextLink, Title, styles, usePalette } from '../../src/ui';
import { showsOwnNight, showsStory } from '../../src/ownNight/Entry';
import { showsOwnVoice } from '../../src/ownVoice/gate';
import { madeForYou } from '../../src/madeForYou/switch';
import { boardOffered } from '../../src/board/open';
import { boardCanRun } from '../../src/board/phone';

const planOrder = ['yearly', 'monthly'] as const;
const planCopy = {
  yearly: { name: 'paid.plan.yearly', period: 'paid.period.yearly', join: 'paid.join.yearly' },
  monthly: { name: 'paid.plan.monthly', period: 'paid.period.monthly', join: 'paid.join.monthly' },
} as const;
// The store's own words and its subscription page: Apple on iPhone, Google Play on Android (the web preview reads as iPhone).
const appleCopy = {
  renew: { yearly: 'paid.renew.yearly', monthly: 'paid.renew.monthly' }, charge: 'paid.apple', loading: 'paid.loading',
  unavailable: 'paid.unavailable', buying: 'paid.buying', restoring: 'paid.restoring', pending: 'paid.pending',
  nothingToRestore: 'paid.nothingToRestore', subscriptions: APPLE_SUBSCRIPTIONS,
} as const;
const playCopy = {
  renew: { yearly: 'paid.play.renew.yearly', monthly: 'paid.play.renew.monthly' }, charge: 'paid.play.charge', loading: 'paid.play.loading',
  unavailable: 'paid.play.unavailable', buying: 'paid.play.buying', restoring: 'paid.play.restoring', pending: 'paid.play.pending',
  nothingToRestore: 'paid.play.nothingToRestore',
  subscriptions: PLAY_SUBSCRIPTIONS,
} as const;
type Shop = typeof appleCopy | typeof playCopy;
const statusCopy = {
  idle: () => null,
  pending: (shop: Shop) => shop.pending,
  buying: (shop: Shop) => shop.buying,
  restoring: (shop: Shop) => shop.restoring,
  failed: () => 'paid.failed' as const,
  unconfirmed: () => 'paid.unconfirmed' as const,
  nothingToRestore: (shop: Shop) => shop.nothingToRestore,
  restoreFailed: () => 'paid.restoreFailed' as const,
} satisfies Record<string, (shop: Shop) => Key | null>;
// Each line is a built feature (ship-ready app-review.md check 13). Stories and reading plans live behind
// the God's Word door only, so the Mindset door is never sold them.
const benefits = {
  faith: ['paid.chat', 'paid.nights', 'paid.stories', 'paid.topics'],
  mindset: ['paid.chat', 'paid.nights', 'paid.topics'],
} as const;

export default function PaidScreen() {
  const { settings } = useSettings();
  const t = useT('journey');
  const c = usePalette();
  const router = useRouter();
  const { store, preview, paid, status, buy, restore, redeem } = usePurchases();
  const [plans, setPlans] = useState<{
    live: ReturnType<typeof plansFrom<PurchasesPackage>>;
    preview: ReturnType<typeof plansFrom>;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [requested, requestPlans] = useState(0);
  const [selected, select] = useState<Plan>('yearly');
  const [linkFailed, setLinkFailed] = useState(false);
  // The preview's join opens nothing and grants nothing, so a tap says so (never a button that does nothing).
  const [previewTapped, setPreviewTapped] = useState(false);

  useEffect(() => {
    if (paid) return;
    const offering = preview
      ? preview.getOfferings().then(value => ({ live: null, preview: plansFrom(value) }))
      : store?.getOfferings().then(value => ({ live: plansFrom(value), preview: null }));
    if (!offering) return;
    let live = true;
    setLoading(true);
    setPlans(null);
    void offering.then(
      value => { if (live) setPlans(value); },
      () => { if (live) setPlans(null); },
    ).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [store, preview, requested, paid]);

  if (!onboarded(settings)) return <Redirect href={startRoute(settings)} />;
  if (rulesAge(settings) === 'child') return <Redirect href="/settings" />;

  const busy = status === 'buying' || status === 'restoring';
  // A teen's words are never training data on any route (see chat/contract disclosureWords).
  const teen = rulesAge(settings) === 'teen';
  // A parent turned the AI off (Teens and parents): nothing on this screen offers chat or Made for you.
  const ai = aiOpen(settings);
  const offers = plans?.preview ?? plans?.live;
  const pkg = plans?.live?.[selected];
  const values = { price: offers?.[selected].product.priceString ?? '' };
  const open = (url: string) => {
    setLinkFailed(false);
    void Linking.openURL(url).catch(() => setLinkFailed(true));
  };
  const links = siteLinks(t.locale);
  const shop = Platform.OS === 'android' ? playCopy : appleCopy;
  const message = status === 'pending' && teen ? 'paid.askToBuy' : statusCopy[status](shop);

  return (
    <Screen>
      <TextLink onPress={() => router.canGoBack() ? router.back() : router.replace('/settings')}>{t('paid.close')}</TextLink>
      <View style={{ gap: 6 }}>
        {/* At the largest iOS text the words under it pass the usual title cap, so this one may grow as far as the names do. */}
        <Title maxScale={NAME_SCALE}>{t('paid.title')}</Title>
        <Body size={15}>{t('paid.intro')}</Body>
      </View>
      <View style={{ gap: 8 }}>
        {ai && <>
          {/* Her ruling 24 Nov 2026: "Unlimited" is the headline, like the competitors; the private limit is the small
              print right under it (smaller, muted, from PAID_CHAT_MESSAGES), then the training promise. */}
          <Body size={16} muted={false}>{t(settings.door === 'mindset' ? 'paid.chatHeadlineMindset' : 'paid.chatHeadline')}</Body>
          <Body size={13}>{t(teen ? 'paid.fairUseTeen' : 'paid.fairUse', { count: PAID_CHAT_MESSAGES })}</Body>
          {/* A teen's line. An adult's training words are the fair-use sentence above (main, 24 Dec 2026: the second
              line repeated it). It says "not used to train AI", not "not kept": Google's Gemini API Additional Terms
              (effective 23 Mar 2026, aistudio.google.com/docs/terms, read 21 Nov 2026) say that for Paid Services
              "Google logs prompts and responses for a limited period of time" for abuse monitoring, and "doesn't use
              your prompts ... or responses to improve our products". Gemini is the paid backup and the crisis model. */}
          {teen && <Body size={14} muted={false}>{t('paid.noTrainingTeen')}</Body>}
        </>}
        {/* "Private" is the chat's promise, not Made for you's: its notes go to free models first (her ruling 21 Nov
            2026), said in small print directly under the bullet it explains. */}
        {/* Chat memory is for ages 18 and over: only an adult is told the chat remembers. */}
        {benefits[settings.door === 'mindset' ? 'mindset' : 'faith'].filter(key => key !== 'paid.chat' || (ai && rulesAge(settings) === 'adult')).map(key => (
          <View key={key}>
            <Body size={15} muted={false}>{t(key === 'paid.nights' && madeForYou.offered && ai ? 'paid.nightsMadeForYou' : key)}</Body>
            {key === 'paid.nights' && madeForYou.offered && ai && <Body size={13}>{t(teen ? 'paid.madeForYouNoteTeen' : 'paid.madeForYouNote')}</Body>}
          </View>
        ))}
        {/* Write your own night: Mindset door, 18 and over, on a binary that has it (a teen is never sold what a teen never gets). */}
        {showsOwnNight(settings) && <Body size={15} muted={false}>{t('paid.ownNight')}</Body>}
        {showsStory(settings) && <Body size={15} muted={false}>{t('paid.ownNightStory')}</Body>}
        {showsOwnVoice({ age: rulesAge(settings) }) && <Body size={15} muted={false}>{t('ownVoice.plan')}</Body>}
        {settings.door === 'mindset' && boardOffered(settings, boardCanRun()) && <Body size={15} muted={false}>{t('paid.board')}</Body>}
      </View>
      {paid ? <Body muted={false}>{t('paid.active')}</Body> : null}
      {!paid && offers ? (
        <View role="radiogroup" style={{ flexDirection: 'column', gap: 10 }}>
          {planOrder.map(plan => {
            const product = offers[plan].product;
            const name = t(planCopy[plan].name);
            const period = t(planCopy[plan].period);
            const equivalent = plan === 'yearly' && product.pricePerMonthString
              ? t('paid.equivalent', { price: product.pricePerMonthString })
              : null;
            const percent = plan === 'yearly' ? yearlySaving(product.price, offers.monthly.product.price) : null;
            const saving = percent === null ? null : t('paid.save', { percent });
            return (
              <Card key={plan} role="radio" selected={plan === selected} onPress={() => select(plan)}
                label={`${name}, ${product.priceString} ${period}${equivalent ? `, ${equivalent}` : ''}${saving ? `, ${saving}` : ''}`}
                style={styles.row}>
                <Text aria-hidden maxFontSizeMultiplier={NAME_SCALE} style={{ color: plan === selected ? c.accent : c.muted }}>{plan === selected ? '●' : '○'}</Text>
                <View style={styles.grow}>
                  <Body capped size={15} muted={false}>{name}</Body>
                  <Body capped size={14}>
                    <Text maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: fonts.mono, fontSize: 17, color: c.ink }}>{product.priceString}</Text>
                    {` ${period}${equivalent ? `, ${equivalent}` : ''}`}
                  </Body>
                  {/* Smaller than the billed price above it (App Review 3.1.2: the billed amount is the largest). */}
                  {saving ? <Text testID="yearly-saving" maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: fonts.strong, fontSize: 15, lineHeight: 20, color: c.accent }}>{saving}</Text> : null}
                </View>
              </Card>
            );
          })}
        </View>
      ) : null}
      {store && pkg && !paid && !busy && status !== 'pending' ? (
        <PillButton onPress={() => { void buy(pkg); }}>{t(planCopy[selected].join, values)}</PillButton>
      ) : null}
      {preview && offers ? (
        <PillButton onPress={() => setPreviewTapped(true)}>{t('paid.previewJoin', { action: t(planCopy[selected].join, values) })}</PillButton>
      ) : null}
      {preview && offers && previewTapped ? (
        <Body size={13} style={{ textAlign: 'center' }}>{t('paid.previewJoinNote')}</Body>
      ) : null}
      {offers && !paid ? (
        // The store's renewal terms stay right under the button (App Review 3.1.2) but read as fine print, not a headline.
        <Body size={12} style={{ textAlign: 'center' }}>{t(shop.renew[selected], values)}</Body>
      ) : null}
      {!paid && loading ? <ActivityIndicator accessibilityLabel={t(shop.loading)} color={c.accent} /> : null}
      {!paid && !offers && !loading ? (
        <View>
          <Body size={14}>{t(shop.unavailable)}</Body>
          {store ? <TextLink onPress={() => requestPlans(n => n + 1)}>{t('paid.retry')}</TextLink> : null}
        </View>
      ) : null}
      {message ? (
        <View accessibilityRole={busy ? 'progressbar' : 'alert'} accessibilityLiveRegion="polite">
          <Body muted={false} size={14}>{t(message)}</Body>
        </View>
      ) : null}
      <Card style={{ gap: 3 }}>
        <TextLink onPress={() => open(shop.subscriptions)}>{t('paid.cancel')}</TextLink>
        <Body size={14} muted={false}>{t('paid.keepFree')}</Body>
        <Body size={14} muted={false}>{t('paid.keepPrice')}</Body>
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20 }}>
        <TextLink disabled={!store || busy} onPress={() => { void restore(); }}>{t('paid.restore')}</TextLink>
        <TextLink onPress={() => open(links.terms)}>{t('paid.terms')}</TextLink>
        <TextLink onPress={() => open(links.privacy)}>{t('paid.privacy')}</TextLink>
      </View>
      {linkFailed ? <Body size={14}>{t('paid.linkFailed')}</Body> : null}
      {/* Google Play's reviewer only: App Review buys in the sandbox, and Apple forbids an own unlock (3.1.1). */}
      {Platform.OS === 'android' && store && !paid ? <ReviewCode redeem={redeem} /> : null}
      <Body size={12}>{t(shop.charge)}</Body>
    </Screen>
  );
}

/** Google Play's reviewer only (Android): while the server says a review window is open (GET /api/review answers 200), one
 *  collapsed "Have a review code?" link under the plans; outside a window, nothing. The code goes to the server and RevenueCat
 *  grants the plan (worker/src/review.ts); this screen never unlocks anything itself. */
function ReviewCode({ redeem }: { redeem: (code: string) => Promise<ReviewResult> }) {
  const t = useT('journey');
  const c = usePalette();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReviewResult | null>(null);
  useEffect(() => {
    let live = true;
    void reviewOpen().then(value => { if (live) setOpen(value); });
    return () => { live = false; };
  }, []);
  if (!open) return null;
  if (!shown) return <TextLink onPress={() => setShown(true)}>{t('review.link')}</TextLink>;
  const send = async () => {
    if (busy || !/^\d{10}$/.test(code)) return;
    setBusy(true);
    setResult(null);
    const answer = await redeem(code);
    setBusy(false);
    if (answer !== 'granted') setResult(answer);
  };
  const problem = result === 'wrong' ? 'review.wrong' : result === 'usedUp' ? 'review.usedUp' : result === 'slow' ? 'review.slow' : result === 'failed' ? 'review.failed' : null;
  return (
    <Card style={{ gap: 8 }}>
      <Body size={15} muted={false}>{t('review.title')}</Body>
      <Body size={14}>{t('review.intro')}</Body>
      <TextInput accessibilityLabel={t('review.title')} keyboardType="number-pad" inputMode="numeric" maxLength={10} value={code}
        onChangeText={value => setCode(value.replace(/\D/g, ''))} onSubmitEditing={() => { void send(); }}
        style={{ fontFamily: fonts.mono, fontSize: 17, color: c.ink, backgroundColor: c.card, borderColor: problem ? c.wine : c.line, borderWidth: 1, borderRadius: 14, padding: 12, outlineColor: c.accent }} />
      <TextLink disabled={busy || code.length !== 10} onPress={() => { void send(); }}>{t('review.use')}</TextLink>
      {problem ? <Text accessibilityRole="alert" style={{ fontFamily: fonts.body, fontSize: 14, color: c.wine }}>{t(problem)}</Text> : null}
    </Card>
  );
}
