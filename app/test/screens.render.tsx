// The real screens and layouts, rendered (test/support/render-build.mjs supplies host primitives and an
// expo-router recorder). Each test drives a screen the way a person would and checks what is shown, what is
// saved and where the app goes next.
import { machineNow, oneClock } from './support/one-clock'; // first: see the file
import React from 'react';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { gunzipSync } from 'node:zlib';
import { BOOKS, displayRuns, formatReference, parseReference, splitTitle, TRANSLATION_CREDIT, translationFor } from '../src/bible/core';
import { mindsetDeclarations, mindsetTopics, plans } from '../src/screens/daily/content';
import { create as openFont } from 'fontkit';
import { byTopic, dailyDeclaration, declarations, momentLines, pastStories, shelf, storyFor, tellingFor, topics } from '../src/content';
import type { DailyPage } from '../src/screens/daily/Daily';
import { test, beforeEach, afterEach, mock } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, type ReactTestRenderer, type ReactTestInstance } from 'react-test-renderer';
import products from '../src/config/products.json';
import { fonts } from '../src/theme/tokens';
import { createDownloads } from '../src/player/downloads';
import { trackTitle, type Track } from '../src/player/library';
import { chapterTitles } from '../src/player/books';
import { createPlayer } from '../src/player/player';
import { dayKey, faithContentIssues, RAISE_WAIT_MS, type JourneyId, type Settings } from '../src/model';
import { Text as Drawn } from '../src/ui/Text';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const quiet = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).includes('react-test-renderer is deprecated')) quiet(...args); };
let saved: string | null = null;
let readFails = false;
let chatRecord: string | null = null;
let nightsRecord: string | null = null;
const fakePurchaseCalls: string[] = [];
let listeners = new Set<(info: ReturnType<typeof customerInfo>) => void>();
const customerInfo = (paid: boolean) => ({
  entitlements: { active: paid ? { paid: { isActive: true } } : {} },
});
let storePaid = false;
// Holds the store's first answer back, like RevenueCat on a slow cold start (lane 5N).
let customerInfoWait: Promise<void> | undefined;
let storeUser = '$RCAnonymousID:test';
let purchaseError: string | undefined;
let restorePaid = false;
let restoreWait: Promise<void> | undefined;
let introPrice: object | null = null;
// The store's number for each price; a test takes one away to see the saving line go.
let yearlyPrice: number | undefined = 38.49;
let monthlyPrice: number | undefined = 6.29;
const packageFor = (plan: 'yearly' | 'monthly') => ({
  identifier: plan === 'yearly' ? '$rc_annual' : '$rc_monthly',
  product: {
    // RevenueCat names a Play subscription's base plan `<subscription id>:<base plan id>`.
    identifier: (globalThis as any).__pbsPlatform === 'android' ? `${products.products[plan].id}:${products.products[plan].playBasePlan}` : products.products[plan].id,
    subscriptionPeriod: plan === 'yearly' ? 'P1Y' : 'P1M',
    price: plan === 'yearly' ? yearlyPrice : monthlyPrice,
    priceString: plan === 'yearly' ? '$38.49' : '$6.29',
    pricePerMonthString: plan === 'yearly' ? '$3.21' : null,
    introPrice,
  },
});
(globalThis as any).__pbsPurchases = {
  configure: ({ apiKey }: { apiKey: string }) => assert.equal(apiKey, 'render-test-key'),
  getAppUserID: async () => storeUser,
  logIn: async (id: string) => {
    fakePurchaseCalls.push(id);
    storeUser = id;
    return { customerInfo: customerInfo(storePaid) };
  },
  getOfferings: async () => ({
    current: { identifier: products.offering, availablePackages: [packageFor('monthly'), packageFor('yearly')] },
  }),
  getCustomerInfo: async () => { await customerInfoWait; return customerInfo(storePaid); },
  addCustomerInfoUpdateListener: (fn: (info: ReturnType<typeof customerInfo>) => void) => listeners.add(fn),
  removeCustomerInfoUpdateListener: (fn: (info: ReturnType<typeof customerInfo>) => void) => listeners.delete(fn),
  purchasePackage: async (pkg: ReturnType<typeof packageFor>) => {
    fakePurchaseCalls.push(pkg.product.identifier);
    if (purchaseError) throw { code: purchaseError };
    return { customerInfo: customerInfo(storePaid = true) };
  },
  invalidateCustomerInfoCache: async () => { fakePurchaseCalls.push('invalidate'); },
  restorePurchases: async () => {
    fakePurchaseCalls.push('restore');
    await restoreWait;
    return customerInfo(storePaid = restorePaid);
  },
};
// Made for you: a test may give the install a chat token (no chatRecord written yet).
let sessionToken = false;
const local = new Map<string, string>();
const sessionHistory = { get: (key: string) => local.get(key) };
(globalThis as any).__pbsStorage = {
  getItem: async (key: string) => {
    if (readFails) throw new Error('unavailable');
    if (key === 'peace-be-still-chat-token') return chatRecord ?? (sessionToken ? JSON.stringify({ age: 'adult', token: 'test-install' }) : null);
    if (key === NIGHTS_KEY) return nightsRecord;
    return key === 'peace-be-still-settings' ? saved : local.get(key) ?? null;
  },
  setItem: async (key: string, value: string) => {
    if (key === 'peace-be-still-chat-token') chatRecord = value;
    else if (key === NIGHTS_KEY) nightsRecord = value;
    else if (key === 'peace-be-still-settings') saved = value;
    else local.set(key, value);
  },
  removeItem: async (key: string) => {
    if (key === 'peace-be-still-chat-token') { chatRecord = null; sessionToken = false; }
    else local.delete(key);
  },
};
type Call = [string, unknown?];
let calls: Call[] = [];
let history = false;
(globalThis as any).__pbsRouter = {
  push: (href: unknown) => calls.push(['push', href]),
  replace: (href: unknown) => calls.push(['replace', href]),
  navigate: (href: unknown) => calls.push(['navigate', href]),
  back: () => calls.push(['back']),
  dismissAll: () => calls.push(['dismissAll']),
  dismissTo: (href: unknown) => calls.push(['dismissTo', href]),
  canGoBack: () => history,
  canDismiss: () => history,
};

// Loaded after the globals above exist.
const { PAID_CHAT_MESSAGES } = require('../src/gates') as typeof import('../src/gates');
const { ageSettled } = require('../src/chat/api') as typeof import('../src/chat/api');
const { NowPlaying } = require('../src/screens/listen/NowPlaying');
const { NIGHTS_KEY, nightOf } = require('../src/screens/listen/nights') as typeof import('../src/screens/listen/nights');
const { tracks: audioTracks } = require('../src/player/usePlayer') as { tracks: Track[] };
const { Daily } = require('../src/screens/daily/Daily');
const { ART_BASE, ART_MANIFEST_KEY, artIds } = require('../src/story/art') as typeof import('../src/story/art');
const { SettingsProvider, useSettings } = require('../src/settings');
const { PurchasesProvider, useCanUse } = require('../src/purchases/provider') as typeof import('../src/purchases/provider');
const { Text } = require('react-native');
const { i18n } = require('../src/i18n');
const en = require('../src/i18n/en.json');
const es = require('../src/i18n/es.json');
const ko = require('../src/i18n/ko.json');
const { madeForYouCopy } = require('../src/madeForYou/copy') as typeof import('../src/madeForYou/copy');
const { madeForYou } = require('../src/madeForYou/switch') as typeof import('../src/madeForYou/switch');
// Made for you ships switched off. The tests of the kept code turn it on for themselves and put it back.
const offerMadeForYou = (t: { after: (done: () => void) => void }) => {
  madeForYou.offered = true;
  t.after(() => { madeForYou.offered = false; });
};
const { colors } = require('../src/theme/tokens') as typeof import('../src/theme/tokens');
const screens = {
  root: require('../app/_layout'),
  onboarding: require('../app/(onboarding)/_layout').default,
  index: require('../app/index').default,
  door: require('../app/(onboarding)/door').default,
  age: require('../app/(onboarding)/age').default,
  journeys: require('../app/(onboarding)/journeys').default,
  tabs: require('../app/(tabs)/_layout').default,
  today: require('../app/(tabs)/today').default,
  chat: require('../app/(tabs)/chat').default,
  bible: require('../app/(tabs)/bible').default,
  board: require('../app/board').default,
  biblePage: require('../app/bible/[page]').default,
  dailyPage: require('../app/today/[page]').default,
  nights: require('../app/(tabs)/nights').default,
  madeForYou: require('../app/made-for-you').default,
  ownNight: require('../app/own-night/index').default,
  ownNightPlay: require('../app/own-night/play').default,
  ownVoice: require('../app/own-voice/index').default,
  ownVoiceRecord: require('../app/own-voice/record').default,
  listen: require('../app/listen/[track]').default,
  more: require('../app/(tabs)/more').default,
  settings: require('../app/settings').default,
  chatMemory: require('../app/chat-memory').default,
  paid: require('../app/paid').default,
  notFound: require('../app/+not-found').default,
  grief: require('../app/grief').default,
  moment: require('../app/moment/[id]').default,
};
const { clock } = require('../src/clock') as typeof import('../src/clock');
const { shelfOf } = require('../src/screens/listen/catalog') as typeof import('../src/screens/listen/catalog');
const realNow = clock.now;
/** The phone's clock at this hour today (the small hours are 12 AM to 4:59 AM). */
const setHour = (hour: number) => { clock.now = () => { const d = realNow(); d.setHours(hour, 12, 0, 0); return d; }; };
/** No test is left on the hour another one set. */
afterEach(() => { clock.now = realNow; });
type Name = Exclude<keyof typeof screens, 'root'>;

const base: Settings = { door: 'faith', age: 'adult', ageSetAt: 0, voice: 'plain', language: 'en' };
const store = () => JSON.parse(saved!) as Settings;

/** A paid subscriber on a phone: lane 5S's provider reads the fake store as subscribed. */
function asSubscriber(paid = true) {
  (globalThis as any).__pbsPlatform = 'ios';
  (globalThis as any).__pbsExpoConfig = { extra: { revenueCatIosKey: 'render-test-key' } };
  chatRecord = JSON.stringify({ age: 'adult', token: 'render-token', installId: 'render-install' });
  storePaid = paid;
  storeUser = '$RCAnonymousID:test';
}

const audioBase = 'https://pbs-audio.professionalresourcelibrary.com/';
let publishedTracks: Track[];
beforeEach(async () => {
  local.delete('peace-be-still-chat-forget');
  await ageSettled(null); // each test starts as a fresh app: no age known
  Object.assign(globalThis, { __pbsPlatform: 'web', __pbsAudioStop: null, __pbsExpoConfig: undefined });
  nightsRecord = null;
  storePaid = false;
  publishedTracks = audioTracks;
});
const realFetch = globalThis.fetch;
const artFetches: string[] = [];
let artMode: 'ok' | '404' | 'down' = 'ok';
let artManifest: { version: number; ids: string[] } = { version: 0, ids: [] };
// Store review access (worker/src/review.ts): whether the window is open, and what the server says to a code.
let reviewWindow = false;
let reviewAnswer: () => Response | Promise<Response> = () => new Response('{}', { status: 404 });
const reviewCodes: string[] = [];
// Write your own night (POST /api/own-night/scene): every request is recorded; the test sets the answer.
const sceneRequests: Array<{ auth: string | null; body: Record<string, unknown> }> = [];
const reportRequests: Array<Record<string, unknown>> = [];
let sceneAnswer: () => Response | Promise<Response> = () => Response.json({ error: 'NOT_SET' }, { status: 500 });
mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
  if (url.endsWith('/api/report') && String(init?.body).includes('"ownNight"')) {
    reportRequests.push(JSON.parse(String(init?.body)));
    return Response.json({ reported: true });
  }
  if (url.endsWith('/api/own-night/scene')) {
    sceneRequests.push({ auth: new Headers(init?.headers).get('authorization'), body: JSON.parse(String(init?.body)) });
    return sceneAnswer();
  }
  if (url.endsWith('/api/review')) return reviewWindow ? Response.json({ open: true }) : Response.json({ error: 'NOT_FOUND' }, { status: 404 });
  if (url.endsWith('/api/review/unlock')) {
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer render-token');
    reviewCodes.push(JSON.parse(String(init?.body)).code);
    return reviewAnswer();
  }
  // Lane 2S loads the Bible database from its bundled asset (a data: URL here); only the audio manifest is faked.
  if (url.startsWith('data:')) return realFetch(url);
  // Story artwork's manifest (src/story/art.ts): what the Worker says is approved, or an outage.
  if (url.endsWith('/story-art/manifest.json')) {
    artFetches.push(url);
    if (artMode === 'down') throw new TypeError('Network request failed');
    if (artMode === '404') return new Response('Not found', { status: 404 });
    return Response.json(artManifest);
  }
  assert.equal(url, audioBase + 'manifest.jsonl');
  return new Response(publishedTracks.map(track => JSON.stringify({ ...track, status: 'passed' })).join('\n'));
});
beforeEach(() => { setHour(14); calls = []; history = false; (globalThis as any).__pbsParams = {}; (globalThis as any).__pbsSegments = []; (globalThis as any).__pbsScheme = 'light'; (globalThis as any).__pbsLocale = 'en'; readFails = false; });

async function mount(name: Name, value: object | null = base, params: Record<string, string> = {}, override?: React.ComponentType) {
  saved = value ? JSON.stringify(value) : null;
  (globalThis as any).__pbsParams = params;
  const Screen = override ?? screens[name];
  let tree!: ReactTestRenderer;
  // Like the root layout, a screen is drawn only once the saved settings are read.
  const Gate = () => {
    const canUse = useCanUse();
    return <Text>{String(canUse('offline'))} {String(canUse('bibleText'))}</Text>;
  };
  const Ready = () => (useSettings().ready ? <PurchasesProvider>
    <Screen />
    {name === 'paid' && <Gate />}
  </PurchasesProvider> : null);
  await act(async () => {
    tree = create(<SettingsProvider><Ready /></SettingsProvider>, {
      createNodeMock: element => element.type === 'ScrollView' ? { scrollTo: (options: unknown) => calls.push(['scrollTo', options]) } : null,
    });
  });
  return tree;
}
const scripture = (node: ReactTestInstance): boolean => node.props.testID === 'scripture-text' || (!!node.parent && scripture(node.parent));
const texts = (tree: ReactTestRenderer, includeScripture = true) => tree.root.findAll(n => (n.type as unknown) === 'Text' && (includeScripture || !scripture(n))).map(n => n.children.filter(x => typeof x === 'string').join('')).filter(Boolean);
const strings = (tree: ReactTestRenderer) => texts(tree).join(' | ');
const host = (tree: ReactTestRenderer, type: string) => tree.root.findAll(n => (n.type as unknown) === type);
// src/ui/Text is one component around each word: walk past it to what the screen itself put around or inside.
const around = (node: ReactTestInstance): ReactTestInstance => ((node.parent!.type as unknown) === Drawn ? around(node.parent!) : node.parent!);
const written = (node: ReactTestInstance): string => node.children.map(child => (typeof child === 'string' ? child : written(child))).join('');
// A pill keeps its › with the last word by a non-breaking space; the words read the same.
const textOf = (node: ReactTestInstance) => node.findAll(n => (n.type as unknown) === 'Text').map(t => t.children.filter(x => typeof x === 'string').join('')).join(' ').replace(/\u00a0/g, ' ');
// An icon button (the player's play/pause) is found by its spoken label, like a screen reader finds it.
const labelOf = (node: ReactTestInstance) => node.props.accessibilityLabel ?? textOf(node);
const button = (tree: ReactTestRenderer, label: string) => host(tree, 'Pressable').find(n => labelOf(n) === label);
async function press(tree: ReactTestRenderer, text: string | RegExp) {
  const match = (s: string) => typeof text === 'string' ? s.includes(text) : text.test(s);
  const target = host(tree, 'Pressable').find(n => match(textOf(n)) || (typeof n.props.accessibilityLabel === 'string' && match(n.props.accessibilityLabel)));
  assert.ok(target, `No button "${text}" in: ${strings(tree)}`);
  assert.ok(!target.props.disabled, `Button "${text}" is disabled`);
  await act(async () => target.props.onPress());
}
async function type(tree: ReactTestRenderer, value: string) {
  await act(async () => host(tree, 'TextInput')[0].props.onChangeText(value));
}
const thisYear = new Date().getFullYear();
const radios = (tree: ReactTestRenderer) => host(tree, 'Pressable').filter(n => n.props.role === 'radio');
const checked = (tree: ReactTestRenderer) => radios(tree).filter(n => n.props['aria-checked'] === true).map(textOf);

test('the onboarding steps have one guard: a deep link never skips a step, and once onboarded they open only from Settings', async () => {
  const at = async (step: string, value: object | null, params: Record<string, string> = {}) => {
    (globalThis as any).__pbsSegments = ['(onboarding)', step];
    return host(await mount('onboarding', value, params), 'Redirect')[0]?.props.href;
  };
  const done = { ...base, journey: 'psalm-nights' };
  assert.equal(await at('journeys', null), '/door');
  assert.equal(await at('age', null), '/door');
  assert.equal(await at('journeys', { ...base, age: null }), '/age');
  assert.equal(await at('door', { ...base, age: null }), undefined);
  assert.equal(await at('journeys', base), undefined);
  for (const step of ['door', 'age', 'journeys']) assert.equal(await at(step, done), '/today', step);
  assert.equal(await at('door', done, { change: '1' }), undefined);
  assert.equal(await at('journeys', done, { door: 'mindset', change: '1' }), undefined);
  assert.equal(await at('age', done, { correct: '1' }), undefined);
});

test('a fresh install opens the front door, and the door choice is saved and moves on to the birth year', async () => {
  const index = await mount('index', null);
  assert.equal(host(index, 'Redirect')[0].props.href, '/door');
  const door = await mount('door', null);
  assert.match(strings(door), /What do you need tonight\?/);
  assert.doesNotMatch(strings(door), /WELCOME|Back/);
  await press(door, "With God's Word");
  assert.equal(store().door, 'faith');
  assert.deepEqual(calls, [['push', '/age']]);
});

test('a returning person opens where they left off', async () => {
  for (const [value, route] of [[{ ...base, age: null }, '/age'], [base, '/journeys'], [{ ...base, journey: 'psalm-nights' }, '/today']] as const) {
    assert.equal(host(await mount('index', value), 'Redirect')[0].props.href, route);
  }
});

test('the tabs and Settings open only once onboarding is done; a deep link before then goes to the first unfinished step', async () => {
  for (const name of ['tabs', 'settings'] as const) {
    assert.equal(host(await mount(name, null), 'Redirect')[0]?.props.href, '/door', name);
    assert.equal(host(await mount(name, base), 'Redirect')[0]?.props.href, '/journeys', name);
    assert.equal(host(await mount(name, { ...base, journey: 'psalm-nights' }), 'Redirect').length, 0, name);
  }
});

test('a font that fails to load (a slow phone) never holds the app on the spinner', async () => {
  (globalThis as any).__pbsFonts = [false, new Error('timed out')];
  try {
    saved = JSON.stringify({ ...base, journey: 'psalm-nights' });
    let tree!: ReactTestRenderer;
    await act(async () => { tree = create(<screens.root.default />); });
    assert.equal(host(tree, 'Stack').length, 1);
  } finally { (globalThis as any).__pbsFonts = undefined; }
});

test('a deep link straight to Settings renders it, and its back link returns to More', async () => {
  const tree = await mount('settings', { ...base, journey: 'psalm-nights' });
  assert.match(strings(tree), /Settings/);
  await press(tree, 'More');
  assert.deepEqual(calls, [['replace', '/more']]);
  history = true; calls = [];
  await press(tree, 'More');
  assert.deepEqual(calls, [['back']]);
});

test('the birth year: a wrong year shows an error that clears as she types, and an adult goes on to the picker', async () => {
  const tree = await mount('age', { ...base, age: null });
  await type(tree, '19');
  await press(tree, 'Continue');
  assert.match(strings(tree), /four-digit year/);
  await type(tree, '199');
  assert.doesNotMatch(strings(tree), /four-digit year/);
  await type(tree, '1990');
  await press(tree, 'Continue');
  assert.equal(store().age, 'adult');
  assert.equal(typeof store().ageSetAt, 'number');
  assert.deepEqual(calls, [['push', '/journeys']]);
});

test('a boundary year asks for the month with twelve tappable months, and skipping keeps the younger band', async () => {
  const tree = await mount('age', { ...base, age: null });
  await type(tree, String(thisYear - 13));
  assert.equal(radios(tree).length, 13);
  assert.deepEqual(checked(tree), []);
  await press(tree, 'Skip');
  assert.deepEqual(checked(tree), ['Skip']);
  await press(tree, 'Continue');
  assert.equal(store().age, 'child');
  const adultish = await mount('age', { ...base, age: null });
  await type(adultish, String(thisYear - 18));
  await press(adultish, 'Jan');
  await press(adultish, 'Continue');
  assert.equal(store().age, new Date().getMonth() + 1 > 1 ? 'adult' : 'teen');
});

test('a teen who mistyped can move up once after 7 days; a child never can', async () => {
  const teen = { ...base, age: 'teen', voice: 'teen', journey: 'psalm-nights', ageSetAt: Date.now() };
  const early = await mount('age', teen, { correct: '1' });
  assert.match(strings(early), /once, 7 days after/);
  await type(early, '1990'); await press(early, 'Continue');
  assert.match(strings(early), /older age group from/);
  // The wait is said once (the date replaces the rule) and in muted ink: wine is only for a wrong year.
  assert.doesNotMatch(strings(early), /once, 7 days after/);
  const wait = host(early, 'Text').find(n => /older age group from/.test(textOf(n)) && n.props.style)!;
  assert.notEqual(JSON.stringify(wait.props.style).includes('#A3303A'), true);
  assert.equal(store().age, 'teen');
  const later = await mount('age', { ...teen, ageSetAt: Date.now() - RAISE_WAIT_MS - 1000 }, { correct: '1' });
  await type(later, '1990'); await press(later, 'Continue');
  assert.equal(store().age, 'adult'); assert.equal(store().ageRaised, true);
  assert.deepEqual(calls, [['back']]);
  const child = await mount('age', { ...teen, age: 'child', voice: 'plain', ageSetAt: 0 }, { correct: '1' });
  await type(child, '1990'); await press(child, 'Continue');
  assert.equal(store().age, 'child');
  assert.match(strings(child), /under-13s/);
});

test('correcting down to a child drops a chat-led journey and sends her to pick again', async () => {
  const tree = await mount('age', { ...base, journey: 'hush-harbor', voice: 'church' }, { correct: '1' });
  await type(tree, String(thisYear - 6)); await press(tree, 'Continue');
  assert.equal(store().age, 'child'); assert.equal(store().journey, undefined);
  assert.deepEqual(calls, [['replace', '/journeys']]);
});

test('the picker lists Bible Chat & Stories first with nothing picked; Start waits for a tap, then names it and sets the plain voice', async () => {
  const tree = await mount('journeys');
  const start = () => host(tree, 'Pressable').find(n => n.props.accessibilityRole === 'button' && /^(Start |Choose a journey)/.test(textOf(n)))!;
  assert.deepEqual(radios(tree).map(n => textOf(n).split(' ')[0]), ['Bible', 'Hush', 'Mi', 'Psalm', 'Morning']);
  assert.ok(textOf(radios(tree)[0]).startsWith(`${en['journey.bibleChat.name']} `));
  assert.deepEqual(checked(tree), []);
  assert.equal(textOf(start()), en['journeys.choose']);
  assert.equal(start().props.disabled, true);
  await act(async () => start().props.onPress?.());
  assert.equal(store().journey, undefined, 'a disabled Start saves nothing');
  await press(tree, 'Mi Refugio');
  assert.deepEqual(checked(tree).map(s => s.split(' · ')[0]), ['Mi Refugio']);
  assert.equal(textOf(start()), 'Start Mi Refugio  ›');
  await press(tree, en['journey.bibleChat.purpose']);
  assert.equal(textOf(start()), 'Start Bible Chat & Stories  ›');
  assert.equal(start().props.disabled, false);
  await press(tree, 'Start Bible Chat & Stories');
  assert.equal(store().journey, 'bible-chat');
  assert.equal(store().voice, 'plain');
  // Start only saves; the onboarding layout's redirect (a replace) moves her to Today, so nothing is pushed
  // or dismissed that back could return to.
  assert.deepEqual(calls, []);
  (globalThis as any).__pbsSegments = ['(onboarding)', 'journeys'];
  assert.equal(host(await mount('onboarding', store()), 'Redirect')[0].props.href, '/today');
});

test('starting Hush Harbor from the picker still sets the church voice; from Settings a saved journey shows as picked', async () => {
  const saved = await mount('journeys', { ...base, journey: 'hush-harbor', voice: 'church' }, { door: 'faith', change: '1' });
  assert.deepEqual(checked(saved).map(s => s.split(' · ')[0]), ['Hush Harbor']);
  const tree = await mount('journeys');
  await press(tree, 'Hush Harbor');
  await press(tree, 'Start Hush Harbor');
  assert.equal(store().journey, 'hush-harbor');
  assert.equal(store().voice, 'church');
});

test('a teen\'s picker lists Young Faith first, nothing picked; a teen who picks Hush Harbor still gets the teen voice', async () => {
  const teen = await mount('journeys', { ...base, age: 'teen', voice: 'teen' });
  assert.ok(textOf(radios(teen)[0]).startsWith('Young Faith'));
  assert.deepEqual(checked(teen), []);
  assert.ok(host(teen, 'Pressable').some(n => textOf(n) === en['journeys.choose'] && n.props.disabled === true));
  await press(teen, 'Hush Harbor');
  await press(teen, 'Start Hush Harbor');
  assert.equal(store().voice, 'teen');
});

test('a child sees no chat-led journey, and Start names the one she taps', async () => {
  const tree = await mount('journeys', { ...base, age: 'child' });
  assert.doesNotMatch(strings(tree), /Bible Chat|Hush Harbor|Mi Refugio|Young Faith|13 to 17/);
  assert.ok(textOf(radios(tree)[0]).startsWith('Psalm Nights'));
  assert.deepEqual(checked(tree), []);
  await press(tree, 'Psalm Nights');
  assert.ok(host(tree, 'Pressable').some(n => textOf(n) === 'Start Psalm Nights  ›'));
  const es = strings(await mount('journeys', { ...base, age: 'child', language: 'es' }));
  assert.doesNotMatch(es, /Young Faith|13 a 17/);
});

// Her ask 29 Nov 2026 ("when on the new age side u can still bring in the word"): the Mindset door asks once,
// off unless she turns it on, and the switch really changes what she sees (the 27 Nov audit found it did nothing).
const switches = (tree: ReactTestRenderer) => host(tree, 'Pressable').filter(n => n.props.role === 'switch');
test('the Mindset picker asks "Weave scripture in", off by default; on, Start saves it; the God\'s Word picker never asks', async () => {
  const off = await mount('journeys', { ...base, door: 'mindset' });
  assert.ok(texts(off).some(s => s.startsWith('Imagination Nights')), 'the Mindset picker did not render its cards');
  assert.match(strings(off), /Weave scripture in/);
  assert.equal(switches(off).filter(n => n.props['aria-label'] === 'Weave scripture in').length, 1);
  assert.equal(switches(off)[0].props['aria-checked'], false);
  await press(off, 'Imagination Nights');
  await press(off, 'Start Imagination Nights');
  assert.equal(store().journey, 'imagination-nights');
  assert.ok(!store().scripture, 'scripture was saved on without her turning it on');
  await act(async () => off.unmount());
  const on = await mount('journeys', { ...base, door: 'mindset' });
  await act(async () => { switches(on).find(n => n.props['aria-label'] === 'Weave scripture in')!.props.onPress(); });
  await press(on, 'Imagination Nights');
  await press(on, 'Start Imagination Nights');
  assert.equal(store().scripture, true);
  await act(async () => on.unmount());
  const faith = await mount('journeys', { ...base, door: 'faith' }, { door: 'faith' });
  assert.doesNotMatch(strings(faith), /Weave scripture in/);
  assert.equal(switches(faith).length, 0);
});

test('Mindset Settings has the scripture switch and it saves; God\'s Word Settings has none', async () => {
  const tree = await mount('settings', { ...base, door: 'mindset', journey: 'imagination-nights' });
  assert.match(strings(tree), /Your door/, 'Settings did not render');
  assert.match(strings(tree), /Weave scripture in/);
  const row = switches(tree).find(n => n.props['aria-label'] === 'Weave scripture in');
  assert.ok(row, 'no Weave scripture in switch');
  await act(async () => { row!.props.onPress(); });
  assert.equal(store().scripture, true);
  await act(async () => tree.unmount());
  const faith = await mount('settings', { ...base, journey: 'psalm-nights' });
  assert.doesNotMatch(strings(faith), /Weave scripture in/);
});

test('Mindset Today with the switch on shows the day\'s line plus its stored KJV verse word for word, and no prayer; off, no verse', async () => {
  const { declarationFor } = require('../src/screens/daily/Daily') as typeof import('../src/screens/daily/Daily');
  const person = { ...base, door: 'mindset', journey: 'imagination-nights' } as const;
  const word = declarationFor({ ...person, scripture: true }, 'en', new Date());
  assert.ok(word.passage, 'no verse picked for the Mindset line');
  const ref = parseReference(word.passage!)!;
  const stored = storedVerse(ref.book, ref.chapter, ref.verse!).replace(/^¶\s*/, '').replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();
  const on = await mount('today', { ...person, scripture: true });
  // The verse comes from the Bible database, which loads asynchronously (slower on CI's runners than here: main
  // d97b1d1e saw 0 verses after two fixed ticks). Wait for it, up to 5 s, instead of a fixed number of ticks.
  for (const t0 = Date.now(); Date.now() - t0 < 5000 && !host(on, 'Text').some(n => n.props.testID === 'scripture-text'); ) await act(async () => { await new Promise(r => setTimeout(r, 25)); });
  const shown = host(on, 'Text').filter(n => n.props.testID === 'scripture-text').map(n => textOf(n).replace(/\s+/g, ' ').trim());
  assert.equal(shown.length, 1, `expected one verse on Mindset Today, saw ${shown.length}`);
  assert.ok(shown[0].includes(stored), `shown "${shown[0]}" is not the stored ${word.passage}`);
  await act(async () => on.unmount());
  const off = await mount('today', person);
  await settle();
  assert.equal(host(off, 'Text').filter(n => n.props.testID === 'scripture-text').length, 0);
  assert.doesNotMatch(strings(off), /Psalm|Bible/);
  const page = await mount('dailyPage', { ...person, scripture: true }, { page: 'declaration' });
  await settle(); await settle();
  assert.doesNotMatch(strings(page), new RegExp(en['daily.prayer'].slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('changing the door from Settings keeps the old journey until a new one is started', async () => {
  const tree = await mount('door', { ...base, journey: 'psalm-nights' });
  await press(tree, 'With meditation');
  assert.equal(store().door, 'faith');
  assert.deepEqual(calls, [['push', { pathname: '/journeys', params: { door: 'mindset', change: '1' } }]]);
  calls = [];
  const picker = await mount('journeys', { ...base, journey: 'psalm-nights' }, { door: 'mindset', change: '1' });
  assert.deepEqual(checked(picker), [], 'her God\'s Word journey is not behind the Mindset door, so nothing is picked');
  await press(picker, 'Imagination Nights');
  await press(picker, 'Start Imagination Nights');
  assert.equal(store().door, 'mindset'); assert.equal(store().journey, 'imagination-nights');
  assert.deepEqual(calls, [['dismissTo', '/today']]);
  const settings = await mount('settings', { ...base, journey: 'psalm-nights' });
  calls = [];
  await press(settings, 'Your door');
  assert.deepEqual(calls, [['push', { pathname: '/door', params: { change: '1' } }]]);
});

test('every main tab on both doors has a visible Home that opens the two doors in change mode, in every language', async () => {
  // Her ask 29 Nov 2026: a way back to the two doors from inside either door, not only through Settings.
  const people = { faith: { ...base, journey: 'psalm-nights' }, mindset: { ...base, door: 'mindset', journey: 'imagination-nights' } } as const;
  const copies = { en, es, ko: require('../src/i18n/ko.json'), 'zh-Hans': require('../src/i18n/zh-Hans.json'), 'zh-Hant': require('../src/i18n/zh-Hant.json') } as Record<string, Record<string, string>>;
  for (const [language, copy] of Object.entries(copies)) for (const [door, person] of Object.entries(people)) {
    const tabs: Name[] = door === 'faith' ? ['today', 'chat', 'bible', 'nights', 'more'] : ['today', 'chat', 'nights', 'more'];
    for (const tab of tabs) {
      const where = `${tab} ${door} ${language}`;
      const tree = await mount(tab, { ...person, language });
      const home = host(tree, 'Pressable').filter(n => n.props.testID === 'home-doors');
      assert.equal(home.length, 1, `${where}: expected one Home link`);
      assert.equal(textOf(home[0]), copy['home.label'], `${where}: Home label`);
      assert.equal(home[0].props.accessibilityLabel, copy['home.a11y'], `${where}: spoken label`);
      assert.equal(home[0].props.accessibilityRole, 'link');
      calls = [];
      await act(async () => home[0].props.onPress());
      assert.deepEqual(calls, [['push', { pathname: '/door', params: { change: '1' } }]], where);
      await act(async () => tree.unmount());
    }
  }
});

test('from the Mindset door, Home leads out to God\'s Word without Settings: door, journey, back on Today', async () => {
  const mind = { ...base, door: 'mindset', journey: 'imagination-nights' } as const;
  const today = await mount('today', mind);
  calls = [];
  await press(today, 'Home: back to the two doors');
  assert.deepEqual(calls, [['push', { pathname: '/door', params: { change: '1' } }]]);
  const door = await mount('door', mind, { change: '1' });
  assert.match(strings(door), /Back/, 'the door screen opened from Home has a Back');
  calls = [];
  await press(door, 'With God\'s Word');
  assert.equal(store().door, 'mindset', 'the door is not switched until a journey behind it starts');
  assert.deepEqual(calls, [['push', { pathname: '/journeys', params: { door: 'faith', change: '1' } }]]);
  calls = [];
  const picker = await mount('journeys', mind, { door: 'faith', change: '1' });
  await press(picker, 'Psalm Nights');
  await press(picker, 'Start Psalm Nights');
  assert.equal(store().door, 'faith'); assert.equal(store().journey, 'psalm-nights');
  assert.deepEqual(calls, [['dismissTo', '/today']]);
});

test('the two doors read "With God\'s Word" and "With meditation & creating your reality" (her pick 29 Nov 2026), in every language', async () => {
  const tree = await mount('door', { ...base, door: null, age: null, journey: undefined });
  const titles = host(tree, 'Text').map(textOf);
  assert.ok(titles.includes('With God\'s Word'), titles.join(' | '));
  assert.ok(titles.includes('With meditation & creating your reality'), titles.join(' | '));
  assert.doesNotMatch(strings(tree), /imagination/i);
  const meditation: Record<string, RegExp> = { es: /meditación.*realidad/, ko: /명상.*현실/, 'zh-Hans': /冥想.*现实/, 'zh-Hant': /冥想.*現實/ };
  for (const [language, word] of Object.entries(meditation)) {
    const copy = require(`../src/i18n/${language}.json`) as Record<string, string>;
    assert.match(copy['door.mindset.title'], word, language);
    assert.match(copy['door.mindset.detail'], /meditaci|명상|冥想/i, `${language} detail`);
  }
});

test('tabs follow the door and the age (expo-router Tabs, hidden with href null)', async () => {
  const shown = async (value: object) => host(await mount('tabs', value), 'Tabs.Screen').filter(n => n.props.options.href !== null).map(n => n.props.options.title);
  assert.deepEqual(await shown({ ...base, journey: 'psalm-nights' }), ['Today', 'Chat', 'Bible', 'Nights', 'More']);
  assert.deepEqual(await shown({ ...base, age: 'child', journey: 'psalm-nights' }), ['Today', 'Bible', 'Nights', 'More']);
  assert.deepEqual(await shown({ ...base, door: 'mindset', journey: 'imagination-nights' }), ['Today', 'Chat', 'Nights', 'More']);
  assert.deepEqual(await shown({ ...base, journey: 'mi-refugio' }), ['Hoy', 'Chat', 'Biblia', 'Noches', 'Más']);
});

test('the tab bar is tall enough for the icon and the whole label line, and leaves the inset padding to the navigator', async () => {
  const options = host(await mount('tabs', { ...base, journey: 'psalm-nights' }), 'Tabs')[0].props.screenOptions;
  const label = options.tabBarLabelStyle;
  assert.ok(label.lineHeight >= label.fontSize * 1.3);
  // The navigator's tab: 5 pt padding, a 28 pt icon box, the label, 5 pt padding (round 4 clipped at 66 - 16 pt).
  assert.ok(options.tabBarStyle.height >= 5 + 28 + label.lineHeight + 5, String(options.tabBarStyle.height));
  for (const key of ['paddingTop', 'paddingBottom']) assert.equal(options.tabBarStyle[key], undefined, key);
  // The bar does not grow with her text size, so neither may its words (Android scales them unless told not to).
  assert.equal(options.tabBarAllowFontScaling, false);
});

test('opening the tabs records today once, keeping only this week', async () => {
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const now = new Date();
  await mount('tabs', { ...base, journey: 'psalm-nights', opened: ['2020-01-01'] });
  assert.deepEqual(store().opened, [day(now)]);
});

test('a typed link cannot open a hidden tab', async () => {
  assert.equal(host(await mount('chat', { ...base, age: 'child', journey: 'psalm-nights' }), 'Redirect')[0].props.href, '/today');
  assert.equal(host(await mount('bible', { ...base, door: 'mindset', journey: 'imagination-nights' }), 'Redirect')[0].props.href, '/today');
  assert.match(strings(await mount('chat', { ...base, journey: 'psalm-nights' })), /may keep and use what you type/);
});

test('Today has the date, the week and the three items for the door, with no welcome filler', async () => {
  const faith = await mount('today', { ...base, journey: 'psalm-nights' });
  const shown = strings(faith);
  assert.match(shown, /1 day this week/);
  assert.equal(host(faith, 'View').filter(n => n.props.testID === 'day-opened').length, 1);
  // At the largest text a full-width weekday (日, 四, 六) still fits its 30-point column.
  const letters = host(faith, 'Text').filter(n => n.props.testID === 'day-letter');
  assert.equal(letters.length, 7);
  for (const l of letters) assert.ok(l.props.style.fontSize * (l.props.maxFontSizeMultiplier ?? 3.1) <= 30, 'a weekday is cut at its edge');
  assert.match(shown, /Today's declaration.*Today's story.*Tonight: Psalm Nights/s);
  assert.doesNotMatch(shown, /WELCOME|Welcome|Good to have you/);
  await press(faith, /^Open  ›$/);
  assert.deepEqual(calls, [['navigate', '/nights']]);
  const mindset = strings(await mount('today', { ...base, door: 'mindset', journey: 'imagination-nights' }));
  assert.match(mindset, /My wish.*Tonight: Imagination Nights/);
  assert.doesNotMatch(mindset, /Your scene/);
  assert.doesNotMatch(mindset, /Psalm|Bible/);
});

test('at the largest text size the journey rows put links and pictures on their own line, and names stop growing', async () => {
  const flat = (style: unknown) => Object.assign({}, ...[style].flat(5).filter(Boolean)) as Record<string, unknown>;
  const settings = { ...base, door: 'mindset', journey: 'imagination-nights' };
  const named = (tree: ReactTestRenderer, words: string) => host(tree, 'Text').filter(n => n.children.join('').replace(/\u00a0/g, ' ') === words);
  try {
    for (const [fontScale, direction, stacked] of [[1, 'row', false], [3.571, 'column', true]] as const) {
      (globalThis as any).__pbsFontScale = fontScale;
      const today = await mount('today', settings);
      const row = host(today, 'View').find(n => n.props.testID === 'journey-row')!;
      assert.equal(flat(row.props.style).flexDirection, direction, `journey row at ${fontScale}`);
      const [tonight] = named(today, 'Tonight: Imagination Nights');
      assert.equal(textOf(around(tonight)).includes('Open  ›'), stacked, `Open link under the words at ${fontScale}`);
      assert.equal(named(today, 'Open  ›').length, 1);
      for (const name of [tonight, ...named(today, 'Imagination Nights')]) assert.equal(name.props.maxFontSizeMultiplier, 2);
      const items = host(today, 'View').filter(n => n.props.testID === 'today-item');
      assert.ok(items.length > 0);
      for (const item of items) assert.equal(flat(item.props.style).flexDirection, direction, `a Today card at ${fontScale}`);
      assert.equal(named(today, en['today.declaration.label'])[0]!.props.maxFontSizeMultiplier, 2, 'small labels stop growing');
      const picker = await mount('journeys', settings, { door: 'mindset', change: '1' });
      const [name] = named(picker, 'Imagination Nights');
      assert.equal(name.props.maxFontSizeMultiplier, 2);
      assert.equal(flat(around(around(around(name))).props.style).flexDirection ?? flat(around(around(name)).props.style).flexDirection, direction, `picker card at ${fontScale}`);
      const title = host(picker, 'Text').find(n => n.props.accessibilityRole === 'header')!;
      assert.equal(title.props.maxFontSizeMultiplier, 1.7);
      const [pill] = named(picker, 'Start Imagination Nights  ›');
      assert.equal(pill.props.maxFontSizeMultiplier, 2);
    }
  } finally {
    (globalThis as any).__pbsFontScale = undefined;
  }
});

test('the week count is the days she opened the app this week, with those dots filled', async () => {
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const now = new Date();
  const week = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + i));
  const other = week.find(d => day(d) !== day(now))!;
  const tree = await mount('today', { ...base, journey: 'psalm-nights', opened: [day(other), day(now)] });
  assert.match(strings(tree), /2 days this week/);
  assert.equal(host(tree, 'View').filter(n => n.props.testID === 'day-opened').length, 2);
  assert.equal(host(tree, 'View').find(n => n.props.role === 'img')!.props['aria-label'], '2 days this week');
});

// Where a pushed href lands: the route file under app/ (groups like (tabs) are transparent, [x] takes any one
// segment), read from the disk, so a deleted or renamed route file fails here. The file's screen is then mounted.
const routeScreens: Record<string, Name> = {
  'app/settings.tsx': 'settings', 'app/bible/[page].tsx': 'biblePage', 'app/today/[page].tsx': 'dailyPage', 'app/paid/index.tsx': 'paid',
  'app/board.tsx': 'board',
};
type Route = { file: string; params: Record<string, string> };
function routeFile(href: string): Route | null {
  // Names are compared from the listing, never existsSync alone: the Mac's disk ignores case, the phone's bundle does not.
  const walk = (dir: string, rest: string[], params: Record<string, string>): Route | null => {
    const entries = readdirSync(dir, { withFileTypes: true });
    const file = (name: string) => entries.some(e => e.isFile() && e.name === name);
    const groups = () => entries.filter(e => e.isDirectory() && /^\(.+\)$/.test(e.name))
      .map(e => walk(join(dir, e.name), rest, params)).find(Boolean) ?? null;
    if (!rest.length) return file('index.tsx') ? { file: join(dir, 'index.tsx'), params } : groups();
    const [head, ...tail] = rest;
    if (!tail.length && file(`${head}.tsx`)) return { file: join(dir, `${head}.tsx`), params };
    const literal = entries.find(e => e.isDirectory() && e.name === head) && walk(join(dir, head), tail, params);
    if (literal) return literal;
    for (const e of entries) {
      const dynamic = /^\[([^.\]]+)\](\.tsx)?$/.exec(e.name);
      if (!dynamic) continue;
      const next = { ...params, [dynamic[1]]: head };
      if (e.isFile() && !tail.length) return { file: join(dir, e.name), params: next };
      const found = e.isDirectory() && walk(join(dir, e.name), tail, next);
      if (found) return found;
    }
    return groups();
  };
  return walk('app', href.split('?')[0].split('/').filter(Boolean), {});
}

test('the route check finds real route files and refuses a missing one', () => {
  assert.deepEqual(routeFile('/settings'), { file: 'app/settings.tsx', params: {} });
  assert.deepEqual(routeFile('/bible/saved'), { file: 'app/bible/[page].tsx', params: { page: 'saved' } });
  assert.deepEqual(routeFile('/more'), { file: 'app/(tabs)/more.tsx', params: {} });
  assert.equal(routeFile('/journal'), null);
  assert.equal(routeFile('/settings/nothing'), null);
});

test('More: every row opens a real screen on both doors, in English and Spanish, and Back returns to More (her catch 24 Nov 2026)', async () => {
  const people = [
    { value: { ...base, journey: 'psalm-nights' }, copy: en, rows: ['more.settings', 'more.saved', 'more.journal'] },
    { value: { ...base, language: 'es', journey: 'mi-refugio', voice: 'spanish' }, copy: es, rows: ['more.settings', 'more.saved', 'more.journal'] },
    { value: { ...base, age: 'child', journey: 'psalm-nights' }, copy: en, rows: ['more.settings', 'more.saved', 'more.journal'] },
    // The Mindset door has no Bible tab and /bible/* redirects it to Today, so no Saved verses row there.
    { value: { ...base, door: 'mindset', journey: 'imagination-nights' }, copy: en, rows: ['more.settings', 'board.title', 'more.journal'] },
    { value: { ...base, door: 'mindset', language: 'es', journey: 'imagination-nights' }, copy: es, rows: ['more.settings', 'board.title', 'more.journal'] },
    // A child is never offered My board, on either door.
    { value: { ...base, door: 'mindset', age: 'child', journey: 'imagination-nights' }, copy: en, rows: ['more.settings', 'more.journal'] },
  ];
  for (const { value, copy, rows } of people) {
    const more = await mount('more', value);
    const shown = strings(more);
    assert.doesNotMatch(shown, /(?<![\p{L}])(?:soon|coming soon|pronto|pr[oó]ximamente)(?![\p{L}])/iu, shown);
    // Home (tested on its own above) opens the door screen; the rows below it are More's own.
    const buttons = host(more, 'Pressable').filter(n => n.props.testID !== 'home-doors');
    assert.deepEqual(buttons.map(textOf).map(s => s.replace(/\s*›$/, '')), rows.map(key => copy[key]), JSON.stringify(value));
    for (const button of buttons) {
      calls = [];
      assert.equal(typeof button.props.onPress, 'function', `${textOf(button)} opens nothing`);
      await act(async () => button.props.onPress());
      const [kind, href] = calls.at(-1) ?? [];
      assert.equal(kind, 'push', `${textOf(button)}: ${JSON.stringify(calls)}`);
      assert.equal(typeof href, 'string');
      const route = routeFile(href as string);
      assert.ok(route, `${textOf(button)} pushes ${href}, which no route file serves`);
      const name = routeScreens[route.file];
      assert.ok(name, `${route.file} has no screen in routeScreens`);
      history = true;
      const target = await mount(name, value, route.params);
      assert.deepEqual(host(target, 'Redirect').map(n => n.props.href), [], `${href} redirects for ${JSON.stringify(value)}`);
      const text = strings(target);
      // A real screen: its own heading, and more on it than the heading and the way back.
      const heading = host(target, 'Text').filter(n => n.props.accessibilityRole === 'header').map(textOf).filter(Boolean);
      assert.equal(heading.length, 1, `${href} has no heading: ${text}`);
      assert.ok(texts(target).length >= 3 || host(target, 'TextInput').length > 0, `${href} is blank: ${text}`);
      assert.doesNotMatch(text, /(?<![\p{L}])(?:soon|pronto|pr[oó]ximamente)(?![\p{L}])/iu);
      calls = [];
      await press(target, new RegExp(`^(?:←  )?(?:${copy['common.back']}|${copy['tabs.more']})$`));
      assert.deepEqual(calls, [['back']], `Back from ${href}`);
      history = false;
    }
  }
});

test('Saved verses and the journal, opened from More with nothing in them, say what goes there', async () => {
  for (const [value, copy] of [[{ ...base, journey: 'psalm-nights' }, en], [{ ...base, language: 'es', journey: 'mi-refugio', voice: 'spanish' }, es]] as const) {
    local.delete('pbs-bible-marks'); local.delete('pbs-daily');
    const savedPage = strings(await mount('biblePage', value, { page: 'saved' }));
    assert.ok(savedPage.includes(copy['reader.emptySaved']), savedPage);
    const journal = await mount('dailyPage', value, { page: 'journal' });
    assert.ok(strings(journal).includes(copy['daily.title.journal']));
    assert.equal(host(journal, 'TextInput')[0].props.placeholder, copy['daily.note']);
    // A14: before she types, the page says which day this is and where it goes; Back has the arrow.
    const day = new Intl.DateTimeFormat(value.language, { dateStyle: 'medium' }).format(new Date());
    assert.ok(strings(journal).includes(day), `today's date (${day}): ${strings(journal)}`);
    assert.ok(strings(journal).includes(copy['daily.journalWhere']), strings(journal));
    assert.ok(strings(journal).includes(`←  ${copy['common.back']}`), strings(journal));
  }
});

test('Settings: the voice choices follow the age, and a choice is saved and shown as selected', async () => {
  const adult = await mount('settings', { ...base, journey: 'psalm-nights' });
  await press(adult, 'Black church');
  assert.equal(store().voice, 'church');
  assert.deepEqual(checked(adult), ['Black church', 'English']);
  assert.ok(radios(adult).every(n => typeof n.props['aria-checked'] === 'boolean'));
  const teen = strings(await mount('settings', { ...base, age: 'teen', voice: 'teen', journey: 'psalm-nights' }));
  assert.match(teen, /Teen/); assert.doesNotMatch(teen, /Plain modern/);
  const child = strings(await mount('settings', { ...base, age: 'child', journey: 'psalm-nights' }));
  assert.doesNotMatch(child, /Chat voice|Plain modern|Black church/);
});

test('Mi Refugio: the screens inside it are Spanish, Settings keeps the app language, and the saved language is untouched', async () => {
  const value = { ...base, journey: 'mi-refugio', voice: 'spanish' };
  assert.match(strings(await mount('today', value)), /La declaración de hoy/);
  // Psalm Nights inside Mi Refugio is the Spanish one (whispered Salmos), named in Spanish.
  assert.match(strings(await mount('today', value)), /Esta noche: Salmos para dormir/);
  assert.match(strings(await mount('more', value)), /Ajustes/);
  const settings = strings(await mount('settings', value));
  assert.match(settings, /Settings/);
  // The way back is named as the tab bar under it says it.
  assert.match(settings, /←  Más/);
  assert.equal(store().language, 'en');
});

test('a Spanish phone starts in Spanish; a saved English choice stays English', async () => {
  (globalThis as any).__pbsLocale = 'es';
  assert.match(strings(await mount('door', null)), /¿Qué necesitas esta noche\?/);
  assert.match(strings(await mount('today', { ...base, journey: 'psalm-nights' })), /Today's declaration/);
});

test('a saved record from the first previews (journey by English name) still opens, and is rewritten by id', async () => {
  const tree = await mount('today', { door: 'faith', age: 'adult', voice: 'plain', language: 'en', journey: 'Hush Harbor' });
  assert.match(strings(tree), /Today's declaration/);
  assert.equal(store().journey, 'hush-harbor');
});

test('a settings read failure shows only the message: nothing can be tapped, so no age limit can be redone', async () => {
  readFails = true;
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><screens.root.Root fontsLoaded /></SettingsProvider>); });
  assert.match(strings(tree), /saved settings could not be read/);
  assert.equal(host(tree, 'Pressable').length, 0);
  assert.equal(host(tree, 'Stack').length, 0);
});

// The clock and battery are drawn by the phone. iOS asks the screen in front (react-native-screens, from the Stack's
// own option) and lets React Native's <StatusBar> speak only for a modal; Android follows <StatusBar>.
const drawn = (tree: ReactTestRenderer) => [host(tree, 'Stack')[0]?.props.screenOptions.statusBarStyle, ...host(tree, 'StatusBar').map(n => n.props.barStyle)];
const LIGHT = ['light', 'light-content'], DARK = ['dark', 'dark-content'];
/** A screen with the root layout beside it, as in the app. */
const underRoot = (Screen: React.ComponentType) => () => <><screens.root.Root fontsLoaded /><Screen /></>;
// Earlier tests leave their night screens mounted; each test below starts with none in front.
const { nightScreens } = require('../src/ui') as typeof import('../src/ui');

test('the clock and battery follow the app\'s own light or dark, whatever the phone says', async () => {
  nightScreens.clear();
  (globalThis as any).__pbsPlatform = 'ios';
  const root = async () => {
    let tree!: ReactTestRenderer;
    await act(async () => { tree = create(<SettingsProvider><screens.root.Root fontsLoaded /></SettingsProvider>); });
    const seen = drawn(tree);
    await act(async () => tree.unmount());
    return seen;
  };
  try {
    assert.deepEqual(await root(), DARK);
    (globalThis as any).__pbsScheme = 'dark';
    assert.deepEqual(await root(), LIGHT);
    // A light phone in the small hours: the app is night, so the clock must be light.
    (globalThis as any).__pbsScheme = 'light';
    setHour(3);
    assert.deepEqual(await root(), LIGHT);
    (globalThis as any).__pbsPlatform = 'android';
    assert.deepEqual(await root(), [undefined, 'light-content']);
    (globalThis as any).__pbsPlatform = 'ios';
    setHour(14);
    // The player is night even on a light phone, and only speaks for the bar while it is the screen in front.
    const psalm = audioTracks.find(track => track.kind === 'psalms')!;
    testPlayer(psalm, null);
    const player = () => mount('listen', { ...base, journey: 'psalm-nights' }, { track: psalm.sha256 }, underRoot(screens.listen));
    let tree = await player();
    assert.deepEqual(drawn(tree), LIGHT);
    await act(async () => tree.unmount());
    assert.deepEqual(await root(), DARK, 'the player gives the bar back when it goes');
    (globalThis as any).__pbsFocused = false;
    tree = await player();
    assert.deepEqual(drawn(tree), DARK);
    await act(async () => tree.unmount());
  } finally {
    delete (globalThis as any).__pbsFocused;
    (globalThis as any).__pbsPlatform = 'web';
  }
});

test('the clock and battery are right before the app is: the spinner and a failed read in the small hours', async () => {
  nightScreens.clear();
  setHour(3);
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><screens.root.Root fontsLoaded={false} /></SettingsProvider>); });
  assert.deepEqual(host(tree, 'StatusBar').map(n => n.props.barStyle), ['light-content']);
  await act(async () => tree.unmount());
  readFails = true;
  await act(async () => { tree = create(<SettingsProvider><screens.root.Root fontsLoaded /></SettingsProvider>); });
  assert.match(strings(tree), /saved settings could not be read/);
  assert.deepEqual(host(tree, 'StatusBar').map(n => n.props.barStyle), ['light-content']);
  await act(async () => tree.unmount());
});

test('settings has help, privacy, the crisis protocol, terms and the version; a child gets no page that shows prices and no chat row', async () => {
  (globalThis as any).__pbsExpoConfig = { version: '9.8.7' };
  const opened: string[] = [];
  const openURL = (globalThis as any).__pbsOpenURL;
  (globalThis as any).__pbsOpenURL = (url: string) => { opened.push(url); };
  try {
    for (const [language, words, help, privacy, crisis, terms] of [
      ['en', en, '/support', '/privacy', '/crisis', '/terms'],
      ['es', es, '/es/soporte', '/es/privacidad', '/es/crisis', '/es/terminos'],
      ['ko', ko, '/support', '/privacy', '/crisis', '/terms'],
    ] as const) {
      opened.length = 0;
      const tree = await mount('settings', { ...base, language, journey: 'psalm-nights' });
      for (const label of [words['settings.help'], words['paid.privacy'], words['settings.crisis'], words['paid.terms']]) await press(tree, label);
      assert.deepEqual(opened, [help, privacy, crisis, terms].map(path => 'https://peacebestillapp.com' + path), language);
      assert.ok(texts(tree).includes(words['settings.version'].replace('%{version}', '9.8.7')), language);
    }
    const child = await mount('settings', { ...base, age: 'child', journey: 'psalm-nights' });
    const rows = host(child, 'Pressable').map(n => n.props['aria-label']);
    assert.ok(rows.includes(en['paid.privacy']));
    assert.ok(!rows.includes(en['settings.help']));
    assert.ok(!rows.includes(en['paid.terms']));
    assert.ok(!rows.includes(en['settings.crisis']));
    const teen = await mount('settings', { ...base, age: 'teen', journey: 'psalm-nights' });
    assert.ok(host(teen, 'Pressable').map(n => n.props['aria-label']).includes(en['settings.crisis']));
  } finally {
    delete (globalThis as any).__pbsExpoConfig;
    (globalThis as any).__pbsOpenURL = openURL;
  }
});

test('in Settings, the tap that deletes the sessions does not look like the one that keeps them', async () => {
  const tree = await mount('settings', { ...base, journey: 'psalm-nights' });
  const copy = madeForYouCopy('en');
  await press(tree, copy('settingsDelete'));
  const look = (label: string) => {
    const link = host(tree, 'Pressable').find(n => textOf(n) === label)!;
    const flat = (style: unknown) => Object.assign({}, ...[style].flat(3).filter(Boolean));
    return { border: flat(link.props.style).borderWidth ?? 0, color: flat(link.findByType('Text' as any).props.style).color };
  };
  assert.deepEqual(look(copy('deleteYes')), { border: 1.5, color: colors.light.wine });
  assert.deepEqual(look(copy('deleteNo')), { border: 0, color: colors.light.accent });
});

// Every screen a God's Word person can reach, for a language and an age band.
async function faithWalk(language: 'en' | 'es', age: 'child' | 'teen' | 'adult') {
  const person = { ...base, age, language, voice: age === 'teen' ? 'teen' : 'plain', journey: 'psalm-nights' };
  const pages: Array<[Name, object, Record<string, string>?]> = [
    ['door', { ...person, door: null, age: null, journey: undefined }], ['age', { ...person, age: null }], ['journeys', person],
    ['today', person], ['bible', person],
    ...['books', 'search', 'saved'].map(page => ['biblePage', person, { page }] as [Name, object, Record<string, string>]),
    ...['declaration', 'story', 'stories', 'plans', 'journal'].map(page => ['dailyPage', person, { page }] as [Name, object, Record<string, string>]),
    ['nights', person], ['more', person], ['settings', person], ['notFound', person],
  ];
  if (age !== 'child') pages.push(['chat', person], ['paid', person]);
  const out: Array<[string, string]> = [];
  // The front door names both doors. Canonical verses are covered by the exact-source tests:
  // the KJV uses “manifest” in John 3:21 and it must remain in the displayed verse.
  for (const [name, value, params] of pages) out.push([`${name} ${language} ${age}`, texts(await mount(name, value, params), false).join(' | ').replace(/With meditation & creating your reality|Con meditación y creando tu realidad/g, '')]);
  return out;
}

test('God\'s Word screens, in both languages and every age band, pass the shared content gate', async () => {
  for (const language of ['en', 'es'] as const) for (const age of ['child', 'teen', 'adult'] as const) {
    for (const [where, shown] of await faithWalk(language, age)) assert.deepEqual(faithContentIssues(shown), [], where);
  }
});

test('the God\'s Word gate fails a screen when a banned word reaches its data', async () => {
  const purpose = en['journey.psalmNights.purpose'];
  i18n.store({ en: { 'journey.psalmNights.purpose': `${purpose}, to manifest rest` } });
  try {
    const failures = (await faithWalk('en', 'adult')).filter(([, shown]) => faithContentIssues(shown).length);
    assert.deepEqual(failures.map(([where]) => where), ['journeys en adult']);
  } finally { i18n.store({ en: { 'journey.psalmNights.purpose': purpose } }); }
});

test('Spanish screens show no English: no rendered text is an English string that has a Spanish one', async () => {
  // Names that stay as they are in Spanish: the app, the journeys, the language picker's own names.
  const sameInBoth = new Set(['Peace Be Still', 'Hush Harbor', 'Mi Refugio', 'Biblia y Chat en Español', 'Morning Word', 'Young Faith', 'Imagination Nights', 'Chat', 'English', 'Español', 'Español (Mi Refugio)', 'Reina-Valera 1909', 'King James Version',
    // Each language picker name is written in its own script on every screen (한국어, 简体中文, 繁體中文).
    ...Object.entries(en).filter(([key]) => key.startsWith('language.')).map(([, name]) => String(name))]);
  const english = new Set(Object.values(en).flatMap(v => typeof v === 'string' ? [v] : Object.values(v as object) as string[]).filter(v => !sameInBoth.has(v)));
  const people = [
    { ...base, language: 'es', journey: 'psalm-nights' }, { ...base, language: 'es', door: 'mindset', journey: 'imagination-nights' },
    { ...base, language: 'en', journey: 'mi-refugio', voice: 'spanish' },
  ];
  const leaks: string[] = [];
  for (const person of people) {
    const pages: Name[] = person.language === 'es' ? ['door', 'age', 'journeys', 'today', 'chat', 'bible', 'nights', 'more', 'settings', 'paid', 'notFound'] : ['today', 'chat', 'bible', 'nights', 'more', 'paid'];
    for (const name of pages) {
      const tree = await mount(name, name === 'door' || name === 'age' ? { ...person, door: null, age: null, journey: undefined } : person);
      for (const text of texts(tree)) if (english.has(text) || english.has(text.replace(/\s+›$/, ''))) leaks.push(`${name} (${person.journey}): ${text}`);
    }
  }
  assert.deepEqual(leaks, []);
});

// Every word a screen uses to offer a plan. Her ruling 24 Dec 2026: a teen sees what an adult sees; a child sees none.
// One exception, her yes 28 Dec 2026: chat memory is for ages 18 and over, so no teen is offered it.
const PLAN_OFFERS = ['declaration.topicsPaid', 'story.pastPaid', 'plan.paidNote', 'plan.longer', 'paid.offer.cta.faith', 'paid.offer.cta.mindset',
  'listen.everyNight', 'listen.paidDownload', 'shorts.upgradeCta', 'shorts.upgradeBody', 'shorts.lockedLabel', 'madeForYou.plans', 'madeForYou.locked',
  'memory.intro.free', 'chat.free.makePrivate', 'chat.limit.upgradeNoPrice'] as const;

test('A teen\'s screens in English and Spanish carry the same plan offers and prices as an adult\'s; a child\'s carry none', async t => {
  offerMadeForYou(t);
  for (const [language, words] of [['en', en], ['es', es]] as const) {
    const teen = { ...base, language, age: 'teen', voice: 'plain', journey: 'psalm-nights' };
    const offered = async (name: Name, person: object, params: Record<string, string>) => {
      const tree = await mount(name, person, params);
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      try {
        const shown = strings(tree);
        return { keys: PLAN_OFFERS.filter(key => shown.includes(words[key].replace(/ ›$/, ''))), prices: shown.match(/\$\s?\d[\d.,]*/g) ?? [] };
      } finally { await act(async () => tree.unmount()); }
    };
    const pages: Array<[Name, Record<string, string>, (typeof PLAN_OFFERS)[number]?]> = [
      ['dailyPage', { page: 'declaration' }, 'declaration.topicsPaid'], ['dailyPage', { page: 'story' }, 'story.pastPaid'],
      ['dailyPage', { page: 'stories' }, 'story.pastPaid'], ['dailyPage', { page: 'plans' }, 'plan.paidNote'], ['madeForYou', {}, 'madeForYou.plans'],
      ['settings', {}], ['today', {}], ['nights', {}], ['chat', {}], ['more', {}], ['chatMemory', {}],
    ];
    for (const [name, params, must] of pages) {
      const say = `${language} ${name} ${params.page ?? ''}`;
      const grown = await offered(name, { ...teen, age: 'adult' }, params);
      if (must) assert.ok(grown.keys.includes(must), `${say}: the adult control offers ${must}, got ${grown.keys}`);
      const young = await offered(name, teen, params);
      assert.ok(!young.keys.includes('memory.intro.free'), `${say}: a teen is never offered chat memory`);
      assert.deepEqual(young, { ...grown, keys: grown.keys.filter(key => key !== 'memory.intro.free') }, `${say}: a teen is offered what an adult is`);
      if (name !== 'chat' && name !== 'chatMemory') {
        const child = await offered(name, { ...teen, age: 'child' }, params);
        assert.deepEqual(child, { keys: [], prices: [] }, `${say}: a child`);
      }
    }
  }
});

test('Story Shorts: a locked Short gives a teen the same plan button and label as an adult; a child is told what is free', async () => {
  const items = [0, 1, 2, 3, 4].map(n => ({ id: `short-${n}`, storyId: `story-${n}`, posterId: `short-${n}`, title: `Short ${n}`, lang: 'en' }));
  const Shorts = require('../app/shorts/[id]').default;
  for (const age of ['teen', 'adult', 'child'] as const) {
    await (globalThis as any).__pbsStorage.setItem('peace-be-still-story-shorts-manifest', JSON.stringify({ at: Date.now(), manifest: { version: 1, items } }));
    const tree = await mount('notFound', { ...base, age, journey: 'psalm-nights' }, { id: 'short-4' }, Shorts);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      const list = host(tree, 'FlatList')[0];
      assert.ok(list, strings(tree));
      let slide!: ReactTestRenderer;
      await act(async () => { slide = create(<SettingsProvider><PurchasesProvider>{list.props.renderItem({ item: list.props.data[4], index: 4 })}</PurchasesProvider></SettingsProvider>); });
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      try {
        const shown = strings(slide);
        if (age === 'child') {
          assert.ok(shown.includes(en['free.shorts'].replace('%{count}', '3')) && shown.includes(en['free.locked']), shown);
          assert.ok(!shown.includes(en['shorts.upgradeCta']) && !shown.includes(en['shorts.lockedLabel']) && !/\$\d/.test(shown), shown);
        } else {
          assert.ok(shown.includes(en['shorts.upgradeCta']) && shown.includes(en['shorts.lockedLabel']), `${age}: ${shown}`);
          assert.ok(host(slide, 'Pressable').some(n => textOf(n).includes(en['shorts.upgradeCta'])), age);
        }
      } finally { await act(async () => slide.unmount()); }
    } finally { await act(async () => tree.unmount()); }
  }
  await (globalThis as any).__pbsStorage.removeItem('peace-be-still-story-shorts-manifest');
});

test('Short covers on Today: a teen hears the same plan label as an adult; a child hears what is free', async () => {
  const items = [0, 1, 2, 3, 4].map(n => ({ id: `short-${n}`, storyId: `story-${n}`, posterId: `short-${n}`, title: `Short ${n}`, lang: 'en' }));
  const { ShortsRow } = require('../src/shorts/ShortsRow');
  for (const age of ['teen', 'adult', 'child'] as const) {
    await (globalThis as any).__pbsStorage.setItem('peace-be-still-story-shorts-manifest', JSON.stringify({ at: Date.now(), manifest: { version: 1, items } }));
    const tree = await mount('notFound', { ...base, age, journey: 'psalm-nights' }, {}, () => <ShortsRow />);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      const labels = host(tree, 'Pressable').map(n => String(n.props.accessibilityLabel ?? '')).join(' | ');
      assert.ok(labels.includes(en[age === 'child' ? 'free.locked' : 'shorts.lockedLabel']), `${age}: ${labels}`);
      assert.ok(!labels.includes(en[age === 'child' ? 'shorts.lockedLabel' : 'free.locked']), `${age}: ${labels}`);
    } finally { await act(async () => tree.unmount()); }
  }
  await (globalThis as any).__pbsStorage.removeItem('peace-be-still-story-shorts-manifest');
});

test('A locked Made for you session tells a teen what it tells an adult: a subscription includes it', async t => {
  offerMadeForYou(t);
  for (const age of ['teen', 'adult'] as const) {
    const player = testPlayer(audioTracks[0], null);
    const tree = await mount('listen', { ...base, age, journey: 'psalm-nights' }, { track: 'made-for-you-preview-session' });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      const shown = strings(tree);
      assert.ok(shown.includes(en['madeForYou.locked']), `${age}: ${shown}`);
    } finally { await act(async () => tree.unmount()); await player.dispose(); }
  }
});

const flatStyle = (style: unknown): Record<string, number | string | undefined> => Array.isArray(style) ? Object.assign({}, ...style.map(flatStyle)) : style && typeof style === 'object' ? style as Record<string, number> : {};
test('Korean and Chinese screens never show English silently: English audio and stories say so, the grief lines are hidden, and Nights lists the real nights', async () => {
  const files: Record<string, Record<string, unknown>> = { ko, 'zh-Hans': require('../src/i18n/zh-Hans.json'), 'zh-Hant': require('../src/i18n/zh-Hant.json') };
  // Names that are English in every language (the app, the journeys, stores); a reference ("Psalm 23") is two words.
  const names = /Peace Be Still|Hush Harbor|Mi Refugio|Imagination Nights|Morning Word|Young Faith|Línea de la Vida|App Store|Google Play|Español \(Mi Refugio\)|English|Español/g;
  const englishRun = /[A-Za-z]{2,}(?:[\s'’,.:;!?-]+[A-Za-z]{2,}){2,}/;
  const leaks: string[] = [];
  for (const language of ['ko', 'zh-Hans', 'zh-Hant'] as const) {
    const said = [files[language]['content.audioInEnglish'], files[language]['content.storyInEnglish']] as string[];
    const people = [{ ...base, language, journey: 'psalm-nights' }, { ...base, language, voice: 'church', journey: 'hush-harbor' }, { ...base, language, door: 'mindset', journey: 'imagination-nights' }];
    for (const person of people) {
      const pages: Array<[Name, Record<string, string>]> = person.door === 'mindset' ? [['today', {}], ['nights', {}]] : [['today', {}], ['nights', {}], ['grief', {}], ['dailyPage', { page: 'story' }]];
      for (const [name, params] of pages) {
        const tree = await mount(name, person, params);
        const shown = texts(tree);
        // No letter-spacing on Korean or Chinese letters: a label's tracking spreads "새벽 말씀" apart (#157 review).
        for (const node of tree.root.findAll(n => (n.type as unknown) === 'Text')) {
          const own = node.children.filter(x => typeof x === 'string').join('');
          if (/[\p{Script=Han}\p{Script=Hangul}]/u.test(own) && Number(flatStyle(node.props.style).letterSpacing ?? 0) > 0) leaks.push(`${language} ${name}: letter-spaced "${own}"`);
        }
        const english = shown.filter(text => englishRun.test(text.replace(names, ' ')));
        if (english.length && !said.some(note => shown.includes(note))) leaks.push(`${language} ${person.journey} ${name}: ${english.slice(0, 2).join(' / ')}`);
        // The quiet lines are written in English and Spanish only: the verse shows alone (a note about the English audio below never excuses them).
        if (name === 'grief') for (const line of momentLines('grief', 'en')) assert.ok(!shown.includes(line.text), `${language} grief shows English: ${line.text}`);
        if (name === 'today' && person.door !== 'mindset') assert.ok(shown.includes(said[1]), `${language} Today says the story is in English`);
        if (name === 'nights') {
          // The shelves list the English audio the library has (never "audio is not ready" on every shelf).
          const empty = shown.filter(text => text === files[language]['listen.emptyShelf']).length;
          assert.ok(empty < 2, `${language} ${person.journey} nights: ${empty} empty shelves`);
          assert.ok(shown.includes(said[0]), `${language} nights says the audio is in English`);
        }
      }
    }
    // The paid lane and Today sell English audio and stories as English.
    for (const key of ['paid.nights', 'paid.stories', 'today.tonight.faith', 'today.tonight.mindset']) assert.match(String(files[language][key]), /영어|英语|英語|英文/, `${language} ${key}`);
  }
  assert.deepEqual(leaks, []);
  // The declaration card says the day's prayer once, in every language: on Korean and Chinese the prayer is the
  // card's line (no written declaration), so it is not printed again under the verse (#162 review).
  for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    const prayer = String((language === 'en' ? en : language === 'es' ? require('../src/i18n/es.json') : language === 'ko' ? ko : files[language])['daily.prayer']);
    const card = texts(await mount('dailyPage', { ...base, language, journey: 'psalm-nights' }, { page: 'declaration' }));
    assert.equal(card.filter(text => text === prayer).length, 1, `${language}: the prayer is shown ${card.filter(text => text === prayer).length} times`);
    assert.ok(card.length > 4, `${language}: declaration card read`);
    if (language === 'en' || language === 'es') continue;
    // And it is called a prayer, on the page and on Today, never a declaration.
    const own = (language === 'ko' ? ko : files[language]) as Record<string, string>;
    assert.ok(card.includes(own['daily.title.prayer']) && !card.includes(own['daily.title.declaration']), `${language}: page title`);
    const today = texts(await mount('today', { ...base, language, journey: 'psalm-nights' })).join(' | ');
    assert.ok(today.includes(own['daily.title.prayer']) && today.includes(own['daily.openPrayer']), `${language}: Today card`);
    assert.ok(!today.includes(own['today.declaration.label']) && !today.includes(own['daily.openDeclaration']), `${language}: Today card`);
  }
  // Psalm Nights on a Korean phone: the shelf holds the English Psalms, and a row opens the player.
  const korean = await mount('nights', { ...base, language: 'ko', journey: 'psalm-nights' });
  const count = audioTracks.filter(track => shelfOf(track) === 'psalms' && track.lang === 'en').length;
  assert.ok(count > 0);
  assert.ok(strings(korean).includes(i18n.t('listen.whisperedNights', { locale: 'ko', count })), strings(korean).slice(0, 300));
  // A paid topic of declarations lists each one's verse, never the English line.
  const word = await asPaid(() => mount('dailyPage', { ...base, language: 'ko', journey: 'psalm-nights' }, { page: 'declaration' }));
  try {
    await press(word, ko['declaration.topic.workMoney']);
    assert.ok(strings(word).includes(ko['daily.prayerTopicsHint']) && !strings(word).includes(ko['declaration.topicsHint']), 'the topics pick the verse');
    // The share card is signed as a prayer too.
    await press(word, ko['share.title']);
    const signed = host(word, 'SvgText').map(node => node.children.join(''));
    assert.ok(signed.some(words => words.includes(ko['daily.title.prayer'])) && !signed.some(words => words.includes(ko['daily.title.declaration'])), signed.join(' | '));
    const inTopic = byTopic('ko', 'work-money');
    assert.ok(inTopic.length > 0);
    for (const item of inTopic) assert.ok(!strings(word).includes(item.text), item.id);
  } finally { await closePaid(word); }
});

test('the Mindset door never shows the dawn accent (dark mode); God\'s Word does, on night tiles only', async () => {
  (globalThis as any).__pbsScheme = 'dark';
  const dawnIn = (tree: ReactTestRenderer) => tree.root.findAll(n => typeof n.type === 'string' && JSON.stringify(n.props, (k, v) => k === 'children' ? undefined : v).includes('#E0A33E')).length;
  const mindset = { ...base, door: 'mindset', journey: 'imagination-nights' };
  for (const name of ['journeys', 'today', 'nights', 'more', 'settings'] as const) assert.equal(dawnIn(await mount(name, mindset)), 0, name);
  assert.ok(dawnIn(await mount('journeys', { ...base, journey: 'psalm-nights' })) > 0);
});

test('a Bible verse link scrolls the expanded verse into view once its row is laid out', async () => {
  for (const journey of ['psalm-nights', 'mi-refugio'] as const) {
    calls = [];
    const tree = await mount('biblePage', { ...base, journey }, { page: 'chapter', book: 'PSA', chapter: '119', verse: '105' });
    const verses = host(tree, 'Text').filter(node => node.props.testID === 'scripture-text');
    const target = verses.find(node => node.props.accessibilityState.expanded);
    assert.equal(target, verses[104]);
    assert.ok(target);
    const row = around(target);
    const measured = verses.filter(node => around(node).props.onLayout);
    assert.equal(measured.length, 1);
    assert.equal(measured[0], target);
    assert.deepEqual(calls, []);
    const event = { nativeEvent: { layout: { x: 20, y: 6100, width: 350, height: 100 } } };
    await act(async () => row.props.onLayout(event));
    assert.deepEqual(calls, [['scrollTo', { y: 6088, animated: false }]]);
    // A highlight or a font change can lay out the row again after the reader has moved on.
    await act(async () => row.props.onLayout(event));
    assert.equal(calls.length, 1);
  }
});

test("a psalm's heading is its own small line in the reader, and stays off its share card", async () => {
  for (const [journey, heading, opening, copy] of [['psalm-nights', 'A Psalm of David, when he fled from Absalom his son.', 'LORD, how are they increased', en], ['mi-refugio', 'Salmo de David, cuando huía', '¡OH Jehová', es]] as const) {
    const tree = await mount('biblePage', { ...base, journey }, { page: 'chapter', book: 'PSA', chapter: '3', verse: '1' });
    const headings = host(tree, 'Text').filter(node => node.props.testID === 'psalm-title');
    assert.equal(headings.length, 1, 'one heading, at verse 1');
    assert.ok(textOf(headings[0]).startsWith(heading), textOf(headings[0]));
    assert.match(textOf(headings[0]), /\n$/, 'on its own line');
    assert.equal(headings[0].props.style.fontSize, 13, 'small');
    const first = host(tree, 'Text').find(node => node.props.testID === 'scripture-text')!;
    assert.ok(textOf(first).replace(/\s+/g, ' ').includes(`1 ${opening}`), textOf(first));
    await press(tree, copy['share.title']);
    const card = host(tree, 'SvgText').map(node => node.children.join('')).join(' ');
    assert.ok(card.includes(opening.split(' ')[0]), card);
    assert.doesNotMatch(card, /Psalm of David|Salmo de David|Absal/);
  }
});

for (const locale of ['en', 'es'] as const) {
  const person = { ...base, journey: locale === 'es' ? 'mi-refugio' : 'psalm-nights' };
  const copy = locale === 'es' ? es : en;
  test(`Bible ${locale}: John 3:16 from the source, chapter picker, search and saved marks`, async () => {
    const data = gunzipSync(readFileSync(`../content/bible/${locale === 'es' ? 'rv1909' : 'kjv'}_vpl.txt.gz`)).toString();
    const verse = data.match(/^JOH 3:16 (.*)$/m)![1].trim();
    const shownVerse = displayRuns(verse).map(run => run.text).join('');
    const chapter = await mount('bible', person);
    const verseNode = host(chapter, 'Text').find(node => node.props.accessibilityRole === 'button' && textOf(node).replace(/\s+/g, ' ').includes(shownVerse));
    assert.ok(verseNode, 'John 3:16 is present as stored and selectable');
    assert.equal(host(chapter, 'Text').some(node => node.props.style?.fontStyle === 'italic'), locale === 'en');
    assertRowWraps(chapter, copy['reader.previous'], copy['reader.next']);
    await press(chapter, copy['reader.next']);
    assert.deepEqual(calls.at(-1), ['push', { pathname: '/bible/[page]', params: { page: 'chapter', book: 'JOH', chapter: 4, verse: undefined } }]);
    await press(chapter, copy['reader.previous']);
    assert.equal((calls.at(-1)?.[1] as { params: { chapter: number } }).params.chapter, 2);
    assert.equal(verseNode.props.accessibilityState.selected, false);
    await act(async () => verseNode.props.onPress());
    assert.equal(verseNode.props.accessibilityState.selected, true);
    assert.equal(verseNode.props['aria-expanded'], true);
    await act(async () => verseNode.props.onPress());
    assert.deepEqual(verseNode.props.accessibilityState, { expanded: false, selected: false });
    await act(async () => verseNode.props.onPress());
    const linked = await mount('biblePage', person, { page: 'chapter', book: 'JHN', chapter: '3', verse: '16' });
    assert.ok(host(linked, 'Text').some(node => node.props.accessibilityState?.selected && textOf(node).replace(/\s+/g, ' ').includes(shownVerse)));
    await press(chapter, copy['reader.save']);
    await press(chapter, copy['reader.highlight']);
    assert.ok(local.get('pbs-bible-marks')?.includes('"highlight":true'));
    await press(chapter, copy['share.title']);
    assert.ok(host(chapter, 'SvgText').some(node => node.children.join('') === `${locale === 'es' ? 'Juan' : 'John'} 3:16 · ${locale === 'es' ? 'RV1909' : 'KJV'}`));
    const savedPage = await mount('biblePage', person, { page: 'saved' });
    assert.match(strings(savedPage), /3:16/);
    await press(savedPage, copy['reader.unhighlight']);
    await press(savedPage, copy['reader.unsave']);
    assert.ok(strings(savedPage).includes(copy['reader.emptySaved']));
    const books = await mount('biblePage', person, { page: 'books' });
    await press(books, copy['reader.chooseBook']);
    await press(books, locale === 'es' ? /^Salmos$/ : /^Psalms$/);
    await press(books, /^150$/);
    assert.equal((calls.at(-1)?.[1] as { params: { chapter: number } }).params.chapter, 150);
    const endOfJohn = await mount('biblePage', person, { page: 'chapter', book: 'JOH', chapter: '21' });
    await press(endOfJohn, copy['reader.next']);
    const next = (calls.at(-1)?.[1] as { params: { book: string; chapter: number } }).params;
    assert.equal(next.book, 'ACT');
    assert.equal(next.chapter, 1);
    const startOfActs = await mount('biblePage', person, { page: 'chapter', book: next.book, chapter: '1' });
    await press(startOfActs, copy['reader.previous']);
    const previous = (calls.at(-1)?.[1] as { params: { book: string; chapter: number } }).params;
    assert.equal(previous.book, 'JOH');
    assert.equal(previous.chapter, 21);
    const search = await mount('biblePage', person, { page: 'search' });
    const query = locale === 'es' ? 'corazon' : 'loved world begotten';
    await type(search, query);
    await press(search, copy['reader.search']);
    assert.match(strings(search), locale === 'es' ? /corazón/i : /John 3:16/);
  });

  const source = () => gunzipSync(readFileSync(`../content/bible/${locale === 'es' ? 'rv1909' : 'kjv'}_vpl.txt.gz`)).toString();
  /** The stored text of a reference (one verse or a run), as the reader shows it. */
  const stored = (data: string, ref: string) => {
    const r = parseReference(ref)!;
    const lines: string[] = [];
    for (let v = r.verse!; v <= (r.endVerse ?? r.verse!); v++) {
      const prefix = `${r.book} ${r.chapter}:${v} `;
      lines.push(displayRuns(data.split('\n').find(line => line.startsWith(prefix))!.slice(prefix.length).trim()).map(run => run.text).join(''));
    }
    return lines.join(' ').replace(/\s+/g, ' ').trim();
  };
  // The words exactly as drawn: every string inside the scripture text, in order, nothing added between runs.
  const leaves = (node: ReactTestInstance | string): string => typeof node === 'string' ? node : node.children.map(leaves).join('');
  const shown = (tree: ReactTestRenderer) => host(tree, 'Text').filter(node => node.props.testID === 'scripture-text').map(node => leaves(node).replace(/\s+/g, ' ').trim());
  const renderDaily = (page: DailyPage, date: Date, value: object = person, storyId?: string) => mount('dailyPage', value, {}, () =>
    <Daily page={page} now={date} id={storyId} back={() => {}} read={() => {}}
      upgrade={() => calls.push(['push', '/paid'])} open={(next: DailyPage, id?: string) => calls.push(['open', [next, id]])} />);

  test(`Daily ${locale}: story art shows its look's approved painting (Hush Harbor hh- only, Mi Refugio mr- only, the plain telling mr- then hh-; the bare id never shows) (4:3, rounded, alt = title); a miss, a 404 or no network shows the story exactly as before`, async () => {
    const now = new Date();
    const story = storyFor(shelf(tellingFor(locale, person.journey as JourneyId), 'adult'), now)!;
    // Her rulings 21 Nov 2026: Hush Harbor is Black-cast only, Mi Refugio Hispanic-cast only, and the plain
    // telling shows the Hispanic-cast painting (the Black-cast one only when that story has no mr- painting).
    for (const s of shelf('hush-harbor', 'adult')) assert.deepEqual(artIds(s), [`hh-${s.id}`]);
    for (const s of shelf('mi-refugio', 'adult')) assert.deepEqual(artIds(s), [`mr-${s.id}`]);
    for (const s of shelf('plain', 'adult')) assert.deepEqual(artIds(s), [`mr-${s.id}`, `hh-${s.id}`]);
    const id = `mr-${story.id}`; // Spanish readers read Mi Refugio; the test person reads the plain telling: both show mr-
    const other = `hh-${story.id}`;
    assert.equal(story.telling, locale === 'es' ? 'mi-refugio' : 'plain');
    const art = (tree: ReactTestRenderer) => host(tree, 'ExpoImage');
    const fresh = async (mode: typeof artMode, ids: string[]) => {
      artMode = mode; artManifest = { version: 7, ids }; local.delete(ART_MANIFEST_KEY); artFetches.length = 0;
      const page = await renderDaily('story', now);
      await act(async () => { await new Promise(r => setTimeout(r, 0)); });
      return page;
    };
    // Approved: the header image, from the Worker, versioned, cached on disk.
    let page = await fresh('ok', [other, id, 'some-other-story']);
    assert.equal(art(page).length, 1);
    const img = art(page)[0].props;
    assert.equal(img.source.uri, `${ART_BASE}/${id}.webp?v=7`);
    assert.equal(img.cachePolicy, 'disk');
    assert.equal(img.accessibilityLabel, story.title);
    assert.equal(img.style.aspectRatio, 4 / 3);
    assert.ok(img.style.borderRadius > 0);
    // A listed image that fails to load (gone from R2, offline before it was kept): hidden, never an empty 4:3 box.
    await act(async () => art(page)[0].props.onError({ error: 'HTTP 404' }));
    assert.equal(art(page).length, 0);
    assert.ok(strings(page).includes(story.title));
    // Not in the manifest: no image element, so the image is never requested; the story still reads.
    for (const [mode, ids] of [['ok', ['some-other-story']], ['404', [id]], ['down', [id]], ['ok', locale === 'es' ? [story.id, other] : [story.id, `pl-${story.id}`]]] as const) {
      page = await fresh(mode, [...ids]);
      assert.equal(art(page).length, 0, mode);
      assert.ok(strings(page).includes(story.title), mode);
      assert.ok(artFetches.every(u => u.endsWith('/manifest.json')), mode);
    }
    // A plain story with no approved mr- painting falls back to the Black-cast one; Mi Refugio never does.
    page = await fresh('ok', [other]);
    assert.deepEqual(art(page).map(node => node.props.source.uri), locale === 'es' ? [] : [`${ART_BASE}/${other}.webp?v=7`]);
    // Offline after a good day: the kept manifest still shows the picture (expo-image serves it from disk).
    artMode = 'ok'; artManifest = { version: 8, ids: [id] }; local.delete(ART_MANIFEST_KEY);
    await renderDaily('story', now); await act(async () => { await new Promise(r => setTimeout(r, 0)); });
    artMode = 'down'; artFetches.length = 0;
    page = await renderDaily('story', now); await act(async () => { await new Promise(r => setTimeout(r, 0)); });
    assert.equal(art(page).length, 1);
    assert.equal(artFetches.length, 0); // asked at most once a day
    artMode = 'ok'; artManifest = { version: 0, ids: [] }; local.delete(ART_MANIFEST_KEY);
  });

  test(`Daily ${locale}: today's story is a passed library story in every build, read from its own telling`, async () => {
    const now = new Date();
    const data = source();
    const shelfNow = shelf(tellingFor(locale, person.journey as JourneyId), 'adult');
    assert.ok(shelfNow.length >= 60);
    const story = storyFor(shelfNow, now)!;
    assert.equal(story.lang, locale);
    const today = await mount('today', person);
    assert.ok(strings(today).includes(story.title));
    assert.ok(!/draft|borrador/i.test(strings(today)));
    await press(today, copy['daily.openStory']);
    assert.deepEqual(calls.at(-1), ['push', { pathname: '/today/[page]', params: { page: 'story' } }]);
    // Seven days in a row: seven different stories, each one's scripture exactly the stored text, each labelled.
    const seen = new Set<string>();
    let broken = 0;
    for (let day = 0; day < 7; day++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day);
      const expected = storyFor(shelfNow, date)!;
      seen.add(expected.id);
      const page = await renderDaily('story', date);
      const text = strings(page);
      assert.ok(text.includes(expected.title) && text.includes(copy['story.ai']), expected.id);
      // The story starts at once: the review line is the last thing on the page's story, not the first.
      const words = texts(page), line = words.indexOf(copy['story.ai']);
      const last = expected.blocks.filter(b => b.type === 'retelling').at(-1) as { text: string };
      assert.ok(line > words.indexOf(last.text) && words.indexOf(last.text) >= 0, `${expected.id}: the AI line must follow the story`);
      // Retold paragraphs are named once a story, however many runs of them scripture breaks up.
      assert.equal(texts(page).filter(words => words === copy['daily.retelling']).length, 1, expected.id);
      if (expected.blocks.filter((b, i) => b.type === 'retelling' && expected.blocks[i - 1]?.type !== 'retelling').length > 1) broken++;
      const scripture = expected.blocks.filter(block => block.type === 'scripture');
      assert.deepEqual(shown(page), scripture.map(block => stored(data, block.ref)), expected.id);
      assert.deepEqual(faithContentIssues(texts(page, false).join(' | ')), [], expected.id);
    }
    assert.equal(seen.size, 7);
    assert.ok(broken > 0, 'no story in the week had two runs, so the once-only check proved nothing');
    // The free lane reads today's story only: the archive and a past story's link lead to the paid lane.
    const free = await renderDaily('story', now);
    await press(free, copy['story.pastPaid']);
    assert.deepEqual(calls.at(-1), ['push', '/paid']);
    const archive = await renderDaily('stories', now);
    assert.ok(!pastStories(shelfNow, now).some(({ story: item }) => strings(archive).includes(item.title)));
    assert.ok(strings(archive).includes(copy['story.pastPaid']));
    const yesterday = pastStories(shelfNow, now)[0].story;
    const deepLink = await renderDaily('story', now, person, yesterday.id);
    assert.ok(strings(deepLink).includes(story.title) && !strings(deepLink).includes(yesterday.title));
  });

  test(`Daily ${locale}: a written declaration is never renamed a prayer`, async () => {
    const today = await mount('today', person);
    assert.ok(strings(today).includes(copy['today.declaration.label']) && strings(today).includes(copy['daily.openDeclaration']));
    assert.ok(!strings(today).includes(copy['daily.title.prayer']));
  });

  test(`Daily ${locale}: the free declaration is the day's line with its stored verse; topics and longer plans lead to the paid lane`, async () => {
    const now = new Date();
    const data = source();
    for (let day = 0; day < 3; day++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day);
      const row = dailyDeclaration(locale, date);
      const screen = await renderDaily('declaration', date);
      assert.ok(strings(screen).includes(row.text));
      assert.deepEqual(shown(screen), [stored(data, row.ref)]);
      assert.ok(strings(screen).includes(formatReference(parseReference(row.ref)!, locale)));
      assert.ok(strings(screen).includes(copy['daily.prayer']));
      assert.equal(radios(screen).length, 0);
    }
    const today = await mount('today', person);
    assert.ok(shown(today).includes(stored(data, dailyDeclaration(locale, now).ref)));
    const word = await mount('dailyPage', person, { page: 'declaration' });
    await press(word, copy['declaration.topicsPaid']);
    assert.deepEqual(calls.at(-1), ['push', '/paid']);
    if (!strings(word).includes(copy['daily.done'])) await press(word, copy['daily.said']);
    assert.ok(strings(word).includes(copy['daily.done']));
    await press(word, copy['share.title']);
    assert.ok(host(word, 'SvgText').some(node => node.children.join('') === copy['share.brand']));
    // A known PNG stands in for the platform rasterizer. The real component must request capture
    // and render the resulting image, with its download action, before it can be shared.
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=';
    (globalThis as any).__pbsCapture = (callback: (data: string) => void) => callback(png);
    await press(word, copy['share.render']);
    assert.equal(host(word, 'Image')[0].props.source.uri, `data:image/png;base64,${png}`);
    assert.ok(strings(word).includes(copy['share.download']));
    const mindset = await mount('dailyPage', { ...person, door: 'mindset', journey: 'imagination-nights', language: locale }, { page: 'declaration' });
    assert.equal(shown(mindset).length, 0);
    assert.ok(!strings(mindset).includes(copy['daily.prayer']));
    assert.ok(mindsetDeclarations.some(item => strings(mindset).includes(copy[item.line])));
    const plansPage = await mount('dailyPage', person, { page: 'plans' });
    const basic = plans.filter(plan => !plan.paid);
    for (const plan of basic) assert.ok(strings(plansPage).includes(copy[plan.title]));
    await press(plansPage, copy[locale === 'es' ? 'daily.plan.courage' : 'daily.plan.rest']);
    assert.equal(host(plansPage, 'Pressable').filter(node => textOf(node) === copy['daily.plan.complete']).length, 7);
    await press(plansPage, copy['daily.plan.complete']);
    assert.ok(strings(plansPage).includes(copy['daily.done']));
    const longer = await mount('dailyPage', person, { page: 'plans' });
    await press(longer, copy['plan.heavy.title']);
    assert.deepEqual(calls.at(-1), ['push', '/paid']);
    assert.ok(!strings(longer).includes(copy['daily.plan.day'].replace('%{day}', '30')));
    const journal = await mount('dailyPage', person, { page: 'journal' });
    const entry = `Test note ${locale}`;
    await type(journal, entry);
    await press(journal, copy['daily.saveNote']);
    assert.equal(JSON.parse(local.get('pbs-daily')!).journal[dayKey(now)], entry);
    const reopened = await mount('dailyPage', person, { page: 'journal' });
    assert.equal(host(reopened, 'TextInput')[0].props.value, entry);
    const completed = await mount('today', person);
    assert.ok(strings(completed).includes(copy['today.week'].one.replace('%{count}', '1')));
  });

  test(`Paid ${locale}: every past story, longer plans and declaration topics open once the store says paid`, async () => {
    const now = new Date();
    const data = source();
    const shelfNow = shelf(tellingFor(locale, person.journey as JourneyId), 'adult');
    const past = pastStories(shelfNow, now);
    assert.equal(past.length, shelfNow.length - 1);
    assert.equal(new Set([storyFor(shelfNow, now)!.id, ...past.map(item => item.story.id)]).size, shelfNow.length);
    const archive = await asPaid(() => renderDaily('stories', now));
    try {
      for (const { story } of past) assert.ok(strings(archive).includes(story.title), story.id);
      await press(archive, past[3].story.title);
      assert.deepEqual(calls.at(-1), ['open', ['story', past[3].story.id]]);
    } finally { await closePaid(archive); }
    const old = await asPaid(() => renderDaily('story', now, person, past[3].story.id));
    try {
      assert.ok(strings(old).includes(past[3].story.title));
      assert.deepEqual(shown(old), past[3].story.blocks.filter(block => block.type === 'scripture').map(block => stored(data, block.ref)));
    } finally { await closePaid(old); }

    const plansPage = await asPaid(() => mount('dailyPage', person, { page: 'plans' }));
    try {
      await press(plansPage, copy['plan.heavy.title']);
      const heavy = plans.find(plan => plan.id === 'heavy-30')!;
      assert.equal(host(plansPage, 'Pressable').filter(node => textOf(node) === copy['daily.plan.complete']).length, heavy.readings.length);
      assert.ok(strings(plansPage).includes(formatReference(parseReference('Revelation 21:1-7')!, locale)));
    } finally { await closePaid(plansPage); }

    const linked = await asPaid(() => mount('dailyPage', person, { page: 'plans', id: 'heavy-30' }));
    try { assert.equal(host(linked, 'Pressable').filter(node => textOf(node) === copy['daily.plan.complete']).length, 30); } finally { await closePaid(linked); }
    const lockedLink = await mount('dailyPage', person, { page: 'plans', id: 'heavy-30' });
    // Free, the same link shows the plan list with the paid note, never the plan's days.
    assert.equal(host(lockedLink, 'Pressable').filter(node => textOf(node) === copy['daily.plan.complete']).length, 0);
    assert.ok(strings(lockedLink).includes(copy['plan.paidNote']));
    const word = await asPaid(() => mount('dailyPage', person, { page: 'declaration' }));
    try {
      assert.equal(radios(word).length, topics.length + 1);
      await press(word, copy['declaration.topic.workMoney']);
      assert.equal(JSON.parse(local.get('pbs-daily')!).topic, 'work-money');
      const inTopic = byTopic(locale, 'work-money');
      const chosen = dailyDeclaration(locale, now, 'work-money');
      assert.ok(inTopic.some(item => item.id === chosen.id));
      for (const item of inTopic) assert.ok(strings(word).includes(item.text), item.id);
      assert.ok(shown(word).includes(stored(data, chosen.ref)));
      await press(word, copy['declaration.anyTopic']);
      assert.equal(JSON.parse(local.get('pbs-daily')!).topic, undefined);
    } finally { await closePaid(word); }

    const mindset = { ...person, door: 'mindset', journey: 'imagination-nights', language: locale };
    const scene = await asPaid(() => mount('dailyPage', mindset, { page: 'declaration' }));
    try {
      assert.equal(radios(scene).length, mindsetTopics.length + 1);
      await press(scene, copy['declaration.topic.work']);
      for (const item of mindsetDeclarations.filter(row => row.topic === 'work')) assert.ok(strings(scene).includes(copy[item.line]));
      assert.equal(shown(scene).length, 0);
      await press(scene, copy['declaration.anyTopic']);
    } finally { await closePaid(scene); }
    // The Mindset door never reaches stories or reading plans, paid or not.
    for (const page of ['story', 'stories', 'plans']) {
      const tree = await asPaid(() => mount('dailyPage', mindset, { page }));
      try { assert.deepEqual(host(tree, 'Redirect')[0]?.props.href, '/today'); } finally { await closePaid(tree); }
    }
  });
}

function testPlayer(track: Track, baseUrl: string | null = audioBase, position = 0,
  fetchHash: () => Promise<string> = async () => track.sha256, offline = false) {
  let at = 0;
  let source: string | undefined;
  let playing = false;
  let listener: ((status: { playing: boolean; isLoaded: boolean; didJustFinish: boolean; load: number }) => void) | undefined;
  let loads = 0;
  const audio = {
    load: (uri: string) => { source = uri; at = 0; return ++loads; },
    play() { if (offline) throw new Error('network'); playing = true; },
    pause() { playing = false; },
    isLoaded: true,
    get currentTime() { return at; },
    volume: 1,
    async seekTo(seconds: number) { at = seconds; },
    onStatus: (notify: typeof listener) => {
      listener = notify;
      return () => { listener = undefined; };
    },
    dispose() {},
  };
  const files = new Map<string, string>();
  const downloads = createDownloads({
    exists: name => files.has(name),
    uri: name => 'file:///audio/' + name,
    async download(_url, name) { files.set(name, await fetchHash()); },
    async sha256(name) { return files.get(name)!; },
    async move(from, to) { files.set(to, files.get(from)!); files.delete(from); },
    remove: name => { files.delete(name); },
  });
  const store = {
    getItem: async () => JSON.stringify({ positionSeconds: position }),
    setItem: async () => undefined,
    removeItem: async () => undefined,
  };
  const player = createPlayer({ audio, downloads, store, lang: 'en', baseUrl });
  Object.assign(globalThis, { __pbsPlayer: player });
  return {
    ...player, position: () => at, source: () => source,
    move(seconds: number) { at = seconds; listener?.({ playing, isLoaded: true, didJustFinish: false, load: loads }); },
  };
}

/** Every Nights shelf, for one language and door, holds exactly what the library has for it: each shelf's count
 * line, each Bible book's chapter count, and every row once. Worked out from `audioTracks` here, never from the
 * screen's own lists, so a fill push can never leave a test pinned to an old library. A rebuild, not a third patch:
 * #64 (21 Nov 2026) re-pinned the Mindset half and #117 the Spanish half; this one helper replaces both. Never the
 * shelf title: it renders when the shelf is empty too. */
async function assertShelvesFollowLibrary(tree: ReactTestRenderer, locale: 'en' | 'es', door: 'faith' | 'mindset', where: string) {
  const loc = locale === 'es' ? es : en;
  const say = () => `${where}: ${strings(tree).slice(0, 800)}`;
  const count = (key: string, n: number) => i18n.t(key, { locale, count: n });
  const scripts = new Map<string, Track>();
  for (const track of audioTracks) if (track.lang === locale) scripts.set(`${track.kind}|${track.ref}`, track);
  const on = (shelf: string) => [...scripts.values()].filter(track => shelfOf(track) === shelf);
  const books = new Map<string, Track[]>();
  for (const track of door === 'faith' ? on('bible') : []) { const code = track.ref.split(' ')[0]; books.set(code, [...(books.get(code) ?? []), track]); }
  // [title, count line, rows, shown even when empty]
  const shelves: [string, string, Track[], boolean][] = door === 'mindset'
    ? [[loc['journey.imaginationNights.name'], count('listen.nights', on('imagination').length), on('imagination'), true]]
    : [
      [loc['journey.psalmNights.name'], count('listen.whisperedNights', on('psalms').length), on('psalms'), true],
      [loc['moment.grief.title'], count('listen.nights', on('grief').length), on('grief'), false],
      [loc['listen.bibleByBook'], count('listen.books', books.size), [...books.values()].flat(), true],
      [loc['listen.bibleStories'], count('listen.stories', on('bibleStories').length), locale === 'en' ? on('bibleStories') : [], false],
      locale === 'es'
        ? [loc['journey.miRefugio.name'], count('listen.stories', on('miRefugio').length), on('miRefugio'), true]
        : [loc['journey.hushHarbor.subtitle'], count('listen.stories', on('hushHarbor').length), on('hushHarbor'), true],
    ];
  const tally = (wanted: string[]) => {
    const n = new Map<string, number>();
    for (const text of wanted) n.set(text, (n.get(text) ?? 0) + 1);
    return n;
  };
  const empty = shelves.filter(([, , rows, always]) => always && !rows.length).length;
  assert.equal(texts(tree).filter(text => text === loc['listen.emptyShelf']).length, empty, `${empty} empty shelves — ${say()}`);
  for (const [title, line, rows] of shelves) {
    if (!rows.length) continue;
    await press(tree, `${title} ${line}`);
  }
  for (const [code, chapters] of books) {
    const title = chapterTitles(code + ' 1')![locale].slice(0, -2);
    await press(tree, `${title} ${count('listen.chapters', chapters.length)}`);
  }
  // Every row the library has, once: a row shown twice, or another language's rows, changes this tally.
  const want = tally(shelves.flatMap(([, , rows]) => rows).map(track => trackTitle(track, locale)));
  const got = tally(texts(tree).filter(text => want.has(text)));
  assert.deepEqual(got, want, say());
}

test('Psalm Nights run in psalm order, the Bible in Bible order, and a number finds one psalm', async () => {
  const psalms = audioTracks.filter(track => shelfOf(track) === 'psalms' && track.lang === 'en');
  const numberOf = (track: Track) => Number((track.scriptureRef ?? track.ref).split(' ')[1].split(':')[0]);
  const numbers = new Map(psalms.map(track => [trackTitle(track, 'en'), numberOf(track)]));
  assert.ok(psalms.some(track => track.kind === 'psalm-night') && psalms.some(track => track.kind === 'psalms'));
  const tree = await mount('nights', { ...base, journey: 'psalm-nights' });
  const listed = () => texts(tree).filter(text => numbers.has(text)).map(text => numbers.get(text)!);
  await press(tree, en['journey.psalmNights.name']);
  const all = listed();
  assert.equal(all.length, new Set(psalms.map(track => `${track.kind}|${track.ref}`)).size);
  assert.deepEqual(all, [...all].sort((a, b) => a - b), 'psalms in number order, whispered nights among them');
  await type(tree, '121');
  assert.ok(listed().length >= 2 && listed().every(n => n === 121), `only Psalm 121: ${listed()}`);
  await type(tree, '999');
  assert.deepEqual(listed(), []);
  assert.ok(texts(tree).includes(en['listen.noPsalm']));
  await type(tree, '');
  assert.equal(listed().length, all.length);
  await press(tree, en['journey.psalmNights.name']);
  await press(tree, en['listen.bibleByBook']);
  const codes = [...new Set(audioTracks.filter(track => track.kind === 'bible' && track.lang === 'en').map(track => track.ref.split(' ')[0]))];
  const inOrder = BOOKS.map(book => book.code).filter(code => codes.includes(code)).map(code => chapterTitles(code + ' 1')!.en.slice(0, -2));
  assert.ok(inOrder.length > 3 && inOrder.length === codes.length);
  assert.deepEqual(texts(tree).filter(text => inOrder.includes(text)), inOrder, 'books in Bible order');
  await act(async () => tree.unmount());
});

test('a Korean or Chinese phone that taps a night gets the English audio it was listed, never "not ready"', async () => {
  const track = audioTracks.find(item => item.ref === 'PSA 23' && item.lang === 'en')!;
  assert.ok(track);
  for (const [language, journey] of [['ko', 'psalm-nights'], ['ko', 'saebyeok'], ['zh-Hans', 'psalm-nights'], ['zh-Hant', 'psalm-nights']] as const) {
    const tree = await mount('listen', { ...base, language, journey }, { track: track.sha256 });
    const say = `${language} ${journey}: ${strings(tree).slice(0, 200)}`;
    assert.ok(!texts(tree).includes(i18n.t('listen.emptyShelf', { locale: language })), say);
    assert.ok(button(tree, i18n.t('listen.play', { locale: language })), say);
  }
});

test('the Nights tab opens real manifest Psalms, Bible chapters and Hush Harbor stories', async () => {
  const person = { ...base, journey: 'psalm-nights' };
  const tree = await mount('nights', person);
  const psalm = audioTracks.find(track => track.ref === 'PSA 23')!;
  const bible = audioTracks.find(track => track.kind === 'bible')!;
  const story = audioTracks.find(track => track.ref.startsWith('content/stories/hush-harbor/'))!;
  const psalmNight = audioTracks.find(track => track.kind === 'psalm-night' && track.lang === 'en')!;
  assert.ok(psalm && bible && story && psalmNight);
  const open = async (title: string, track: Track) => {
    await press(tree, title);
    assert.deepEqual(calls.pop(), ['push', { pathname: '/listen/[track]', params: { track: track.sha256 } }]);
  };
  const psalmShelf = host(tree, 'Pressable').find(node => textOf(node).startsWith(en['journey.psalmNights.name'] + ' '));
  // Whispered Psalm Nights sessions sit on the Psalms shelf beside the read Psalms.
  const count = audioTracks.filter(track => shelfOf(track) === 'psalms' && track.lang === 'en').length;
  assert.ok(psalmShelf && textOf(psalmShelf).includes(i18n.t('listen.whisperedNights', { locale: 'en', count })));
  const cardRow = psalmShelf.findAll(node => (node.type as unknown) === 'View' && node.props.style?.flexDirection === 'row')[0];
  assert.ok(cardRow, 'The shelf details and chevron should share a horizontal row');
  assert.ok(textOf(cardRow).endsWith(' ›'));
  assert.equal(psalmShelf.props['aria-expanded'], false);
  await press(tree, en['journey.psalmNights.name']);
  assert.equal(psalmShelf.props['aria-expanded'], true);
  await open(trackTitle(psalm, 'en'), psalm);
  await open(trackTitle(psalmNight, 'en'), psalmNight);
  await press(tree, en['listen.bibleByBook']);
  await press(tree, trackTitle(bible, 'en').replace(/ \d+$/, ''));
  await open(trackTitle(bible, 'en'), bible);
  await press(tree, en['journey.hushHarbor.subtitle']);
  await open(trackTitle(story, 'en'), story);
  assert.deepEqual(faithContentIssues(strings(tree)), []);
  assert.doesNotMatch(strings(tree), /\.m4a|\.json/);
});

test('the canonical catalog plays Psalm 1 and disables missing or outdated uploads', async () => {
  const track = audioTracks.find(track => track.ref === 'PSA 4' && track.lang === 'en')!;
  const outdated = audioTracks.find(track => track.ref === 'PSA 23' && track.lang === 'en')!;
  const available = audioTracks.find(track => track.ref === 'PSA 1' && track.lang === 'en')!;
  assert.ok(track && outdated && available);
  publishedTracks = [available, { ...outdated, sha256: track.sha256 }];
  const person = { ...base, journey: 'psalm-nights' };
  const shelf = await mount('nights', person);
  await press(shelf, en['journey.psalmNights.name']);
  try {
    await press(shelf, /^Psalm 1 ›$/);
    assert.deepEqual(calls.pop(), ['push', { pathname: '/listen/[track]', params: { track: available.sha256 } }]);
    const playable = testPlayer(available);
    const screen = await mount('listen', person, { track: available.sha256 });
    try {
      await press(screen, en['listen.play']);
      assert.ok(button(screen, en['listen.pause']));
      assert.equal(playable.source(), audioBase + available.file);
    } finally {
      await act(async () => screen.unmount());
      await playable.dispose();
    }
    for (const unavailable of [track, outdated]) {
      const title = trackTitle(unavailable, 'en');
      assert.ok(host(shelf, 'View').some(node => textOf(node) === `${title} ${en['listen.notReady']}`));
      assert.ok(!host(shelf, 'Pressable').some(node => textOf(node).includes(title + ' ') || textOf(node) === title));
      const player = testPlayer(unavailable);
      const screen = await mount('listen', person, { track: unavailable.sha256 });
      try {
        assert.ok(texts(screen).includes(en['listen.audioNotReady']));
        assert.equal(button(screen, en['listen.play'])?.props.disabled, true);
        for (const label of [en['listen.back15'], en['listen.forward15']]) {
          assert.equal(host(screen, 'Pressable').find(node => node.props.accessibilityLabel === label)?.props.disabled, true);
        }
        if (unavailable === track) {
          const stored = storedVerse('PSA', 4, 1);
          const supplied = stored.match(/\[([^\]]+)\]/)?.[1];
          assert.ok(supplied, 'Psalm 4 contains translator-supplied words');
          const italic = host(screen, 'Text').find(node => node.children.join('') === supplied);
          assert.equal(italic?.props.style?.fontFamily, 'LibreCaslonText_400Regular_Italic');
          assert.doesNotMatch(strings(screen), /[\[\]]/, 'no KJV bracket reaches the screen');
          assert.equal(italic && written(around(italic)),
            [splitTitle(stored, { book: 'PSA', chapter: 4, verse: 1 }).title, splitTitle(stored, { book: 'PSA', chapter: 4, verse: 1 }).text].join('\n').replace(/[\[\]]/g, ''));
        }
      } finally {
        await act(async () => screen.unmount());
        await player.dispose();
      }
    }
  } finally {
    await act(async () => shelf.unmount());
  }
});

test('plain Bible Stories show only once published: no shelf before, no greyed rows, a published one opens', async () => {
  const person = { ...base, journey: 'gods-word' };
  const script = (id: string) => JSON.parse(require('node:fs').readFileSync(`../content/stories/plain/${id}.json`, 'utf8'));
  const voiced = script('core-001-peace-be-still'), unpublished = script('core-002-red-sea'), unvoiced = script('core-003-lions-den');
  const plainTrack = (id: string, title: string, n: string): Track => ({
    file: `en/stories/plain/${id}-0000000${n}.m4a`, kind: 'stories', lang: 'en', ref: `content/stories/plain/${id}.json`,
    seconds: 300, sha256: n.repeat(64), voice: 'kokoro:af_nicole', titles: { en: title },
  } as Track);
  // Main's library now holds voiced plain stories (the cloud fill): set them aside, so the test starts from none.
  const library = [...audioTracks], isPlain = (track: Track) => track.ref.startsWith('content/stories/plain/');
  audioTracks.splice(0, audioTracks.length, ...library.filter(track => !isPlain(track)));
  const published = plainTrack(voiced.id, voiced.title, 'd'), waiting = plainTrack(unpublished.id, unpublished.title, 'e');
  // A copy without the plain stories, so a voiced-but-unpublished track stays unpublished.
  const before = publishedTracks, live = publishedTracks.filter(track => !isPlain(track));
  publishedTracks = live;
  audioTracks.push(waiting);
  try {
    // Voiced but not yet published (and nothing else): no shelf at all, no "not ready" row, no empty line.
    let tree = await mount('nights', person);
    try {
      assert.ok(!texts(tree).includes(en['listen.bibleStories']));
      assert.ok(!strings(tree).includes(unpublished.title) && !strings(tree).includes(unvoiced.title));
    } finally { await act(async () => tree.unmount()); }
    // One published: the shelf appears with that one story, which opens; the unpublished and unvoiced stay hidden.
    audioTracks.push(published);
    publishedTracks = [...live, published];
    tree = await mount('nights', person);
    try {
      await press(tree, en['listen.bibleStories']);
      assert.ok(strings(tree).includes(i18n.t('listen.stories', { locale: 'en', count: 1 })));
      await press(tree, voiced.title);
      assert.deepEqual(calls.pop(), ['push', { pathname: '/listen/[track]', params: { track: published.sha256 } }]);
      assert.ok(!strings(tree).includes(unpublished.title) && !strings(tree).includes(unvoiced.title));
      assert.deepEqual(faithContentIssues(strings(tree)), []);
    } finally { await act(async () => tree.unmount()); }
    // Spanish phones never get the English shelf.
    const spanish = await mount('nights', { ...base, journey: 'mi-refugio', voice: 'spanish' });
    try { assert.ok(!strings(spanish).includes(en['listen.bibleStories'])); } finally { await act(async () => spanish.unmount()); }
  } finally {
    audioTracks.splice(0, audioTracks.length, ...library);
    publishedTracks = before;
  }
});

test('a re-voiced night: a newer file not yet published never hides the published one; a failed one leaves it listed', async () => {
  const person = { ...base, door: 'mindset', journey: 'imagination-nights' };
  const old = audioTracks.find(track => track.kind === 'imagination-night' && track.lang === 'en')!;
  assert.ok(old && publishedTracks.includes(old), 'the fixture needs a published English Imagination Night on main');
  const title = trackTitle(old, 'en');
  const count = audioTracks.filter(track => track.kind === 'imagination-night' && track.lang === 'en').length;
  const newer = { ...old, file: old.file.replace(/-[0-9a-f]{8}\.m4a$/, '-ffffffff.m4a'), sha256: 'f'.repeat(64), seconds: old.seconds + 90 } as Track;
  const before = publishedTracks, live = [...publishedTracks];
  publishedTracks = live;
  try {
    // Old published + new voiced but not in R2 yet: still one row for the night, and it opens the old file.
    audioTracks.push(newer);
    let tree = await mount('nights', person);
    try {
      assert.ok(strings(tree).includes(i18n.t('listen.nights', { locale: 'en', count })), texts(tree).join(' | '));
      await press(tree, en['journey.imaginationNights.name']);
      assert.equal(texts(tree).filter(s => s === title).length, 1);
      assert.ok(!texts(tree).includes(en['listen.notReady']));
      await press(tree, title);
      assert.deepEqual(calls.pop(), ['push', { pathname: '/listen/[track]', params: { track: old.sha256 } }]);
    } finally { await act(async () => tree.unmount()); }
    // Old published + new failed (a FAILED row never enters the library): the old one is listed and opens.
    audioTracks.splice(audioTracks.indexOf(newer), 1);
    tree = await mount('nights', person);
    try {
      await press(tree, en['journey.imaginationNights.name']);
      await press(tree, title);
      assert.deepEqual(calls.pop(), ['push', { pathname: '/listen/[track]', params: { track: old.sha256 } }]);
    } finally { await act(async () => tree.unmount()); }
  } finally {
    const n = audioTracks.indexOf(newer); if (n >= 0) audioTracks.splice(n, 1);
    publishedTracks = before;
  }
});

test('every Nights shelf, EN and ES, faith and mindset, holds exactly what the library has', async () => {
  await assertShelvesFollowLibrary(await mount('nights', { ...base, journey: 'psalm-nights' }), 'en', 'faith', 'en faith');
  const spanish = await mount('nights', { ...base, journey: 'mi-refugio', voice: 'spanish' });
  assert.ok(!strings(spanish).includes(en['journey.hushHarbor.name']));
  await assertShelvesFollowLibrary(spanish, 'es', 'faith', 'es faith');
  for (const language of ['en', 'es'] as const) {
    const mindset = await mount('nights', { ...base, language, door: 'mindset', journey: 'imagination-nights' });
    assert.ok(!strings(mindset).includes((language === 'es' ? es : en)['listen.bibleByBook']));
    await assertShelvesFollowLibrary(mindset, language, 'mindset', language + ' mindset');
  }
});

test('the player route guards onboarding, door and language even on direct links', async () => {
  const psalm = audioTracks.find(track => track.kind === 'psalms')!;
  const params = { track: psalm.sha256 };
  assert.equal(host(await mount('listen', null, params), 'Redirect')[0].props.href, '/door');
  for (const person of [
    { ...base, journey: 'imagination-nights', door: 'mindset' },
    { ...base, journey: 'mi-refugio', voice: 'spanish' },
  ]) {
    const tree = await mount('listen', person, params);
    assert.ok(!texts(tree).includes(trackTitle(psalm, 'en')));
    assert.equal(host(tree, 'Modal').length, 0);
    assert.equal(host(tree, 'Pressable').length, 1);
  }
});

test('Now Playing reports the named configuration stop, with AI disclosure and disabled playback', async () => {
  const track = audioTracks.find(track => track.kind === 'psalms')!;
  const player = testPlayer(track, null);
  (globalThis as any).__pbsAudioStop = 'CONFIG_AUDIO_BASE_URL';
  const tree = await mount('listen', { ...base, journey: 'psalm-nights' }, { track: track.sha256 });
  assert.ok(strings(tree).includes(en['listen.aiVoice']));
  assert.ok(texts(tree).some(line => line.endsWith(' · AI voice')), 'the listen screen reads "AI voice"');
  assert.ok(texts(tree).includes(en['listen.audioNotReady']));
  assert.equal(button(tree, en['listen.play'])?.props.disabled, true);
  assert.ok(!strings(tree).includes('CONFIG_AUDIO_BASE_URL'));
  assert.deepEqual(faithContentIssues(strings(tree)), []);
  await act(async () => tree.unmount());
  await player.dispose();
});

function storedVerse(book: string, chapter: number, verse: number) {
  const db = new DatabaseSync('src/bible/data/kjv.db', { readOnly: true });
  try {
    const row = db.prepare('SELECT text FROM verses WHERE book = ? AND chapter = ? AND verse = ?').get(book, chapter, verse);
    assert.equal(typeof row?.text, 'string');
    return String(row?.text);
  } finally {
    db.close();
  }
}

test('Now Playing restores a saved position and renders pause, continue and the timer sheet', async () => {
  const track = audioTracks.find(track => track.ref === 'PSA 23')!;
  const player = testPlayer(track, audioBase, 12);
  const tree = await mount('listen', { ...base, journey: 'psalm-nights' }, { track: track.sha256 });
  try {
    assert.ok(texts(tree).includes(en['listen.paidDownload']));
    assert.ok(!texts(tree).includes(en['listen.download']));
    await press(tree, new RegExp('^' + en['listen.play'] + '$'));
    assert.equal(player.position(), 12);
    await press(tree, new RegExp('^' + en['listen.pause'] + '$'));
    assert.ok(button(tree, en['listen.resume']));
    await press(tree, en['listen.resume']);
    assert.equal(player.position(), 12);
    assert.ok(texts(tree).includes(storedVerse('PSA', 23, 2)));
    assert.ok(strings(tree).includes('Psalm 23:2 · KJV'));
    // A KJV Psalm chapter is free Bible audio (COMMON.md free lane): no night allowance, nothing counted.
    assert.ok(!texts(tree).includes(en['listen.psalmAllowance']));
    assert.equal(nightsRecord, null);
    assert.ok(texts(tree).includes('0:12'));
    assert.ok(texts(tree).includes(`${Math.floor(track.seconds / 60)}:${String(Math.floor(track.seconds % 60)).padStart(2, '0')}`));
    assert.ok(texts(tree).includes(i18n.t('listen.timerSummary', { locale: 'en', setting: en['listen.timerOff'] })));
    assertRowWraps(tree, en['listen.timer'], en['listen.timerOff']);
    assertRoomAboveAndBelow(tree, en['listen.timer']);
    await press(tree, '+15');
    assert.equal(player.position(), 27);
    assert.ok(texts(tree).includes('0:27'));
    assert.equal(host(tree, 'View').find(node => node.props.accessibilityRole === 'progressbar')?.props.accessibilityValue.now,
      Math.floor(27 / track.seconds * 100));
    await press(tree, '−15');
    assert.equal(player.position(), 12);
    await press(tree, en['listen.timer']);
    assert.equal(host(tree, 'Modal').length, 1);
    assert.ok(texts(tree).includes(en['listen.timerFade']));
    assert.ok(texts(tree).includes('60 min'));
    await press(tree, /^30 min$/);
    assert.equal(host(tree, 'Modal').length, 0);
    assert.ok(texts(tree).includes(i18n.t('listen.timerSummary', { locale: 'en', setting: '30 min' })));
    assert.ok(player.getState().sleepEndsAt);
    await press(tree, en['listen.timer']);
    await press(tree, new RegExp('^' + en['listen.timerOff'] + '$'));
    assert.equal(player.getState().sleepEndsAt, null);
  } finally {
    await act(async () => tree.unmount());
    await player.dispose();
  }
});

test('a paid listener sees download in progress, failure and successful retry', async () => {
  const track = audioTracks.find(track => track.kind === 'bible')!;
  let finish: ((hash: string) => void) | undefined;
  const player = testPlayer(track, audioBase, 0, () => new Promise(resolve => { finish = resolve; }));
  asSubscriber();
  const tree = await mount('listen', { ...base, journey: 'psalm-nights' }, { track: track.sha256 });
  try {
    await press(tree, new RegExp('^' + en['listen.download'] + '$'));
    assert.ok(texts(tree).includes(en['listen.downloading']));
    await act(async () => finish?.('wrong hash'));
    assert.ok(texts(tree).includes(en['listen.downloadFailed']));
    await press(tree, new RegExp('^' + en['listen.download'] + '$'));
    await act(async () => finish?.(track.sha256));
    const saved = host(tree, 'Pressable').find(node => textOf(node) === en['listen.downloaded']);
    assert.equal(saved?.props.disabled, true);
    assert.ok(!texts(tree).includes(en['listen.downloadFailed']));
  } finally {
    await act(async () => tree.unmount());
    await player.dispose();
  }
});

test('Hush Harbor cues follow the real pause positions and the Spanish player renders its timer', async () => {
  const track = audioTracks.find(track => track.ref === 'content/stories/hush-harbor/core-001-peace-be-still.json')!;
  const player = testPlayer(track);
  const english = await mount('listen', { ...base, journey: 'hush-harbor' }, { track: track.sha256 });
  const story = JSON.parse(readFileSync('../' + track.ref, 'utf8'));
  // The middle of the story player holds its key verse (the one the call and response answers), never a hole.
  const keyVerse = story.blocks.find((block: { ref?: string }) => block.ref === 'MAR 4:39');
  assert.equal(track.scriptureRef, 'MAR 4:39');
  const scripture = english.root.find(node => node.props.testID === 'scripture-text' && (node.type as unknown) === 'Text');
  assert.equal(textOf(scripture).replace(/ /g, ''), storedVerse('MAR', 4, 39).replace(/^¶\s*/, '').replace(/ /g, ''));
  assert.ok(strings(english).includes(keyVerse.label + ' · KJV'));
  const order = texts(english);
  const title = order.indexOf(trackTitle(track, 'en'));
  const reference = order.findIndex(text => text.includes(keyVerse.label));
  assert.ok(title >= 0 && title < reference && reference < order.indexOf('0:00'), `title, verse, then progress: ${order.join(' | ')}`);
  assert.ok(track.responsePauses, 'the real story carries both audio pause positions');
  const [first, second] = track.responsePauses;
  await press(english, en['listen.play']);
  assert.ok(!texts(english).includes('+15') && !texts(english).includes('−15'));
  await player.skip(15);
  assert.equal(player.position(), 0);
  const expectCue = async (position: number, cue: string | null) => {
    await act(async () => player.move(position));
    assert.deepEqual(
      texts(english).filter(text => text === en['listen.responseFirst'] || text === en['listen.responseSecond']),
      cue === null ? [] : [cue],
    );
  };
  await expectCue(first - 0.25, null);
  await expectCue(first, en['listen.responseFirst']);
  await expectCue(first + 3, null);
  await expectCue(second, en['listen.responseSecond']);
  await expectCue(second + 3, null);
  assert.deepEqual(faithContentIssues(strings(english)), []);
  await act(async () => english.unmount());

  // The production catalog has no Spanish story audio yet. Use the real story's media
  // metadata at the component boundary to verify its Spanish controls and response copy.
  saved = JSON.stringify({ ...base, language: 'es', journey: 'mi-refugio' });
  const Ready = () => useSettings().ready ? <PurchasesProvider><NowPlaying track={track} close={() => undefined} /></PurchasesProvider> : null;
  let spanish!: ReactTestRenderer;
  await act(async () => { spanish = create(<SettingsProvider><Ready /></SettingsProvider>); });
  try {
    await act(async () => player.move(first));
    assert.ok(texts(spanish).includes(es['listen.responseFirst']));
    assert.ok(strings(spanish).includes(es['listen.aiVoice']));
    await press(spanish, es['listen.timer']);
    assert.equal(host(spanish, 'Modal').length, 1);
    assert.ok(texts(spanish).includes(es['listen.timerFade']));
    assert.deepEqual(faithContentIssues(strings(spanish)), []);
  } finally {
    await act(async () => spanish.unmount());
    await player.dispose();
  }
});


test('the Nights entry leads to the subscription gate, and children cannot open a direct link', async t => {
  offerMadeForYou(t);
  const person = { ...base, journey: 'psalm-nights' };
  const nights = await mount('nights', person);
  await press(nights, 'Made for you');
  assert.deepEqual(calls.pop(), ['push', '/made-for-you']);
  const locked = await mount('madeForYou', person);
  assert.match(strings(locked), /paid plan/i);
  assert.equal(host(locked, 'TextInput').length, 0);
  await press(locked, /See plans/);
  assert.deepEqual(calls.pop(), ['push', '/paid']);
  const child = await mount('madeForYou', { ...person, age: 'child' });
  assert.equal(host(child, 'Redirect')[0]?.props.href, '/nights');
  const spanish = await mount('madeForYou', { ...person, journey: 'mi-refugio' });
  assert.match(strings(spanish), /plan de pago/i);
  assert.equal(host(spanish, 'TextInput').length, 0);
});

test('the promise is shown as a real time in her own time zone and language', () => {
  const { readyWhen } = require('../src/madeForYou/copy') as typeof import('../src/madeForYou/copy');
  const evening = new Date(2026, 10, 17, 22, 0).getTime();
  const early = new Date(2026, 10, 18, 3, 0).getTime();
  const due = new Date(2026, 10, 18, 8, 0).getTime();
  assert.match(readyWhen(due, 'en', evening), /^by 8:00\s?AM tomorrow$/);
  assert.match(readyWhen(due, 'en', early), /^by 8:00\s?AM$/);
  assert.match(readyWhen(due + 86_400_000, 'en', evening), /^by 8:00\s?AM Thursday$/);
  assert.match(readyWhen(due, 'es', evening), /^mañana antes de las 8:00/);
  assert.match(readyWhen(due + 86_400_000, 'es', evening), /^el jueves antes de las 8:00/);
});

test('paid sessions render every state, then play, report and delete in the shared player, in both languages', async t => {
  offerMadeForYou(t);
  sessionToken = true;
  t.after(() => { sessionToken = false; });
  const { MadeForYouScreen } = require('../src/madeForYou/Screen') as typeof import('../src/madeForYou/Screen');
  for (const lang of ['en', 'es'] as const) {
    const faith = lang === 'es';
    const context = { age: 'adult', lang, door: faith ? 'faith' : 'mindset', kind: faith ? 'psalm' : 'imagination' } as const;
    const ready = { id: `night-one-${lang}`, day: '2026-11-20', seconds: 650, sha256: 'a'.repeat(64) };
    const stream = 'https://private.example/session.m4a?signature=fixture';
    const player = testPlayer(audioTracks[0], null);
    type Api = NonNullable<React.ComponentProps<typeof MadeForYouScreen>['api']>;
    const soon = Date.now() + 5 * 3_600_000;
    const empty = { ready: [], pending: null, ended: null, requestedToday: false, next: soon };
    let shelf: Awaited<ReturnType<Api['list']>> = empty;
    let fail = true;
    let posted: unknown;
    const sent: Array<[string, string, unknown]> = [];
    let signs = 0;
    const fetchMock = mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
      const url = new URL(input);
      assert.equal(new Headers(init.headers).get('authorization'), `Bearer ${chatRecord ? JSON.parse(chatRecord).token : 'test-install'}`, 'the install\'s own token');
      if (url.pathname === '/api/report' || init.method === 'DELETE') {
        sent.push([init.method ?? 'GET', `${url.pathname}${url.search}`, init.body ? JSON.parse(String(init.body)) : null]);
        return Response.json(init.method === 'DELETE' ? { deleted: 1 } : { reported: true });
      }
      assert.equal(url.pathname, '/api/made-for-you');
      assert.equal(url.searchParams.get('kind'), context.kind);
      if (url.searchParams.has('play')) { signs++; return Response.json({ url: stream }); }
      return Response.json(shelf);
    });
    const api: Api = {
      async list() {
        if (fail) throw new Error('unavailable');
        return shelf;
      },
      async submit(actual, note) {
        posted = [actual, note];
        shelf = { ...empty, requestedToday: true, pending: { id: ready.id, day: ready.day, dueAt: soon, late: false, retrying: false } };
        return { status: 'pending' as const, id: ready.id, day: ready.day, dueAt: soon };
      },
      async play() { throw new Error('The shelf must open the listen route'); },
      async remove() { throw new Error('unused'); },
      async report() { throw new Error('unused'); },
    };
    let tree!: ReactTestRenderer;
    let opened: string | undefined;
    const props = { paid: true, context, close: () => {}, plans: () => {}, play: (row: { id: string }) => { opened = row.id; }, api };
    await act(async () => { tree = create(<MadeForYouScreen {...props} />); });
    const w = faith
      ? { retry: /volver a consultar/i, request: /preparar mi sesión/i, ready: /Estará lista (mañana )?antes de las/, error: /no pudimos/i,
          play: es['listen.play'], pause: es['listen.pause'], close: es['listen.close'], ai: 'Escrita y narrada con IA' }
      : { retry: /check again/i, request: /make my session/i, ready: /Ready by \d/, error: /couldn’t load/i,
          play: en['listen.play'], pause: en['listen.pause'], close: en['listen.close'], ai: 'Written and voiced with AI' };
    const copy = faith ? {
      promise: /Si la envías ahora, estará lista/, detail: /nuestra propia computadora/, late: /tardando más de lo que dijimos/,
      retrying: /primer intento/, expired: /a tiempo, y tu nota se borró/, stopped: /No pudimos preparar tu última sesión, y tu nota/,
      used: /Puedes pedir otra mañana/, full: /ya no hay lugar/, report: 'Reportar esta sesión', reason: 'Equivocada sobre la Biblia',
      reported: /Una persona revisará/, del: 'Borrar esta sesión', yes: 'Borrar',
    } : {
      promise: /Send it now and it will be ready by/, detail: /our own computer/, late: /longer than we said/,
      retrying: /first try didn’t work/, expired: /in time, and your note was erased/, stopped: /couldn’t make your last session, and your note/,
      used: /ask for another tomorrow/, full: /Tonight and tomorrow night are full/, report: 'Report this session', reason: 'Wrong or misleading',
      reported: /A person will review/, del: 'Delete this session', yes: 'Delete',
    };
    const remount = async () => { await act(async () => tree.unmount()); await act(async () => { tree = create(<MadeForYouScreen {...props} />); }); };
    assert.match(strings(tree), w.error);
    assert.equal(host(tree, 'TextInput').length, 0);
    fail = false;
    await press(tree, w.retry);
    assert.equal(host(tree, 'TextInput')[0].props.maxLength, 500);
    assert.match(strings(tree), /IA|AI/);
    assert.match(strings(tree), /12 minutos|12 minutes/);
    assert.match(strings(tree), copy.promise, 'the form says when a request sent now will be ready');
    if (faith) assert.match(strings(tree), /entrenar sus modelos/);
    const note = faith ? 'La lluvia' : 'Rain at the window';
    const waiting = host(tree, 'Pressable').find(n => w.request.test(String(n.props.accessibilityLabel)));
    assert.equal(waiting?.props.disabled, true, 'Send is on the screen before a word is typed, and waits');
    await type(tree, note);
    await press(tree, w.request);
    assert.deepEqual(posted, [context, note]);
    assert.match(strings(tree), w.ready);
    assert.match(strings(tree), copy.detail);
    assert.doesNotMatch(strings(tree), /by morning|por la mañana/, 'never a vague promise');
    assert.equal(host(tree, 'TextInput').length, 0);
    const states: Array<[typeof shelf, RegExp, boolean]> = [
      [{ ...shelf, pending: { ...shelf.pending!, retrying: true } }, copy.retrying, false],
      [{ ...shelf, pending: { ...shelf.pending!, late: true, dueAt: Date.now() - 1 } }, copy.late, false],
      [{ ...empty, ended: 'expired' }, copy.expired, true],
      [{ ...empty, ended: 'stopped', requestedToday: true }, copy.stopped, false],
      [{ ...empty, requestedToday: true }, copy.used, false],
      [{ ...empty, next: null }, copy.full, false],
    ];
    for (const [next, text, form] of states) {
      shelf = next;
      await remount();
      assert.match(strings(tree), text);
      assert.equal(host(tree, 'TextInput').length, form ? 1 : 0, `form shown only when a request can be taken: ${text}`);
    }
    if (!faith) assert.match(strings(tree), /Tonight and tomorrow night are full/);
    shelf = { ...empty, ready: [ready], requestedToday: true };
    await remount();
    assert.match(strings(tree), faith ? /tus sesiones/i : /your sessions/i);
    assert.match(strings(tree), faith ? /Salmos para dormir · 11 min/ : /Imagination Nights · 11 min/);
    assert.match(strings(tree), faith ? /20 de noviembre/ : /November 20/);
    assert.match(strings(tree), copy.used, 'with today’s session made, the form is replaced by one line');
    assert.equal(host(tree, 'TextInput').length, 0);
    assert.ok(texts(tree).includes('›'));
    assert.ok(texts(tree).includes(faith ? 'Nueva' : 'New'));
    await press(tree, /20/);
    assert.equal(opened, ready.id);

    const person = { ...base, door: context.door, language: lang, journey: faith ? 'mi-refugio' : 'imagination-nights' };
    // Paid through the real store entitlement (the same fake RevenueCat as the price screen), on that install's token.
    const listen = await asPaid(() => mount('listen', person, { track: `made-for-you-${opened}` }));
    assert.ok(texts(listen).some(line => line.endsWith(` · ${w.ai}`)), 'the label says the words and the voice are AI');
    assert.ok(!texts(listen).some(line => line.includes((faith ? es : en)['listen.aiVoice'])), 'never the library\'s voice-only label');
    assert.ok(texts(listen).includes('10:50'));
    await press(listen, w.play);
    assert.equal(player.source(), stream);
    assert.equal(sessionHistory.get(`pbs.made-for-you.played:${ready.id}`), '1');
    await press(listen, '+15');
    assert.equal(player.position(), 15);
    // A short pause resumes the same link; after 50 minutes paused the link is signed again (it lasts an hour).
    assert.equal(signs, 1);
    const resume = (faith ? es : en)['listen.resume'];
    await press(listen, w.pause);
    await press(listen, resume);
    assert.equal(signs, 1, 'a short pause resumes without a new link');
    await press(listen, w.pause);
    const realNow = Date.now;
    Date.now = () => realNow() + 51 * 60_000;
    try { await press(listen, resume); } finally { Date.now = realNow; }
    assert.equal(signs, 2, 'a long pause gets a fresh link before playing');
    assert.equal(player.source(), stream);
    await press(listen, copy.report);
    await press(listen, copy.reason);
    assert.deepEqual(sent.pop(), ['POST', '/api/report', { session: ready.id, reason: 'wrong' }]);
    assert.match(strings(listen), copy.reported);
    assert.ok(!player.getState().playing, 'reporting stops the session');
    const section = strings(listen);
    if (faith) assert.deepEqual(faithContentIssues(section), []);
    else assert.doesNotMatch(section, /psalm|bible|scripture/i);
    await act(async () => listen.unmount());
    const again = await asPaid(() => mount('listen', person, { track: `made-for-you-${opened}` }));
    await press(again, copy.del);
    assert.equal(sent.length, 0, 'deleting asks first');
    await press(again, copy.yes);
    assert.deepEqual(sent.pop(), ['DELETE', `/api/made-for-you?id=night-one-${lang}`, null]);
    assert.deepEqual(calls.pop(), ['replace', '/made-for-you']);
    await act(async () => { again.unmount(); tree.unmount(); await player.dispose(); });
    (globalThis as any).__pbsPlatform = 'web';
    storePaid = false;
    chatRecord = null;
    fetchMock.mock.restore();
  }
});

test('a crisis note gets the chat’s fixed reply with one-tap 988 help, and nothing is queued', async t => {
  offerMadeForYou(t);
  const { MadeForYouScreen } = require('../src/madeForYou/Screen') as typeof import('../src/madeForYou/Screen');
  const replies = {
    en: 'Please reach out right now to the 988 Suicide & Crisis Lifeline. Call or text 988, any time, day or night. If you are in danger now, call 911.',
    es: 'Por favor, comunícate ahora con la Línea 988 de Prevención del Suicidio y Crisis. Llama al 988 y oprime 2 para español. Si estás en peligro ahora, llama al 911.',
  };
  for (const lang of ['en', 'es'] as const) {
    const opened: string[] = [];
    (globalThis as any).__pbsOpenURL = (url: string) => opened.push(url);
    const context = { age: 'adult', lang, door: 'faith', kind: 'psalm' } as const;
    const api = {
      async list() { return { ready: [], pending: null, ended: null, requestedToday: false, next: Date.now() + 3_600_000 }; },
      async submit() { return { status: 'crisis' as const, kind: 'self_harm', text: replies[lang] }; },
      async play(): Promise<{ url: string }> { throw new Error('unused'); },
      async remove(): Promise<{ deleted: number }> { throw new Error('unused'); },
      async report(): Promise<{ reported: true }> { throw new Error('unused'); },
    };
    let tree!: ReactTestRenderer;
    await act(async () => { tree = create(<MadeForYouScreen paid context={context} close={() => {}} plans={() => {}} play={() => {}} api={api} />); });
    await type(tree, lang === 'es' ? 'No quiero seguir' : 'I want it to end');
    await press(tree, lang === 'es' ? /preparar mi sesión/i : /make my session/i);
    assert.ok(texts(tree).includes(replies[lang]));
    const links = host(tree, 'Pressable').filter(n => n.props.accessibilityRole === 'link').map(textOf).filter(label => /988|911/.test(label));
    assert.deepEqual(links, lang === 'es'
      ? [es['chat.call.988'], es['chat.text.988']]
      : ['Call 988', 'Text 988']);
    await press(tree, lang === 'es' ? 'Llamar al 988' : 'Call 988');
    await press(tree, lang === 'es' ? es['chat.text.988'] : 'Text 988');
    assert.deepEqual(opened, ['tel:988', 'sms:988']);
    assert.equal(host(tree, 'TextInput').length, 0, 'the form gives way to the help');
    // A way back when the words were not a crisis: nothing was kept, and the empty form returns.
    assert.ok(texts(tree).includes(lang === 'es' ? 'No se guardó ni se envió nada de lo que escribiste.' : 'Nothing you wrote was saved or sent on.'));
    await press(tree, lang === 'es' ? 'Escribir otra cosa' : 'Write something else');
    assert.equal(host(tree, 'TextInput').length, 1);
    assert.equal(host(tree, 'TextInput')[0].props.value, '', 'her words are not kept in the form either');
    assert.ok(!texts(tree).includes(replies[lang]));
    await act(async () => tree.unmount());
  }
});

test('Made for you ships off: nothing offers it, and a person who has a session still sees it', async t => {
  assert.equal(madeForYou.offered, false, 'the switch ships off');
  sessionToken = true;
  let shelf: object | null = null;
  const fetchMock = mock.method(globalThis, 'fetch', async () => shelf ? Response.json(shelf) : Response.json({ error: 'NOT_AVAILABLE' }, { status: 503 }));
  t.after(() => { sessionToken = false; fetchMock.mock.restore(); });
  const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  const person = { ...base, journey: 'psalm-nights' };
  const nothingSold = (shown: string, where: string) => {
    for (const key of ['madeForYou.locked', 'madeForYou.free', 'madeForYou.plans', 'madeForYou.description', 'madeForYou.submit', 'madeForYou.usedToday', 'madeForYou.full', 'madeForYou.error',
      'paid.madeForYouNote', 'paid.madeForYouNoteTeen', 'paid.nightsMadeForYou'] as const) assert.ok(!shown.includes(en[key]), `${where}: ${key}`);
  };

  const nights = await mount('nights', person);
  assert.ok(!strings(nights).includes(en['madeForYou.title']), 'no Nights card');
  await act(async () => nights.unmount());

  for (const paidPerson of [false, true]) {
    const open = () => mount('madeForYou', person);
    const tree = paidPerson ? await asPaid(open) : await open();
    await settle();
    nothingSold(strings(tree), `its own screen, paid ${paidPerson}`);
    assert.ok(strings(tree).includes(en['madeForYou.unavailable']), `paid ${paidPerson}: an old link is told it is not available`);
    assert.equal(host(tree, 'TextInput').length, 0, 'no form');
    await act(async () => tree.unmount());
  }

  // A session made before shows and plays with no form, even if the server says it is open and has room:
  // this version ships with the feature off.
  shelf = { open: true, next: Date.now() + 86_400_000, pending: null, ended: null, requestedToday: false, ready: [{ id: 'kept-night', day: '2026-12-20', seconds: 720, sha256: 'a'.repeat(64) }] };
  const kept = await asPaid(() => mount('madeForYou', person));
  await settle();
  assert.ok(strings(kept).includes(en['madeForYou.shelf']), strings(kept));
  assert.match(strings(kept), /12 min/);
  assert.equal(host(kept, 'TextInput').length, 0, 'no form beside a kept session');
  assert.ok(!strings(kept).includes(en['madeForYou.unavailable']), 'a kept session is not called unavailable');
  nothingSold(strings(kept), 'the kept shelf');
  await act(async () => kept.unmount());
});

test('Made for you off: Settings links to the sessions she has and still deletes them', async t => {
  sessionToken = true;
  const ready = [{ id: 'kept-night', day: '2026-12-20', seconds: 720, sha256: 'a'.repeat(64) }];
  let answer = () => Response.json({ open: false, next: null, pending: null, ready });
  const sent: string[] = [];
  const fetchMock = mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    if (init.method === 'DELETE') { sent.push(new URL(input).pathname); return Response.json({ deleted: 1 }); }
    return answer();
  });
  t.after(() => { sessionToken = false; fetchMock.mock.restore(); });
  const person = { ...base, journey: 'psalm-nights' };
  const open = async () => {
    const tree = await mount('settings', person);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    return tree;
  };
  const linked = (tree: ReactTestRenderer) => host(tree, 'Pressable').some(n => textOf(n) === en['madeForYou.shelf']);

  const has = await open();
  assert.ok(linked(has), strings(has));
  await press(has, en['madeForYou.shelf']);
  assert.deepEqual(calls.pop(), ['push', '/made-for-you']);
  await press(has, en['madeForYou.settingsDelete']);
  await press(has, /^Delete$/);
  assert.deepEqual(sent, ['/api/made-for-you']);
  assert.ok(!linked(has), 'the link goes with the sessions');
  await act(async () => has.unmount());

  // None, closed, refused or unreadable: no link, and the delete control is still there.
  for (const other of [() => Response.json({ open: false, next: null, pending: null, ready: [] }), () => Response.json({ error: 'NOT_AVAILABLE' }, { status: 503 }),
    () => Response.json({ error: 'PAID_REQUIRED' }, { status: 403 }), () => { throw new Error('offline'); }]) {
    answer = other;
    const tree = await open();
    assert.ok(!linked(tree), strings(tree));
    assert.ok(strings(tree).includes(en['madeForYou.settingsDelete']), strings(tree));
    await act(async () => tree.unmount());
  }
});

test('Settings deletes every made-for-you session after asking', async t => {
  sessionToken = true;
  t.after(() => { sessionToken = false; });
  const deletes: string[] = [];
  const fetchMock = mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    // With the switch off Settings also reads the list; this answer carries none, and no link may come of it.
    if (init.method === 'DELETE') deletes.push(`${init.method} ${new URL(input).pathname}${new URL(input).search}`);
    return Response.json({ deleted: 2 });
  });
  const tree = await mount('settings', { ...base, journey: 'psalm-nights' });
  await press(tree, 'Delete my made-for-you sessions');
  assert.match(strings(tree), /can’t be undone/);
  assert.equal(deletes.length, 0);
  await press(tree, /^Delete$/);
  assert.deepEqual(deletes, ['DELETE /api/made-for-you']);
  assert.match(strings(tree), /were deleted/);
  const child = await mount('settings', { ...base, age: 'child', journey: 'psalm-nights' });
  assert.doesNotMatch(strings(child), /made-for-you/);
  await act(async () => { tree.unmount(); child.unmount(); });
  fetchMock.mock.restore();
});

// Made for you on a Korean or Chinese phone: every state in the phone's own language with no raw key (the copy was
// en/es only, so these phones showed "[missing ...]"), and it says plainly the session itself is in English.
test('web preview: Made for you in Korean and Chinese shows every state in that language, says the session is in English, and never a missing key', async t => {
  offerMadeForYou(t);
  const previous = process.env.EXPO_PUBLIC_PBS_PREVIEW;
  process.env.EXPO_PUBLIC_PBS_PREVIEW = '1';
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
  const page = { origin: 'https://preview.example', search: '' };
  const browser = new Map<string, string>();
  Object.defineProperty(globalThis, 'location', { configurable: true, value: page });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => browser.get(k) ?? null, setItem: (k: string, v: string) => void browser.set(k, v), removeItem: (k: string) => void browser.delete(k) } });
  t.after(() => {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_PBS_PREVIEW;
    else process.env.EXPO_PUBLIC_PBS_PREVIEW = previous;
    if (location) Object.defineProperty(globalThis, 'location', location);
    else Reflect.deleteProperty(globalThis, 'location');
    Reflect.deleteProperty(globalThis, 'localStorage');
  });
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected preview fetch'); });
  const { PREVIEW_STATES } = require('../src/madeForYou/preview') as typeof import('../src/madeForYou/preview');
  const english = { ko: /영어로/, 'zh-Hans': /以英语朗读/, 'zh-Hant': /以英語朗讀/ } as const;
  const script = { ko: /\p{Script=Hangul}/u, 'zh-Hans': /\p{Script=Han}/u, 'zh-Hant': /\p{Script=Han}/u } as const;
  for (const language of ['ko', 'zh-Hans', 'zh-Hant'] as const) {
    const person = { ...base, journey: 'psalm-nights', language };
    page.search = '';
    browser.clear();
    const locked = await mount('madeForYou', person);
    assert.match(strings(locked), english[language], `${language}: the locked screen does not say the session is in English`);
    assert.doesNotMatch(strings(locked), /missing|madeForYou\./, `${language}: a raw key on the locked screen`);
    await act(async () => locked.unmount());
    page.search = '?paid=1';
    for (const state of PREVIEW_STATES) {
      const tree = await mount('madeForYou', person, { state });
      const shown = strings(tree);
      assert.doesNotMatch(shown, /missing|madeForYou\./, `${language} ${state}: ${shown.slice(0, 200)}`);
      assert.match(shown, script[language], `${language} ${state}: not in ${language}`);
      await act(async () => tree.unmount());
    }
  }
});

test('web preview: Made for you is locked until the preview\'s ?paid=1, then renders every paid state, including stopped, full and used, and plays a public fixture', async t => {
  offerMadeForYou(t);
  const previous = process.env.EXPO_PUBLIC_PBS_PREVIEW;
  process.env.EXPO_PUBLIC_PBS_PREVIEW = '1';
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
  // The preview's own paid switch (purchases/provider.tsx): ?paid=1, remembered in this browser.
  const page = { origin: 'https://preview.example', search: '' };
  const browser = new Map<string, string>();
  Object.defineProperty(globalThis, 'location', { configurable: true, value: page });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => browser.get(k) ?? null, setItem: (k: string, v: string) => void browser.set(k, v), removeItem: (k: string) => void browser.delete(k) } });
  t.after(() => {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_PBS_PREVIEW;
    else process.env.EXPO_PUBLIC_PBS_PREVIEW = previous;
    if (location) Object.defineProperty(globalThis, 'location', location);
    else Reflect.deleteProperty(globalThis, 'location');
    Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const fetchMock = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected preview fetch'); });
  const { PREVIEW_STATES } = require('../src/madeForYou/preview') as typeof import('../src/madeForYou/preview');
  const person = { ...base, journey: 'mi-refugio' };
  // A free visitor to the preview gets the locked screen, like a free phone: the preview is not paid by itself.
  for (const state of [undefined, 'ready', 'form']) {
    const free = await mount('madeForYou', person, state ? { state } : {});
    assert.match(strings(free), /Incluida con un plan de pago/, `preview ${state ?? 'plain'} is locked without ?paid=1`);
    assert.doesNotMatch(strings(free), /Puedes pedir otra mañana|preparar mi sesión/i);
    await act(async () => free.unmount());
  }
  const player = testPlayer(audioTracks[0], null);
  const lockedListen = await mount('listen', person, { track: 'made-for-you-preview-session' });
  assert.match(strings(lockedListen), /Incluida con un plan de pago/);
  await act(async () => lockedListen.unmount());
  page.search = '?paid=1';
  const seen = new Map<string, string>();
  for (const state of PREVIEW_STATES) {
    const tree = await mount('madeForYou', person, { state });
    seen.set(state, strings(tree));
    await act(async () => tree.unmount());
  }
  assert.equal(new Set(seen.values()).size, PREVIEW_STATES.length, 'each preview state renders its own screen');
  assert.match(seen.get('stopped')!, /tu nota se borró/);
  assert.match(seen.get('tomorrow')!, /Estará lista (mañana|el \p{L}+) antes de las/u);
  assert.match(seen.get('used')!, /Puedes pedir otra mañana/);
  assert.match(seen.get('full')!, /ya no hay lugar/);
  assert.match(seen.get('ready')!, /Puedes pedir otra mañana/);
  assert.match(seen.get('ready')!, /12 min/, 'the preview shelf shows a real session length');
  assert.match(seen.get('crisis')!, /Llamar al 988/);
  const form = await mount('madeForYou', person, { state: 'form' });
  await type(form, 'Quiero descansar');
  await press(form, /preparar mi sesión/i);
  assert.match(strings(form), /vista previa/i);
  const ready = await mount('madeForYou', person, { state: 'ready' });
  await press(ready, /20/);
  assert.deepEqual(calls.pop(), ['push', { pathname: '/listen/[track]', params: { track: 'made-for-you-preview-session' } }]);
  const listen = await mount('listen', person, { track: 'made-for-you-preview-session' });
  assert.ok(texts(listen).some(line => line.endsWith(' · Escrita y narrada con IA')));
  assert.ok(texts(listen).includes('Reportar esta sesión'));
  await press(listen, es['listen.play']);
  assert.equal(player.source(), 'https://preview.example/made-for-you-preview/psalm-es.mp3');
  assert.ok(readFileSync('public/made-for-you-preview/psalm-es.mp3').length > 0);
  await act(async () => {
    for (const tree of [form, ready, listen]) tree.unmount();
    await player.dispose();
  });
  assert.equal(fetchMock.mock.callCount(), 0);
});

const readyForPaid = { ...base, journey: 'psalm-nights' } as const;

async function mountPaid(value: Settings = readyForPaid, setup?: () => void) {
  (globalThis as any).__pbsPlatform = 'ios';
  (globalThis as any).__pbsExpoConfig = { extra: { revenueCatIosKey: 'render-test-key' } };
  chatRecord = JSON.stringify({ age: value.age, token: 'render-token', installId: 'render-install' });
  storePaid = false;
  restorePaid = false;
  restoreWait = undefined;
  purchaseError = undefined;
  introPrice = null;
  listeners = new Set();
  storeUser = '$RCAnonymousID:test';
  fakePurchaseCalls.length = 0;
  setup?.();
  return mount('paid', value);
}

/** Any screen, mounted with the store reporting an active paid entitlement (the same fake store as the price screen). */
async function asPaid(render: () => Promise<ReactTestRenderer>) {
  (globalThis as any).__pbsPlatform = 'ios';
  (globalThis as any).__pbsExpoConfig = { extra: { revenueCatIosKey: 'render-test-key' } };
  chatRecord = JSON.stringify({ age: 'adult', token: 'render-token', installId: 'render-install' });
  storeUser = 'render-install';
  storePaid = true;
  listeners = new Set();
  const tree = await render();
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  return tree;
}

async function closePaid(tree: ReactTestRenderer) {
  await act(async () => tree.unmount());
  (globalThis as any).__pbsPlatform = 'web';
  storePaid = false;
  (globalThis as any).__pbsOpenURL = undefined;
}

const paidControls = (tree: ReactTestRenderer) => host(tree, 'Pressable').filter(n => n.props.accessibilityRole === 'button');
const restoreControl = (tree: ReactTestRenderer) => host(tree, 'Pressable').find(n => /restore purchases/i.test(textOf(n)))!;
const gate = (tree: ReactTestRenderer) => texts(tree).at(-1);

test('Settings opens the paid plan and its close control takes the visitor back', async () => {
  const settings = await mount('settings', readyForPaid);
  await press(settings, en['paid.offer.cta.faith']);
  assert.deepEqual(calls, [['push', '/paid']]);
  const tree = await mount('paid', readyForPaid);
  assert.match(strings(tree), /App Store prices are unavailable/i);
  assert.equal(paidControls(tree).length, 0);
  assert.equal(restoreControl(tree).props.accessibilityRole, 'link');
  assert.equal(restoreControl(tree).props.accessibilityState.disabled, true);
  const links = host(tree, 'View').find(n => n.props.style?.columnGap === 20);
  assert.equal(links?.props.style.alignItems, 'center');
  assert.doesNotMatch(strings(tree), /no trial/i);
  assert.equal(gate(tree), 'false true');
  await press(tree, /close/i);
  assert.deepEqual(calls.at(-1), ['replace', '/settings']);
});

test('the rendered paid lane discloses benefits, actual store prices, renewal terms, promises and working links in both languages', async () => {
  for (const locale of ['en', 'es'] as const) {
    const value: Settings = { ...readyForPaid, journey: locale === 'es' ? 'mi-refugio' : 'psalm-nights' };
    const tree = await mountPaid(value);
    try {
      const es = locale === 'es';
      assert.deepEqual(faithContentIssues(strings(tree)), []);
      const choices = () => radios(tree);
      assert.equal(choices().length, 2);
      const group = host(tree, 'View').find(n => n.props.role === 'radiogroup');
      assert.ok(group);
      assert.equal(group.props.style.flexDirection, 'column');
      assert.equal(host(tree, 'Text').find(n => n.props.accessibilityRole === 'header')?.props.style[0].fontSize, 30);
      assert.match(textOf(choices()[0]), /\$38\.49/);
      assert.match(textOf(choices()[1]), /\$6\.29/);
      assert.match(choices()[0].props['aria-label'], es ? /Anual.*\$38\.49.*al año/ : /Yearly.*\$38\.49.*a year/);
      assert.match(choices()[1].props['aria-label'], es ? /Mensual.*\$6\.29.*al mes/ : /Monthly.*\$6\.29.*a month/);
      assert.equal(choices()[0].props['aria-checked'], true);
      assert.match(textOf(paidControls(tree)[0]), /\$38\.49/);
      // "Apple charges … renews …" is fine print under the button: smaller than every body line, never a headline.
      const renewal = host(tree, 'Text').filter(n => /(charges|cobra) \$38\.49/.test(textOf(n)));
      assert.ok(renewal.length > 0);
      for (const n of renewal) assert.ok([n.props.style].flat(9).filter(Boolean).every((x: any) => x.fontSize === undefined || x.fontSize <= 12));
      for (const meaning of es
        ? [/recuerda/, /cada noche/, /historias anteriores/, /sin señal/, /cancela cuando quieras/, /gratis sigue siendo gratis/, /precio no sube/, /Chat bíblico ilimitado/, new RegExp(`Hasta ${PAID_CHAT_MESSAGES} mensajes al día que el servicio de IA no usa para mejorar su IA\\. Después, si dices que sí, el chat sigue en servicios de IA gratuitos que pueden usar lo que escribes, cuando estén disponibles\\.`), /24 horas/]
        : [/remembers/, /every night/, /past story/, /no signal/, /cancel any time/, /free is ever taken back/, /price never rises/, /Unlimited Bible chat/, new RegExp(`Up to ${PAID_CHAT_MESSAGES} messages a day that the AI service does not use to improve its AI\\. After that, if you say yes, chat keeps going on free AI services that may use what you type, when they are available\\.`), /24 hours/]) {
        assert.match(strings(tree), meaning);
      }
      assert.ok(texts(tree).includes(i18n.t('paid.nights', { locale })), 'the nights line is the one without made for you');
      assert.ok(!strings(tree).includes(i18n.t('paid.nightsMadeForYou', { locale })), 'own-words sessions are not sold');
      assert.doesNotMatch(strings(tree), es ? /servicios de IA gratis, que pueden usarlo para mejorar su IA/ : /free AI services first, and they may use it to improve their AI/, 'nothing you write is sent, so nothing says it is');
      await press(tree, /\$6\.29/);
      assert.equal(choices()[1].props['aria-checked'], true);
      assert.match(textOf(paidControls(tree)[0]), /\$6\.29/);
      assert.match(strings(tree), es ? /cada mes por \$6\.29/ : /monthly at \$6\.29/);
      const links: string[] = [];
      (globalThis as any).__pbsOpenURL = (url: string) => links.push(url);
      await press(tree, es ? /dos toques/ : /two taps/);
      await press(tree, es ? /términos/i : /terms/i);
      await press(tree, es ? /privacidad/i : /privacy/i);
      assert.deepEqual(links, [
        'https://apps.apple.com/account/subscriptions',
        `https://peacebestillapp.com/${es ? 'es/terminos' : 'terms'}`,
        `https://peacebestillapp.com/${es ? 'es/privacidad' : 'privacy'}`,
      ]);
      assert.ok(host(tree, 'Pressable').some(n => /restore|restaurar/i.test(textOf(n))));
    } finally { await closePaid(tree); }
  }
});

test('checkout uses the existing install identity and selected package and switches the actual feature gate', async () => {
  const tree = await mountPaid();
  try {
    assert.equal(gate(tree), 'false true');
    await press(tree, /\$6\.29/);
    await press(tree, /Start tonight: /);
    assert.deepEqual(fakePurchaseCalls, ['render-install', products.products.monthly.id]);
    assert.equal(gate(tree), 'true true');
    assert.match(strings(tree), /paid access is active/);
    assert.equal(paidControls(tree).length, 0);
  } finally { await closePaid(tree); }
});

test('restore checks the store and grants access only when paid is active', async () => {
  const tree = await mountPaid();
  try {
    await press(tree, /restore purchases/i);
    assert.equal(gate(tree), 'false true');
    assert.match(strings(tree), /didn’t find.*active subscription/);
    restorePaid = true;
    let finish!: () => void;
    restoreWait = new Promise(resolve => { finish = resolve; });
    await press(tree, /restore purchases/i);
    assert.equal(restoreControl(tree).props.accessibilityRole, 'link');
    assert.equal(restoreControl(tree).props.accessibilityState.disabled, true);
    assert.equal(restoreControl(tree).props.onPress, undefined);
    await act(async () => finish());
    assert.deepEqual(fakePurchaseCalls, ['render-install', 'restore', 'restore']);
    assert.equal(gate(tree), 'true true');
    assert.match(strings(tree), /paid access is active/);
  } finally { await closePaid(tree); }
});

test('a teen on the paywall sees each plan and price and reaches the store\'s purchase sheet; Write your own night is never promised to her', async t => {
  offerMadeForYou(t);
  for (const door of ['faith', 'mindset'] as const) {
    const person: Settings = { ...readyForPaid, age: 'teen', voice: 'plain', ...(door === 'mindset' ? { door, journey: 'imagination-nights' } : {}) };
    const tree = await mountPaid(person);
    try {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      assert.equal(host(tree, 'Redirect').length, 0, `${door}: she stays`);
      assert.match(strings(tree), /\$\d/, `${door}: the price`);
      assert.ok(!strings(tree).includes(en['paid.ownNight']), `${door}: ${strings(tree)}`);
      assert.ok(!strings(tree).includes(en['paid.chat']), `${door}: a teen is never told the chat remembers`);
      // No route that takes her words may train on them: her plan screen says so, and never the adult words.
      for (const key of ['paid.noTrainingTeen', 'paid.madeForYouNoteTeen'] as const) assert.ok(strings(tree).includes(en[key]), `${door}: ${key}`);
      assert.ok(strings(tree).includes(en['paid.fairUseTeen'].replace('%{count}', '50')), `${door}: the teen limit line`);
      assert.doesNotMatch(strings(tree), /may use|use what you type to improve/, `${door}: ${strings(tree)}`);
      await press(tree, /Start tonight: /);
      assert.deepEqual(fakePurchaseCalls, ['render-install', products.products.yearly.id], `${door}: the store is asked to sell it`);
    } finally { await closePaid(tree); }
  }
});


test('an adult on the paywall reads the owner\'s sentence about training in every state the screen opens in', async t => {
  offerMadeForYou(t);
  const store = (globalThis as any).__pbsPurchases;
  const real = store.getOfferings;
  // Prices loaded, still loading, and never loaded.
  const states = { loaded: real, loading: () => new Promise(() => {}), failed: async () => { throw new Error('offline'); } };
  try {
    for (const door of ['faith', 'mindset'] as const) {
      for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
        for (const [state, offerings] of Object.entries(states)) {
          const where = `${door} ${language} ${state}`;
          const line = (key: string) => i18n.t(key as 'paid.fairUse', { locale: language, count: 50 });
          store.getOfferings = offerings;
          const journey = door === 'mindset' ? 'imagination-nights' : 'psalm-nights';
          const tree = await mountPaid({ ...readyForPaid, age: 'adult', door, language, journey });
          try {
            await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
            const shown = texts(tree);
            assert.equal(strings(tree).includes('$38.49'), state === 'loaded', `${where}: the prices`);
            assert.ok(shown.includes(line('paid.fairUse')), `${where}: the owner's sentence`);
            assert.ok(shown.includes(line('paid.madeForYouNote')), `${where}: the own-words note`);
            assert.equal(shown.indexOf(line('paid.madeForYouNote')), shown.indexOf(line('paid.nightsMadeForYou')) + 1, `${where}: under its bullet`);
            for (const gone of ['paid.noTraining', 'paid.noTrainingTeen', 'paid.fairUseTeen', 'paid.madeForYouNoteTeen']) {
              assert.ok(!strings(tree).includes(line(gone)), `${where}: ${gone}`);
            }
          } finally { await closePaid(tree); }
        }
      }
    }
  } finally { store.getOfferings = real; }
});

test('Made for you: the line under a teen\'s note says AI services do not train on it; an adult\'s is unchanged', async t => {
  offerMadeForYou(t);
  const { MadeForYouScreen } = require('../src/madeForYou/Screen') as typeof import('../src/madeForYou/Screen');
  type Api = NonNullable<React.ComponentProps<typeof MadeForYouScreen>['api']>;
  const api = { async list() { return { ready: [], pending: null, ended: null, requestedToday: false, next: Date.now() + 3_600_000 }; } } as unknown as Api;
  for (const age of ['teen', 'adult'] as const) {
    let tree!: ReactTestRenderer;
    const props = { paid: true, context: { age, lang: 'en', door: 'mindset', kind: 'imagination' } as const, close: () => {}, plans: () => {}, play: () => {}, api };
    await act(async () => { tree = create(<MadeForYouScreen {...props} />); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    assert.ok(strings(tree).includes(en[age === 'teen' ? 'madeForYou.privacyTeen' : 'madeForYou.privacy']), `${age}: ${strings(tree)}`);
    if (age === 'teen') assert.ok(!strings(tree).includes(en['madeForYou.privacy']));
    await act(async () => tree.unmount());
  }
});

test('Ask to Buy leaves paid access locked until the RevenueCat listener reports approval', async () => {
  const tree = await mountPaid({ ...readyForPaid, age: 'teen' }, () => { purchaseError = '20'; });
  try {
    await press(tree, /Start tonight: /);
    assert.deepEqual(fakePurchaseCalls, ['render-install', products.products.yearly.id]);
    assert.ok(strings(tree).includes(en['paid.askToBuy']), strings(tree));
    assert.equal(gate(tree), 'false true');
    assert.equal(paidControls(tree).length, 0);
    await act(async () => listeners.forEach(fn => fn(customerInfo(true))));
    assert.equal(gate(tree), 'true true');
    assert.ok(!strings(tree).includes(en['paid.askToBuy']), strings(tree));
  } finally { await closePaid(tree); }
});

test('a pending purchase leaves paid access locked until the RevenueCat listener reports approval', async () => {
  const tree = await mountPaid(readyForPaid, () => { purchaseError = '20'; });
  try {
    await press(tree, /Start tonight: /);
    assert.deepEqual(fakePurchaseCalls, ['render-install', products.products.yearly.id]);
    assert.match(strings(tree), /still confirming your purchase/);
    assert.equal(gate(tree), 'false true');
    assert.equal(paidControls(tree).length, 0);
    await act(async () => listeners.forEach(fn => fn(customerInfo(true))));
    assert.equal(gate(tree), 'true true');
    assert.doesNotMatch(strings(tree), /still confirming your purchase/);
  } finally { await closePaid(tree); }
});

test('failure leaves the free lane in place and makes checkout available again', async () => {
  const tree = await mountPaid({ ...readyForPaid, language: 'es' }, () => { purchaseError = '2'; });
  try {
    await press(tree, /Empieza esta noche: /);
    assert.match(strings(tree), /completar la compra/i);
    assert.equal(gate(tree), 'false true');
    purchaseError = undefined;
    await press(tree, /Empieza esta noche: /);
    assert.equal(gate(tree), 'true true');
  } finally { await closePaid(tree); }
});

test('a storefront with an introductory offer cannot present a no-trial checkout', async () => {
  const tree = await mountPaid(readyForPaid, () => { introPrice = {}; });
  try {
    assert.match(strings(tree), /prices are unavailable/);
    assert.equal(paidControls(tree).length, 0);
    assert.equal(gate(tree), 'false true');
    introPrice = null;
    await press(tree, /try again/i);
    assert.match(textOf(paidControls(tree)[0]), /\$38\.49/);
  } finally { await closePaid(tree); }
});

const onAndroid = (extra: Record<string, string> = { revenueCatAndroidKey: 'render-test-key' }) => () => {
  (globalThis as any).__pbsPlatform = 'android';
  (globalThis as any).__pbsExpoConfig = { extra };
};
const PLAY_SUBSCRIPTIONS = 'https://play.google.com/store/account/subscriptions?package=com.peacebestillapp.mobile';

test('on Android the paid lane sells the Google Play plans with Google Play\'s own terms and cancel page, in both languages', async () => {
  for (const language of ['en', 'es'] as const) {
    const es = language === 'es';
    const tree = await mountPaid({ ...readyForPaid, language, journey: es ? 'mi-refugio' : 'psalm-nights' }, onAndroid());
    try {
      assert.match(textOf(radios(tree)[0]), /\$38\.49/);
      assert.match(textOf(radios(tree)[1]), /\$6\.29/);
      assert.match(strings(tree), es ? /Google Play cobra \$38\.49.*cada año/ : /Google Play charges \$38\.49.*Renews yearly/);
      assert.match(strings(tree), es ? /cuenta de Google Play/ : /Google Play account/);
      assert.doesNotMatch(strings(tree), /Apple|App Store/);
      const links: string[] = [];
      (globalThis as any).__pbsOpenURL = (url: string) => links.push(url);
      await press(tree, es ? /dos toques/ : /two taps/);
      assert.deepEqual(links, [PLAY_SUBSCRIPTIONS]);
      await press(tree, /\$6\.29/);
      await press(tree, es ? /Empieza esta noche: / : /Start tonight: /);
      assert.deepEqual(fakePurchaseCalls, ['render-install', `${products.products.monthly.id}:${products.products.monthly.playBasePlan}`]);
      assert.equal(gate(tree), 'true true');
    } finally { await closePaid(tree); }
  }
});

test('on Android only the Play key and Play base plans open checkout: the iPhone key or an Apple-shaped id is never offered', async () => {
  const tree = await mountPaid(readyForPaid, onAndroid({ revenueCatIosKey: 'render-test-key' }));
  try {
    assert.match(strings(tree), /Google Play prices are unavailable/);
    assert.equal(paidControls(tree).length, 0);
    assert.equal(gate(tree), 'false true');
  } finally { await closePaid(tree); }
  const { plansFrom } = require('../src/purchases/revenuecat') as typeof import('../src/purchases/revenuecat');
  const offering = (android: boolean) => {
    (globalThis as any).__pbsPlatform = android ? 'android' : 'ios';
    // The fake packages carry only the fields plansFrom reads.
    const value = { current: { identifier: products.offering, availablePackages: [packageFor('monthly'), packageFor('yearly')] } } as unknown as Parameters<typeof plansFrom>[0];
    (globalThis as any).__pbsPlatform = 'web';
    return value;
  };
  assert.ok(plansFrom(offering(true), 'android'));
  assert.equal(plansFrom(offering(false), 'android'), null, 'Apple ids on a Play storefront');
  assert.equal(plansFrom(offering(true), 'ios'), null, 'Play ids on an Apple storefront');
});

test('a store reviewer\'s code opens the paid plan only when the server and RevenueCat both say so, and the box shows only during a review', async () => {
  try {
    reviewWindow = false;
    let tree = await mountPaid(readyForPaid, onAndroid());
    await settle();
    assert.doesNotMatch(strings(tree), /App review code|Have a review code/);
    await closePaid(tree);
    // An iPhone never shows it, even while a Play review window is open (App Store Guideline 3.1.1).
    reviewWindow = true;
    tree = await mountPaid();
    await settle();
    assert.doesNotMatch(strings(tree), /App review code|Have a review code/);
    assert.equal(host(tree, 'TextInput').length, 0);
    await closePaid(tree);

    reviewWindow = true;
    reviewCodes.length = 0;
    tree = await mountPaid(readyForPaid, onAndroid());
    try {
      await settle();
      // Collapsed: one quiet link under the plans, no field, until the reviewer asks for it.
      assert.match(strings(tree), /Have a review code\?/);
      assert.doesNotMatch(strings(tree), /App review code/);
      assert.equal(host(tree, 'TextInput').length, 0);
      await press(tree, /Have a review code\?/);
      assert.match(strings(tree), /App review code/);
      const code = (value: string) => act(async () => host(tree, 'TextInput').find(n => n.props.accessibilityLabel === 'App review code')!.props.onChangeText(value));
      await code('12a3456789');
      assert.equal(host(tree, 'Pressable').find(n => /Use this code/.test(textOf(n)))!.props.disabled, true, 'only 10 digits can be sent');
      const attempt = async (answer: () => Response | Promise<Response>, expected: RegExp | null) => {
        reviewAnswer = answer;
        await code('4829137065');
        await press(tree, /Use this code/);
        if (expected) assert.match(strings(tree), expected);
      };
      await attempt(() => Response.json({ error: 'WRONG_CODE' }, { status: 403 }), /That code didn’t work/);
      await attempt(() => Response.json({ error: 'USED_UP' }, { status: 403 }), /used on too many devices/);
      await attempt(() => Response.json({ error: 'SLOW_DOWN' }, { status: 429 }), /Too many tries/);
      await attempt(() => Response.json({ error: 'TRY_AGAIN' }, { status: 503 }), /couldn’t open the paid plan/);
      await attempt(() => { throw new TypeError('Network request failed'); }, /couldn’t open the paid plan/);
      // The server said yes but RevenueCat does not report the plan: still locked.
      await attempt(() => Response.json({ unlocked: true }), /couldn’t open the paid plan/);
      assert.equal(gate(tree), 'false true');
      await attempt(() => { storePaid = true; return Response.json({ unlocked: true }); }, /paid access is active/);
      assert.equal(gate(tree), 'true true');
      assert.doesNotMatch(strings(tree), /App review code|Have a review code/);
      assert.deepEqual(reviewCodes, Array(7).fill('4829137065'));
      assert.ok(fakePurchaseCalls.includes('render-install'), 'the store is logged in as the install that got the grant');
      assert.ok(fakePurchaseCalls.includes('invalidate'), 'RevenueCat is asked again, not its cache');
    } finally { await closePaid(tree); }
  } finally {
    reviewWindow = false;
    reviewAnswer = () => new Response('{}', { status: 404 });
  }
});

test('a first purchase provisions and persists the shared install identity before reaching the store', async () => {
  const fetch = globalThis.fetch;
  const requests: string[] = [];
  globalThis.fetch = async (url, options) => {
    // The review-window question (store reviewers only) is anonymous: no token, no body, so it makes no identity.
    if (String(url).endsWith('/api/review')) {
      assert.equal(options?.body, undefined);
      assert.equal(new Headers(options?.headers).get('authorization'), null);
      return Response.json({ error: 'NOT_FOUND' }, { status: 404 });
    }
    requests.push(String(url));
    assert.deepEqual(JSON.parse(String(options?.body)), { age: 'adult' });
    return Response.json({ token: 'new-token', installId: 'new-install' });
  };
  const tree = await mountPaid(readyForPaid, () => { chatRecord = null; });
  try {
    assert.deepEqual(requests, []);
    assert.equal(chatRecord, null, 'opening the price screen makes no install identity');
    await press(tree, /Start tonight: /);
    assert.match(requests[0], /\/token$/);
    assert.equal(requests.length, 1);
    assert.deepEqual(JSON.parse(chatRecord!), { token: 'new-token', age: 'adult', installId: 'new-install' });
    assert.deepEqual(fakePurchaseCalls, ['new-install', products.products.yearly.id]);
    assert.equal(gate(tree), 'true true');
  } finally {
    globalThis.fetch = fetch;
    await closePaid(tree);
  }
});

test('the web preview shows configured prices and renewal terms without opening checkout or granting access', async () => {
  const previous = process.env.EXPO_PUBLIC_PBS_PREVIEW;
  process.env.EXPO_PUBLIC_PBS_PREVIEW = '1';
  fakePurchaseCalls.length = 0;
  try {
    for (const language of ['en', 'es'] as const) {
      const es = language === 'es';
      const tree = await mount('paid', { ...readyForPaid, language });
      const previewLabel = es ? /vista previa/i : /preview/i;
      try {
        const [yearly, monthly] = radios(tree);
        assert.match(textOf(yearly), /\$39\.99/);
        assert.match(textOf(yearly), /\$3\.33/);
        assert.match(textOf(monthly), /\$7\.99/);
        assert.match(textOf(paidControls(tree)[0]), previewLabel);
        assert.match(textOf(paidControls(tree)[0]), /\$39\.99/);
        const yearlyDisclosure = es
          ? /cobra \$39\.99 al confirmar\. Se renueva cada año por \$39\.99; cancela/i
          : /charges \$39\.99 when you confirm\. Renews yearly at \$39\.99; cancel any time/i;
        assert.ok(texts(tree).some(line => yearlyDisclosure.test(line)));
        const note = es ? /no se cobra nada/i : /nothing is charged/i;
        assert.ok(!texts(tree).some(line => note.test(line)), 'no note before the tap');
        await press(tree, previewLabel);
        assert.deepEqual(fakePurchaseCalls, []);
        assert.equal(gate(tree), 'false true');
        assert.ok(texts(tree).some(line => note.test(line)), 'the preview join says what happened, never a dead tap');
        const restore = host(tree, 'Pressable').find(n => (es ? /restaurar compras/i : /restore purchases/i).test(textOf(n)));
        assert.ok(restore);
        assert.equal(restore.props.accessibilityRole, 'link');
        assert.equal(restore.props['aria-disabled'], true);
        assert.equal(restore.props.onPress, undefined);
        await press(tree, /\$7\.99/);
        assert.match(textOf(paidControls(tree)[0]), /\$7\.99/);
        const monthlyDisclosure = es
          ? /cobra \$7\.99 al confirmar\. Se renueva cada mes por \$7\.99; cancela cuando quieras/i
          : /charges \$7\.99 when you confirm\. Renews monthly at \$7\.99; cancel any time/i;
        assert.ok(texts(tree).some(line => monthlyDisclosure.test(line)));
      } finally { await closePaid(tree); }
    }
  } finally {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_PBS_PREVIEW;
    else process.env.EXPO_PUBLIC_PBS_PREVIEW = previous;
  }
});

test('the web preview\'s paid switch opens the paid screens there, and only there', async () => {
  const shelfNow = shelf('plain', 'adult');
  const yesterday = pastStories(shelfNow, new Date())[0].story.title;
  const kept = new Map<string, string>();
  const fakeStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  const previous = process.env.EXPO_PUBLIC_PBS_PREVIEW;
  (globalThis as any).localStorage = fakeStorage;
  const person = { ...base, journey: 'psalm-nights' };
  const archive = async () => strings(await mount('dailyPage', person, { page: 'stories' }));
  try {
    // The preview build, opened with ?paid=1: the archive opens, and the choice is remembered without the query.
    process.env.EXPO_PUBLIC_PBS_PREVIEW = '1';
    (globalThis as any).location = { search: '?paid=1' };
    assert.ok((await archive()).includes(yesterday), 'step 1');
    (globalThis as any).location = { search: '' };
    assert.ok((await archive()).includes(yesterday), 'step 2');
    // A phone build ignores the flag even when it is set and the variable leaks in.
    (globalThis as any).__pbsPlatform = 'ios';
    assert.ok(!(await archive()).includes(yesterday), 'step 3');
    (globalThis as any).__pbsPlatform = 'web';
    // A web build that is not the preview ignores it too.
    delete process.env.EXPO_PUBLIC_PBS_PREVIEW;
    assert.ok(!(await archive()).includes(yesterday), 'step 4');
    // ?paid=0 turns it off again in the preview.
    process.env.EXPO_PUBLIC_PBS_PREVIEW = '1';
    (globalThis as any).location = { search: '?paid=0' };
    assert.ok(!(await archive()).includes(yesterday), 'step 5');
    assert.equal(kept.size, 0);
  } finally {
    delete (globalThis as any).localStorage;
    delete (globalThis as any).location;
    (globalThis as any).__pbsPlatform = 'web';
    if (previous === undefined) delete process.env.EXPO_PUBLIC_PBS_PREVIEW;
    else process.env.EXPO_PUBLIC_PBS_PREVIEW = previous;
  }
});

// Lane 5N: the free lane's sleep nights. A whispered Psalm Night / Imagination Night is free the first night, then
// one a week; paid plays every night. Bible chapters stay free whatever the count.
const sleepTrack = (kind: 'psalm-night' | 'imagination-night', lang: 'en' | 'es'): Track => ({
  file: `${lang}/${kind}/render-${kind}.m4a`, kind, lang, seconds: 900, voice: 'kokoro:af_nicole',
  titles: { [lang]: kind === 'psalm-night' ? (lang === 'es' ? 'Salmo 23' : 'Psalm 23') : 'Living in the end' },
  sha256: (kind === 'psalm-night' ? 'a' : 'b').repeat(63) + (lang === 'en' ? '1' : '2'),
  ref: `content/${kind === 'psalm-night' ? 'psalm-nights' : 'imagination-nights'}/${lang}/render.json#render`,
} as Track);

async function nightPlayer(track: Track, value: Settings, baseUrl: string | null = audioBase, offline = false) {
  publishedTracks = [...audioTracks, track];
  const player = testPlayer(track, baseUrl, 0, undefined, offline);
  saved = JSON.stringify(value);
  const Ready = () => useSettings().ready ? <PurchasesProvider><NowPlaying track={track} close={() => undefined} /></PurchasesProvider> : null;
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><Ready /></SettingsProvider>); });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  return { tree, player, async close() { await act(async () => tree.unmount()); await player.dispose(); } };
}
const daysAgo = (n: number) => nightOf(new Date(Date.now() - n * 86_400_000));

test('an open night shows a teen the download-with-a-plan note an adult sees', async () => {
  for (const age of ['teen', 'adult'] as const) {
    nightsRecord = null;
    const s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, journey: 'psalm-nights', age, voice: 'plain' });
    try {
      assert.ok(button(s.tree, en['listen.play']), `${age}: the first night is open`);
      assert.ok(strings(s.tree).includes(en['listen.paidDownload']), `${age}: ${strings(s.tree)}`);
    } finally { await s.close(); }
  }
});

test('a free listener gets the first night, then one a week, and a used week shows the next free night and the paid lane', async () => {
  const track = sleepTrack('psalm-night', 'en');
  const person: Settings = { ...base, journey: 'psalm-nights' };
  // First night ever: plays, and is counted once even when started again the same night.
  let s = await nightPlayer(track, person);
  try {
    await press(s.tree, en['listen.play']);
    assert.ok(button(s.tree, en['listen.pause']));
    assert.deepEqual(JSON.parse(nightsRecord!), [nightOf(new Date())]);
  } finally { await s.close(); }
  // The weekly night after the first: still free.
  nightsRecord = JSON.stringify([daysAgo(1)]);
  s = await nightPlayer(track, person);
  try {
    await press(s.tree, en['listen.play']);
    assert.deepEqual(JSON.parse(nightsRecord!), [daysAgo(1), nightOf(new Date())]);
  } finally { await s.close(); }
  // This week's night is used (3 nights ago): no play button, the date of the next free night, and the price screen.
  nightsRecord = JSON.stringify([daysAgo(10), daysAgo(3)]);
  s = await nightPlayer(track, person);
  try {
    assert.equal(button(s.tree, en['listen.play']), undefined);
    // Counted from tonight's night, which starts at 6 AM: before 6 AM it is still last night (the CI clock is UTC,
    // so between midnight and 6 AM the calendar date and the night differ).
    const [y, m, d] = nightOf(new Date()).split('-').map(Number);
    const next = new Date(y, m - 1, d + 4);
    const day = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(next.getFullYear(), next.getMonth(), next.getDate()));
    assert.ok(texts(s.tree).includes(i18n.t('listen.nextFreeNight', { locale: 'en', day })), strings(s.tree));
    assert.ok(!texts(s.tree).includes(en['listen.psalmAllowance']));
    await press(s.tree, en['listen.seePlans']);
    assert.deepEqual(calls.at(-1), ['push', '/paid']);
    assert.deepEqual(faithContentIssues(strings(s.tree)), []);
  } finally { await s.close(); }
  // Seven nights on, the week is free again.
  nightsRecord = JSON.stringify([daysAgo(10), daysAgo(7)]);
  s = await nightPlayer(track, person);
  try { assert.ok(button(s.tree, en['listen.play'])); } finally { await s.close(); }
});

test('a teen who has used this week\'s night is told when the next one opens and offered the plan, like an adult', async () => {
  for (const age of ['teen', 'adult'] as const) {
    nightsRecord = JSON.stringify([daysAgo(10), daysAgo(3)]);
    const s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, journey: 'psalm-nights', age, voice: 'plain' });
    try {
      // ok(), not equal(): printing a whole screen node on failure runs the machine out of memory.
      assert.ok(!button(s.tree, en['listen.play']), 'the week is used');
      assert.ok(button(s.tree, en['listen.seePlans']), `${age}: the way to the plans`);
      const [y, m, d] = nightOf(new Date()).split('-').map(Number);
      const next = new Date(y, m - 1, d + 4);
      const day = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(next.getFullYear(), next.getMonth(), next.getDate()));
      assert.ok(texts(s.tree).includes(i18n.t('listen.nextFreeNight', { locale: 'en', day })), strings(s.tree));
      assert.ok(texts(s.tree).includes(en['listen.everyNight']), `${age}: ${strings(s.tree)}`);
    } finally { await s.close(); }
  }
});

test('the locked night names the next free date in the app language, not in English', async () => {
  for (const language of ['ko', 'zh-Hans', 'zh-Hant'] as const) {
    nightsRecord = JSON.stringify([daysAgo(10), daysAgo(3)]);
    const s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, language, journey: 'psalm-nights', age: 'teen', voice: 'plain' });
    try {
      const [y, m, d] = nightOf(new Date()).split('-').map(Number);
      const day = new Intl.DateTimeFormat(language, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(y!, m! - 1, d! + 4));
      assert.ok(texts(s.tree).includes(i18n.t('listen.nextFreeNight', { locale: language, day })), `${language}: ${strings(s.tree)}`);
    } finally { await s.close(); }
  }
});

test('a subscriber plays every night without spending free nights; after the plan ends tonight is still free; Bible chapters never count', async () => {
  nightsRecord = JSON.stringify([daysAgo(10), daysAgo(1)]);
  asSubscriber();
  for (let night = 0; night < 5; night++) {
    const s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, journey: 'psalm-nights' });
    try {
      await press(s.tree, en['listen.play']);
      assert.ok(!texts(s.tree).includes(en['listen.psalmWeekly']));
    } finally { await s.close(); }
  }
  assert.deepEqual(JSON.parse(nightsRecord!), [daysAgo(10), daysAgo(1)], 'paid nights are not taken from the free week');
  // The plan lapses: the free week is exactly as it was, so the next free night is still hers.
  nightsRecord = JSON.stringify([daysAgo(10), daysAgo(8)]);
  storePaid = false;
  let s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, journey: 'psalm-nights' });
  try { assert.ok(button(s.tree, en['listen.play'])); } finally { await s.close(); (globalThis as any).__pbsPlatform = 'web'; }
  nightsRecord = JSON.stringify([daysAgo(10), daysAgo(1)]);
  const chapter = audioTracks.find(track => track.kind === 'bible' && track.lang === 'en')!;
  s = await nightPlayer(chapter, { ...base, journey: 'psalm-nights' });
  try {
    await press(s.tree, en['listen.play']);
    assert.deepEqual(JSON.parse(nightsRecord!), [daysAgo(10), daysAgo(1)], 'a Bible chapter is not a sleep night');
    assert.ok(!strings(s.tree).includes(en['listen.seePlans']));
  } finally { await s.close(); }
});

test('a subscriber never sees the free lane lock while the store is still answering', async () => {
  nightsRecord = JSON.stringify([daysAgo(10), daysAgo(2)]);
  asSubscriber();
  let answer!: () => void;
  customerInfoWait = new Promise(resolve => { answer = resolve; });
  const s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, journey: 'psalm-nights' });
  try {
    assert.ok(!strings(s.tree).includes(en['listen.seePlans']), 'no lock before the store answers');
    assert.ok(!texts(s.tree).some(text => text.startsWith('Your next free night')));
    assert.equal(button(s.tree, en['listen.play'])?.props.disabled, true, 'play waits for the answer');
    await act(async () => { answer(); await new Promise(resolve => setTimeout(resolve, 0)); });
    assert.ok(!strings(s.tree).includes(en['listen.seePlans']));
    await press(s.tree, en['listen.play']);
  } finally { customerInfoWait = undefined; await s.close(); (globalThis as any).__pbsPlatform = 'web'; }
});

test('a session that fails to start does not spend the night', async () => {
  nightsRecord = JSON.stringify([daysAgo(10)]);
  const s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, journey: 'psalm-nights' }, null);
  try {
    await press(s.tree, en['listen.play']);
    assert.deepEqual(JSON.parse(nightsRecord!), [daysAgo(10)]);
    assert.ok(texts(s.tree).includes(en['listen.psalmWeekly']), 'after the first night the line says one a week');
  } finally { await s.close(); }
});

test('the used-night screen speaks Spanish in Mi Refugio and keeps the Mindset door free of faith words; under 13 sees no pitch and no price link', async () => {
  const used = () => { nightsRecord = JSON.stringify([daysAgo(20), daysAgo(2)]); };
  used();
  let s = await nightPlayer(sleepTrack('psalm-night', 'es'), { ...base, language: 'es', voice: 'spanish', journey: 'mi-refugio' });
  try {
    assert.ok(strings(s.tree).includes(es['listen.everyNight']));
    assert.ok(texts(s.tree).some(text => /^Tu próxima noche gratis es el [a-záéíóú]+ \d{1,2} de [a-z]+\.$/.test(text)), strings(s.tree));
    await press(s.tree, es['listen.seePlans']);
  } finally { await s.close(); }
  used();
  s = await nightPlayer(sleepTrack('imagination-night', 'en'), { ...base, door: 'mindset', journey: 'imagination-nights' });
  try {
    assert.ok(strings(s.tree).includes(en['listen.everyNight']));
    assert.doesNotMatch(strings(s.tree), /\b(bible|scripture|god|psalm|kjv|prayer|church|jesus|verse)\b/i);
  } finally { await s.close(); }
  used();
  s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, age: 'child', journey: 'psalm-nights' });
  try {
    assert.ok(texts(s.tree).some(text => text.startsWith('Your next free night')));
    assert.ok(!strings(s.tree).includes(en['listen.everyNight']), 'no subscription pitch to a child');
    assert.ok(!strings(s.tree).includes(en['listen.paidDownload']), 'no download pitch to a child either');
    assert.ok(!strings(s.tree).includes(en['listen.seePlans']));
  } finally { await s.close(); }
});

test('a first launch offline: the store never answers, the free night still works, and a failed start says it needs a connection', async () => {
  asSubscriber(false);
  const failing = (globalThis as any).__pbsPurchases.getCustomerInfo;
  (globalThis as any).__pbsPurchases.getCustomerInfo = async () => { throw new Error('offline'); };
  try {
    for (const [locale, value, track] of [
      ['en', { ...base, journey: 'psalm-nights' }, sleepTrack('psalm-night', 'en')],
      ['es', { ...base, language: 'es', voice: 'spanish', journey: 'mi-refugio' }, sleepTrack('psalm-night', 'es')],
    ] as const) {
      nightsRecord = null;
      const strings_ = locale === 'es' ? es : en;
      const s = await nightPlayer(track, value as Settings, audioBase, true);
      try {
        await press(s.tree, strings_['listen.play']);
        assert.ok(texts(s.tree).includes(strings_['listen.playFailedNetwork']), strings(s.tree));
        assert.equal(nightsRecord, null, 'a start that failed costs no night');
      } finally { await s.close(); }
    }
  } finally { (globalThis as any).__pbsPurchases.getCustomerInfo = failing; (globalThis as any).__pbsPlatform = 'web'; }
});

test('the used-week screen has one subscription line and one button', async () => {
  nightsRecord = JSON.stringify([daysAgo(10), daysAgo(2)]);
  const s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, journey: 'psalm-nights' });
  try {
    assert.ok(strings(s.tree).includes(en['listen.everyNight']));
    assert.ok(!strings(s.tree).includes(en['listen.paidDownload']));
  } finally { await s.close(); }
});

test('only the web preview workflow turns the preview on; no store or phone build config can', () => {
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(`${dir}/${e.name}`)) : [`${dir}/${e.name}`]);
  const configs = [...walk('../.github/workflows'), 'app.config.ts', 'package.json', ...['eas.json', 'app.json'].filter(f => existsSync(f))];
  const setters = configs.filter(file => /EXPO_PUBLIC_PBS_PREVIEW/.test(readFileSync(file, 'utf8')));
  // The two that build a web preview: the published one, and the one the store pictures are captured from.
  const web = ['../.github/workflows/mobile-preview.yml', '../.github/workflows/store-shots.yml'];
  assert.deepEqual(setters.sort(), web);
  for (const file of web) {
    const workflow = readFileSync(file, 'utf8');
    assert.match(workflow, /expo export --platform web|preview:web/);
    assert.doesNotMatch(workflow, /eas (build|submit)|xcodebuild|gradlew|expo prebuild/);
  }
});

test('a topic picked behind one door never leaks into the other: no stray "More on" heading, day by day instead', async () => {
  const faith = { ...base, journey: 'psalm-nights' };
  const mindset = { ...base, door: 'mindset', journey: 'imagination-nights' };
  const heading = (topic: string) => en['declaration.inTopic'].replace('%{topic}', topic);
  const pick = async (person: object, topic: string) => {
    const tree = await asPaid(() => mount('dailyPage', person, { page: 'declaration' }));
    try { await press(tree, topic); assert.ok(strings(tree).includes(heading(topic))); } finally { await closePaid(tree); }
  };
  const other = async (person: object, stray: string) => {
    const tree = await asPaid(() => mount('dailyPage', person, { page: 'declaration' }));
    try {
      assert.ok(!strings(tree).includes(heading(stray)));
      assert.ok(!strings(tree).includes(en['declaration.inTopic'].split('%{topic}')[0].trim() + ' '));
      assert.deepEqual(checked(tree), [en['declaration.anyTopic']]);
    } finally { await closePaid(tree); }
  };
  await pick(faith, en['declaration.topic.peace']);
  await other(mindset, en['declaration.topic.peace']);
  await pick(mindset, en['declaration.topic.calm']);
  await other(faith, en['declaration.topic.calm']);
  // Back behind its own door, the saved topic still holds.
  const again = await asPaid(() => mount('dailyPage', mindset, { page: 'declaration' }));
  try { assert.ok(strings(again).includes(heading(en['declaration.topic.calm']))); } finally { await closePaid(again); }
  const reset = await asPaid(() => mount('dailyPage', mindset, { page: 'declaration' }));
  try { await press(reset, en['declaration.anyTopic']); } finally { await closePaid(reset); }
});

test('a screen that throws shows the calm error screen in the app language, and Try again retries', async () => {
  const { ErrorBoundary } = screens.root as { ErrorBoundary: (props: { error: Error; retry: () => Promise<void> }) => React.ReactElement };
  assert.equal(typeof ErrorBoundary, 'function', 'app/_layout.tsx exports the route error boundary');
  for (const locale of ['en', 'es'] as const) {
    i18n.locale = locale;
    const strings_ = locale === 'es' ? es : en;
    let retried = 0;
    let tree!: ReactTestRenderer;
    await act(async () => { tree = create(<ErrorBoundary error={new Error('boom')} retry={async () => { retried++; }} />); });
    assert.ok(texts(tree).includes(strings_['error.crash.title']));
    assert.ok(texts(tree).includes(strings_['error.crash.body']));
    assert.doesNotMatch(strings(tree), /boom|Error/, 'no internals shown');
    await press(tree, strings_['error.crash.retry']);
    assert.equal(retried, 1);
    await act(async () => tree.unmount());
  }
  i18n.locale = 'en';
});

// The daily reminder: a fake phone with a real schedule (one entry per id) and a permission that answers once.
const reminders = require('../src/reminders') as typeof import('../src/reminders');
const { REMINDER_KEY, IDS_369 } = require('../src/reminders/reminder') as typeof import('../src/reminders/reminder');
function notificationPhone(permission: 'granted' | 'denied' | 'undetermined' = 'undetermined', answer: 'granted' | 'denied' = 'granted') {
  const status = (s: string) => ({ granted: s === 'granted', canAskAgain: s === 'undetermined', status: s });
  const phone = {
    permission, asked: 0, booked: 0, schedule: new Map<string, { content: { body: string }; trigger: object }>(),
    getPermissionsAsync: async () => status(phone.permission),
    requestPermissionsAsync: async () => { phone.asked++; phone.permission = answer; return status(answer); },
    getAllScheduledNotificationsAsync: async () => [...phone.schedule.keys()].map(identifier => ({ identifier })),
    cancelScheduledNotificationAsync: async (identifier: string) => { phone.schedule.delete(identifier); },
    scheduleNotificationAsync: async ({ identifier, content, trigger }: { identifier: string; content: { body: string }; trigger: object }) => {
      phone.booked++; phone.schedule.set(identifier, { content, trigger }); return identifier;
    },
  };
  (globalThis as any).__pbsNotifications = phone;
  return phone;
}
/** A fresh app open on the same phone: the saved reminder record stays, the in-memory copy and the once-per-open sync reset. */
const reopen = () => reminders.resetReminderForTests();
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
const onPhone = () => { (globalThis as any).__pbsPlatform = 'ios'; };
beforeEach(() => { reopen(); local.delete(REMINDER_KEY); notificationPhone(); });

test('the reminder offer never shows on first launch; after a finished session it does, in the journey language; "Not now" waits a week', async () => {
  onPhone();
  const person = { ...base, journey: 'psalm-nights' };
  const first = await mount('today', person);
  await settle();
  assert.ok(!strings(first).includes(en['reminder.offer.title.evening']), 'first launch: no offer');
  await act(async () => first.unmount());
  await reminders.markFirstValue();
  const after = await mount('today', person);
  await settle();
  assert.ok(strings(after).includes(en['reminder.offer.title.evening']));
  assert.ok(strings(after).includes('8:30 PM'), 'the offer names the evening time');
  assert.equal((globalThis as any).__pbsNotifications.asked, 0, 'our own pre-ask comes before the phone\'s prompt');
  await press(after, en['reminder.offer.notNow']);
  assert.ok(!strings(after).includes(en['reminder.offer.title.evening']));
  await act(async () => after.unmount());
  reopen();
  const tomorrow = await mount('today', person);
  await settle();
  assert.ok(!strings(tomorrow).includes(en['reminder.offer.title.evening']), '"Not now" holds across a reopen');
  assert.ok(JSON.parse(local.get(REMINDER_KEY)!).notNowAt > 0);
  await act(async () => tomorrow.unmount());
  reopen();
  local.set(REMINDER_KEY, JSON.stringify({ on: false, firstValueAt: 1 }));
  const spanish = await mount('today', { ...base, journey: 'mi-refugio', voice: 'spanish' });
  await settle();
  assert.ok(strings(spanish).includes(es['reminder.offer.title.evening']), 'Mi Refugio asks in Spanish');
  await act(async () => spanish.unmount());
});

test('"Turn on the reminder" asks the phone once and books exactly one daily reminder; reopening never stacks a second', async () => {
  onPhone();
  const phone = notificationPhone();
  await reminders.markFirstValue();
  const person = { ...base, journey: 'psalm-nights' };
  const today = await mount('today', person);
  await settle();
  await press(today, en['reminder.offer.yes']);
  await settle();
  assert.equal(phone.asked, 1);
  assert.deepEqual([...phone.schedule.values()].map(e => [e.trigger, e.content.body]), [[{ type: 'daily', hour: 20, minute: 30 }, en['reminder.body.evening']]]);
  assert.ok(!strings(today).includes(en['reminder.offer.title.evening']), 'the offer is gone once it is on');
  await act(async () => today.unmount());
  for (let i = 0; i < 3; i++) {
    reopen();
    const again = await mount('today', person);
    await settle();
    await act(async () => again.unmount());
  }
  assert.equal(phone.schedule.size, 1);
  assert.equal(phone.asked, 1, 'reopening never prompts');
});

/** A phone with the morning and night 3-6-9 reminders booked and saved, and no daily one. */
function phoneWith369() {
  onPhone();
  const phone = notificationPhone('granted');
  for (const id of [IDS_369[0], IDS_369[2]]) phone.schedule.set(id, { content: { body: en['reminder.body.369'] }, trigger: {} });
  local.set(REMINDER_KEY, JSON.stringify({ on: false, parts369: [true, false, true] }));
  return phone;
}
const mindsetPerson: Settings = { ...base, door: 'mindset', journey: 'living-in-the-end' };

test('Settings never says nothing is sent while 3-6-9 reminders ring, and its switch turns them off', async () => {
  const phone = phoneWith369();
  const settings = await mount('settings', mindsetPerson);
  await settle();
  const toggle = () => host(settings, 'Pressable').find(n => n.props.role === 'switch' && n.props['aria-label'] === en['reminder.settings.title'])!;
  assert.deepEqual([...phone.schedule.keys()], [IDS_369[0], IDS_369[2]]);
  assert.equal(toggle().props['aria-checked'], true);
  assert.ok(strings(settings).includes(en['reminder.settings.replaced']));
  assert.ok(!strings(settings).includes(en['reminder.settings.off']));
  await act(async () => toggle().props.onPress());
  await settle();
  assert.equal(phone.schedule.size, 0);
  assert.equal(toggle().props['aria-checked'], false);
  assert.ok(strings(settings).includes(en['reminder.settings.off']));
});

test("changing to the God's Word door stops the 3-6-9 reminders at once, with no reminder screen open", async () => {
  const phone = phoneWith369();
  let save!: (next: Settings) => void;
  const App = () => { save = useSettings().save; return <screens.root.Root fontsLoaded />; };
  await mount('today', mindsetPerson, {}, App);
  await settle();
  assert.equal(phone.schedule.size, 2, 'on the Mindset door they stay booked');
  await act(async () => save({ ...base, journey: 'psalm-nights' }));
  await settle();
  assert.equal(phone.schedule.size, 0);
});

test('Settings has one reminder switch and the time; off clears the schedule at once', async () => {
  onPhone();
  const phone = notificationPhone('granted');
  const settings = await mount('settings', { ...base, journey: 'psalm-nights' });
  await settle();
  const toggle = () => host(settings, 'Pressable').find(n => n.props.role === 'switch' && n.props['aria-label'] === en['reminder.settings.title'])!;
  assert.ok(toggle(), 'the switch is in Settings');
  assert.equal(toggle().props['aria-checked'], false);
  assert.ok(strings(settings).includes(en['reminder.settings.off']));
  await act(async () => toggle().props.onPress());
  await settle();
  assert.equal(toggle().props['aria-checked'], true);
  assert.ok(strings(settings).includes(i18n.t('reminder.settings.on', { locale: 'en', time: '8:30 PM' })));
  // The phone's own time picker: turning the wheel books nothing; Done reschedules once.
  const booked = phone.booked;
  await press(settings, en['reminder.settings.change']);
  const wheel = () => host(settings, 'DateTimePicker')[0];
  assert.equal(wheel().props.mode, 'time');
  for (const minute of [0, 10, 15]) await act(async () => wheel().props.onChange({ type: 'set' }, new Date(2026, 0, 1, 21, minute)));
  assert.equal(phone.booked, booked, 'turning the wheel books nothing');
  assertRowWraps(settings, en['reminder.settings.cancel'], en['reminder.settings.done']);
  await press(settings, en['reminder.settings.done']);
  await settle();
  assert.equal(phone.booked, booked + 1, 'closing the picker reschedules once');
  assert.ok(strings(settings).includes('9:15 PM'));
  assert.deepEqual([...phone.schedule.values()].map(e => e.trigger), [{ type: 'daily', hour: 21, minute: 15 }]);
  // Opened and cancelled: nothing changes.
  await press(settings, en['reminder.settings.change']);
  await act(async () => wheel().props.onChange({ type: 'set' }, new Date(2026, 0, 1, 6, 0)));
  await press(settings, en['reminder.settings.cancel']);
  await settle();
  assert.equal(phone.booked, booked + 1);
  assert.ok(strings(settings).includes('9:15 PM'));
  await act(async () => toggle().props.onPress());
  await settle();
  assert.equal(phone.schedule.size, 0, 'off cancels every scheduled notification');
  assert.ok(!strings(settings).includes(en['reminder.settings.change']), 'the time row goes with it');
  await act(async () => settings.unmount());
});

test('a phone that says no: no crash, no second prompt, and Settings shows how to allow it there', async () => {
  onPhone();
  const phone = notificationPhone('undetermined', 'denied');
  await reminders.markFirstValue();
  const today = await mount('today', { ...base, journey: 'psalm-nights' });
  await settle();
  await press(today, en['reminder.offer.yes']);
  await settle();
  assert.equal(phone.asked, 1);
  assert.equal(phone.schedule.size, 0);
  assert.ok(!strings(today).includes(en['reminder.offer.title.evening']), 'no nagging after a no');
  await act(async () => today.unmount());
  const links: string[] = [];
  (globalThis as any).__pbsOpenURL = (url: string) => links.push(url);
  const settings = await mount('settings', { ...base, journey: 'psalm-nights' });
  await settle();
  assert.ok(strings(settings).includes(en['reminder.settings.denied']));
  const toggle = host(settings, 'Pressable').find(n => n.props.role === 'switch' && n.props['aria-label'] === en['reminder.settings.title'])!;
  await act(async () => toggle.props.onPress());
  await settle();
  assert.equal(phone.asked, 1, 'the switch re-reads the permission, it never prompts again');
  assert.equal(toggle.props['aria-checked'], false);
  await press(settings, en['reminder.settings.openPhone']);
  assert.deepEqual(links, ['app-settings:']);
  (globalThis as any).__pbsOpenURL = undefined;
  await act(async () => settings.unmount());
});

test('saying the day\'s declaration is a finished session: Today then offers the reminder', async () => {
  onPhone();
  const person = { ...base, journey: 'psalm-nights' };
  // A day no earlier test has marked, so the declaration is still unsaid.
  const unsaid = new Date(2031, 0, 15, 9);
  const page = await mount('dailyPage', person, {}, () =>
    <Daily page="declaration" now={unsaid} back={() => {}} read={() => {}} upgrade={() => {}} open={() => {}} />);
  await settle();
  await press(page, en['daily.said']);
  await settle();
  await act(async () => page.unmount());
  const today = await mount('today', person);
  await settle();
  assert.ok(strings(today).includes(en['reminder.offer.title.evening']));
  await act(async () => today.unmount());
});

test('the plain website has no reminder: no switch, no offer', async () => {
  await reminders.markFirstValue();
  const settings = await mount('settings', { ...base, journey: 'psalm-nights' });
  await settle();
  assert.ok(strings(settings).includes(en['settings.language']), 'Settings itself is drawn');
  assert.ok(!strings(settings).includes(en['reminder.settings.title']));
  await act(async () => settings.unmount());
});

test('Android uses its own time dialog: OK reschedules once, Cancel changes nothing', async () => {
  (globalThis as any).__pbsPlatform = 'android';
  const phone = notificationPhone('granted');
  local.set(REMINDER_KEY, JSON.stringify({ on: true, hour: 20, minute: 30 }));
  const settings = await mount('settings', { ...base, journey: 'psalm-nights' });
  await settle();
  const booked = phone.booked;
  await press(settings, en['reminder.settings.change']);
  await act(async () => host(settings, 'DateTimePicker')[0].props.onChange({ type: 'dismissed' }, undefined));
  assert.equal(host(settings, 'DateTimePicker').length, 0, 'the dialog closed');
  assert.equal(phone.booked, booked);
  await press(settings, en['reminder.settings.change']);
  await act(async () => host(settings, 'DateTimePicker')[0].props.onChange({ type: 'set' }, new Date(2026, 0, 1, 6, 45)));
  await settle();
  assert.equal(phone.booked, booked + 1);
  assert.deepEqual([...phone.schedule.values()].map(e => e.trigger), [{ type: 'daily', hour: 6, minute: 45 }]);
  await act(async () => settings.unmount());
});

test('the web preview falls back to a time field: typing edits, leaving the field sets the time once', async () => {
  const previous = process.env.EXPO_PUBLIC_PBS_PREVIEW;
  process.env.EXPO_PUBLIC_PBS_PREVIEW = '1';
  try {
    const settings = await mount('settings', { ...base, journey: 'psalm-nights' });
    await settle();
    const toggle = host(settings, 'Pressable').find(n => n.props.role === 'switch' && n.props['aria-label'] === en['reminder.settings.title'])!;
    await act(async () => toggle.props.onPress());
    await settle();
    const field = () => host(settings, 'input')[0];
    assert.equal(field().props.type, 'time');
    assert.equal(field().props.value, '20:30');
    await act(async () => field().props.onChange({ target: { value: '07:05' } }));
    assert.ok(strings(settings).includes('8:30 PM'), 'typing alone does not set it');
    await act(async () => field().props.onBlur());
    await settle();
    assert.ok(strings(settings).includes('7:05 AM'));
    assert.deepEqual([JSON.parse(local.get(REMINDER_KEY)!).hour, JSON.parse(local.get(REMINDER_KEY)!).minute], [7, 5]);
    await act(async () => settings.unmount());
  } finally {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_PBS_PREVIEW; else process.env.EXPO_PUBLIC_PBS_PREVIEW = previous;
  }
});

test('the offer and the default follow the journey: Morning Word asks for a 7:00 AM morning reminder, Mi Refugio for an evening one, "cada noche"', async () => {
  onPhone();
  const phone = notificationPhone();
  local.set(REMINDER_KEY, JSON.stringify({ on: false, firstValueAt: 1 }));
  const morning = await mount('today', { ...base, journey: 'morning-word' });
  await settle();
  assert.ok(strings(morning).includes(en['reminder.offer.title.morning']));
  assert.ok(strings(morning).includes(reminders.formatTime({ hour: 7, minute: 0 }, 'en')));
  assert.ok(!strings(morning).includes(en['reminder.offer.title.evening']));
  await press(morning, en['reminder.offer.yes']);
  await settle();
  assert.deepEqual([...phone.schedule.values()].map(e => [e.trigger, e.content.body]), [[{ type: 'daily', hour: 7, minute: 0 }, en['reminder.body.morning']]]);
  await act(async () => morning.unmount());
  reopen();
  local.set(REMINDER_KEY, JSON.stringify({ on: false, firstValueAt: 1 }));
  const refugio = await mount('today', { ...base, journey: 'mi-refugio', voice: 'spanish' });
  await settle();
  assert.ok(strings(refugio).includes(es['reminder.offer.title.evening']) && es['reminder.offer.title.evening'].includes('cada noche'));
  assert.ok(strings(refugio).includes(reminders.formatTime({ hour: 20, minute: 30 }, 'es')));
  await act(async () => refugio.unmount());
});

// 새벽기도 (the Korean dawn-prayer journey) on the real screens: offered on a Korean phone, its morning on Today and
// on the page, the stored 개역한글 verse, "기도했어요", the KakaoTalk card through the phone's share sheet, the dawn
// reminder at 5:00 or the time she picks, a phone that said no, and the link to the 6-day 신년 특새.
const { dawnWords } = require('../src/content') as typeof import('../src/content');
const { NEW_YEAR_DAWN_URL } = require('../src/screens/daily/Dawn') as typeof import('../src/screens/daily/Dawn');
const krvVerses = (ref: string) => {
  const db = new DatabaseSync('src/bible/data/krv.db', { readOnly: true });
  try {
    const parsed = parseReference(ref)!;
    return (db.prepare('SELECT text FROM verses WHERE book = ? AND chapter = ? AND verse BETWEEN ? AND ? ORDER BY verse')
      .all(parsed.book, parsed.chapter, parsed.verse!, parsed.endVerse ?? parsed.verse!) as Array<{ text: string }>).map(row => row.text);
  } finally { db.close(); }
};
const dawnPerson = (start: Date) => ({ ...base, language: 'ko', journey: 'saebyeok', dawnStart: dayKey(start) });
const dawnDaysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
/** The verses a screen shows, each scripture block as one line of text. */
const versesShown = (tree: ReactTestRenderer) => host(tree, 'Text').filter(node => node.props.testID === 'scripture-text').map(node => textOf(node).replace(/\s+/g, ' ').trim());
const koDay = (day: number, again = false) => i18n.t(again ? 'dawn.dayAgain' : 'dawn.day', { locale: 'ko', day, total: 40 });

test('새벽기도 is offered on a Korean phone only; picking it starts day 1 today and its screens speak Korean', async () => {
  const english = await mount('journeys', { ...base, language: 'en' }, { door: 'faith' });
  assert.ok(!strings(english).includes(ko['journey.saebyeok.name']) && !strings(english).includes(en['journey.saebyeok.name']));
  await act(async () => english.unmount());
  const korean = await mount('journeys', { ...base, language: 'ko' }, { door: 'faith' });
  assert.ok(strings(korean).includes(`${ko['journey.saebyeok.name']} · ${ko['journey.saebyeok.subtitle']}`));
  assert.ok(strings(korean).includes(ko['journey.saebyeok.purpose']));
  // Korean names break between words, never inside one (keep-all; iOS hangul-word); Chinese, with no spaces, never gets it.
  const nameText = (tree: ReactTestRenderer, name: string) => host(tree, 'Text').find(n => n.children.join('') === name)!;
  const koName = nameText(korean, `${ko['journey.saebyeok.name']} · ${ko['journey.saebyeok.subtitle']}`);
  assert.equal(koName.props.lineBreakStrategyIOS, 'hangul-word');
  assert.ok([koName.props.style].flat(Infinity).some((style: { wordBreak?: string } | undefined) => style?.wordBreak === 'keep-all'));
  await press(korean, ko['journey.saebyeok.name']);
  await press(korean, i18n.t('journeys.start', { locale: 'ko', name: ko['journey.saebyeok.name'] }));
  assert.equal(store().journey, 'saebyeok');
  assert.equal(store().dawnStart, dayKey(new Date()));
  await act(async () => korean.unmount());
  const zhHans = require('../src/i18n/zh-Hans.json');
  const chinese = await mount('journeys', { ...base, language: 'zh-Hans' }, { door: 'faith' });
  const zhName = nameText(chinese, zhHans['journey.bibleChat.name']);
  assert.equal(zhName.props.lineBreakStrategyIOS, undefined);
  assert.ok(![zhName.props.style].flat(Infinity).some((style: { wordBreak?: string } | undefined) => style?.wordBreak === 'keep-all'));
  await act(async () => chinese.unmount());
  // A Chinese line that names the Korean Bible (개역한글) is still Chinese: it keeps breaking between characters.
  const { Body: UiBody } = require('../src/ui') as typeof import('../src/ui');
  const mixed = await mount('today', base, {}, () => <UiBody>{zhHans['journey.saebyeok.purpose']}</UiBody>);
  const mixedText = nameText(mixed, zhHans['journey.saebyeok.purpose']);
  assert.match(zhHans['journey.saebyeok.purpose'], /개역한글/u);
  assert.equal(mixedText.props.lineBreakStrategyIOS, undefined);
  assert.ok(![mixedText.props.style].flat(Infinity).some((style: { wordBreak?: string } | undefined) => style?.wordBreak === 'keep-all'));
  await act(async () => mixed.unmount());
});

test('새벽기도 Today and its page: day 1 of 40, the title, the stored 개역한글 verse word for word, the prayer, "기도했어요", the 신년 특새 link; no topics', async () => {
  const first = dawnWords()[0];
  const today = await mount('today', dawnPerson(new Date()));
  await settle();
  assert.ok(strings(today).includes(koDay(1)), strings(today));
  assert.ok(strings(today).includes(first.title));
  assert.ok(strings(today).includes(ko['dawn.open']));
  assert.deepEqual(versesShown(today), [krvVerses(first.ref).join(' ')], 'the verse is the stored 개역한글');
  // The reference, then the version's credit once (#155: the version is named once).
  assert.ok(strings(today).includes('시편 5:3\n개역한글판 (대한성서공회 번역, 1961)'), strings(today));
  await press(today, ko['dawn.open']);
  assert.deepEqual(calls.at(-1), ['push', { pathname: '/today/[page]', params: { page: 'declaration' } }]);
  await act(async () => today.unmount());
  const links: string[] = [];
  (globalThis as any).__pbsOpenURL = (url: string) => links.push(url);
  const unsaid = new Date(2031, 1, 3, 5);
  const page = await mount('dailyPage', { ...dawnPerson(unsaid) }, {}, () =>
    <Daily page="declaration" now={unsaid} back={() => {}} read={() => {}} upgrade={() => {}} open={() => {}} />);
  await settle();
  try {
    assert.ok(strings(page).includes(ko['dawn.title']));
    assert.ok(strings(page).includes(first.prayer));
    assert.deepEqual(versesShown(page), [krvVerses(first.ref).join(' ')]);
    for (const key of ['declaration.topicsPaid', 'declaration.topics', 'daily.said', 'daily.prayer'] as const) assert.ok(!strings(page).includes(ko[key]), `no ${key} inside 새벽기도`);
    assert.deepEqual(faithContentIssues(texts(page).join(' | ')), []);
    await press(page, ko['dawn.prayed']);
    assert.ok(strings(page).includes(ko['daily.done']));
    assert.ok(JSON.parse(local.get('pbs-daily')!).declarations.includes(dayKey(unsaid)));
    await press(page, ko['dawn.newYear']);
    assert.deepEqual(links, [NEW_YEAR_DAWN_URL]);
  } finally {
    (globalThis as any).__pbsOpenURL = undefined;
    await act(async () => page.unmount());
  }
});

test('새벽기도 day 40 is the last morning, day 41 starts the 40 again, and every morning\'s verse is the stored 개역한글', async () => {
  const last = await mount('today', dawnPerson(dawnDaysAgo(39)));
  await settle();
  assert.ok(strings(last).includes(koDay(40)));
  assert.ok(strings(last).includes(dawnWords()[39].title));
  await act(async () => last.unmount());
  const again = await mount('today', dawnPerson(dawnDaysAgo(40)));
  await settle();
  assert.ok(strings(again).includes(koDay(1, true)));
  assert.ok(strings(again).includes(dawnWords()[0].title));
  await act(async () => again.unmount());
  for (const [index, word] of dawnWords().entries()) {
    const tree = await mount('today', dawnPerson(dawnDaysAgo(index)));
    await settle();
    assert.deepEqual(versesShown(tree), [krvVerses(word.ref).join(' ')], word.id);
    await act(async () => tree.unmount());
  }
});

test('the KakaoTalk card: the square picture with the day\'s title, the stored verse, its reference and the link, handed to the phone\'s share sheet on Android and iPhone', async () => {
  const word = dawnWords()[0];
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=';
  const captures: unknown[] = [];
  (globalThis as any).__pbsCapture = (callback: (data: string) => void) => { captures.push(true); callback(png); };
  try {
    for (const os of ['android', 'ios'] as const) {
      (globalThis as any).__pbsPlatform = os;
      const sharing = { shared: [] as Array<[string, Record<string, string>]> };
      (globalThis as any).__pbsSharing = sharing;
      const page = await mount('dailyPage', dawnPerson(new Date()), { page: 'declaration' });
      await settle();
      await press(page, ko['dawn.share']);
      const svg = host(page, 'Svg').find(node => node.props.viewBox === '0 0 520 520');
      assert.ok(svg, 'a square card');
      const drawn = host(page, 'SvgText').map(node => node.children.join(''));
      assert.ok(drawn.includes(word.title), 'the title on top');
      assert.equal(drawn.filter(line => !line.includes('·') && line !== word.title && line !== 'Peace Be Still' && line !== 'peacebestillapp.com/ko').join(' '), krvVerses(word.ref).join(' '));
      assert.ok(drawn.includes('시편 5:3 · 개역한글') && drawn.includes('peacebestillapp.com/ko') && drawn.includes(ko['share.brand']));
      await press(page, ko['share.render']);
      await press(page, ko['share.send']);
      await settle();
      assert.equal(sharing.shared.length, 1, `${os}: the picture reaches the share sheet`);
      assert.equal(sharing.shared[0][1].mimeType, 'image/png');
      assert.equal((globalThis as any).__pbsFiles.get(sharing.shared[0][0]), png, 'the file handed over is the rendered picture');
      assert.ok(!strings(page).includes(ko['share.error']));
      await act(async () => page.unmount());
    }
    // No share sheet on the phone: it says so, nothing crashes.
    (globalThis as any).__pbsSharing = { shared: [], available: false };
    const none = await mount('dailyPage', dawnPerson(new Date()), { page: 'declaration' });
    await settle();
    await press(none, ko['dawn.share']);
    await press(none, ko['share.render']);
    await press(none, ko['share.send']);
    await settle();
    assert.ok(strings(none).includes(ko['share.error']));
    await act(async () => none.unmount());
  } finally {
    (globalThis as any).__pbsPlatform = 'web';
    (globalThis as any).__pbsSharing = undefined;
  }
});

test('the dawn reminder: Today offers 오전 5:00 in Korean; on, it books 5:00 with the dawn words; the page moves it past midnight and back', async () => {
  onPhone();
  try {
    const phone = notificationPhone();
    local.set(REMINDER_KEY, JSON.stringify({ on: false, firstValueAt: 1 }));
    const today = await mount('today', dawnPerson(new Date()));
    await settle();
    assert.ok(strings(today).includes(ko['reminder.offer.title.dawn']));
    assert.ok(strings(today).includes(i18n.t('reminder.offer.body', { locale: 'ko', time: '오전 5:00' })));
    await press(today, ko['reminder.offer.yes']);
    await settle();
    assert.deepEqual([...phone.schedule.values()].map(e => [e.trigger, e.content.body]), [[{ type: 'daily', hour: 5, minute: 0 }, ko['reminder.body.dawn']]]);
    await act(async () => today.unmount());
    const page = await mount('dailyPage', dawnPerson(new Date()), { page: 'declaration' });
    await settle();
    assert.ok(strings(page).includes(ko['dawn.reminder']));
    assert.ok(strings(page).includes(i18n.t('reminder.settings.on', { locale: 'ko', time: '오전 5:00' })));
    for (const [hour, minute, shown] of [[23, 40, '오후 11:40'], [0, 20, '오전 12:20'], [4, 30, '오전 4:30']] as const) {
      await press(page, ko['reminder.settings.change']);
      await act(async () => host(page, 'DateTimePicker')[0].props.onChange({ type: 'set' }, new Date(2026, 0, 1, hour, minute)));
      await press(page, ko['reminder.settings.done']);
      await settle();
      assert.deepEqual([...phone.schedule.values()].map(e => e.trigger), [{ type: 'daily', hour, minute }], `${hour}:${minute}`);
      assert.ok(strings(page).includes(shown));
    }
    await act(async () => page.unmount());
  } finally { (globalThis as any).__pbsPlatform = 'web'; }
});

test('switching to 새벽기도 while the reminder is on re-books it at 5:00 with the dawn words, in the same app open (no restart)', async () => {
  onPhone();
  try {
    const phone = notificationPhone('granted');
    local.set(REMINDER_KEY, JSON.stringify({ on: true, firstValueAt: 1 }));
    const evening = await mount('settings', { ...base, language: 'ko', journey: 'psalm-nights' });
    await settle();
    assert.deepEqual([...phone.schedule.values()].map(e => [e.trigger, e.content.body]), [[{ type: 'daily', hour: 20, minute: 30 }, ko['reminder.body.evening']]]);
    await act(async () => evening.unmount());
    const picker = await mount('journeys', { ...base, language: 'ko', journey: 'psalm-nights' }, { door: 'faith', change: '1' });
    await press(picker, ko['journey.saebyeok.name']);
    await press(picker, i18n.t('journeys.start', { locale: 'ko', name: ko['journey.saebyeok.name'] }));
    const picked = store();
    assert.equal(picked.journey, 'saebyeok');
    await act(async () => picker.unmount());
    const today = await mount('today', picked);
    await settle();
    assert.deepEqual([...phone.schedule.values()].map(e => [e.trigger, e.content.body]), [[{ type: 'daily', hour: 5, minute: 0 }, ko['reminder.body.dawn']]],
      'the phone now rings at dawn with the dawn words, not at 8:30 PM');
    assert.equal(phone.schedule.size, 1, 'still one reminder');
    await act(async () => today.unmount());
  } finally { (globalThis as any).__pbsPlatform = 'web'; }
});

test('a phone that said no to notifications: the dawn page says so in Korean, offers the phone\'s Settings, and the morning is still there to read', async () => {
  onPhone();
  try {
    const phone = notificationPhone('denied');
    local.set(REMINDER_KEY, JSON.stringify({ on: false, osDenied: true, firstValueAt: 1 }));
    const page = await mount('dailyPage', dawnPerson(new Date()), { page: 'declaration' });
    await settle();
    const toggle = host(page, 'Pressable').find(n => n.props.role === 'switch' && n.props['aria-label'] === ko['reminder.settings.title'])!;
    await act(async () => toggle.props.onPress());
    await settle();
    assert.equal(phone.asked, 0, 'never prompts again');
    assert.equal(phone.schedule.size, 0);
    assert.ok(strings(page).includes(ko['reminder.settings.denied']));
    assert.ok(strings(page).includes(ko['reminder.settings.deniedInApp']), 'the in-app path is offered');
    assert.ok(strings(page).includes(ko['reminder.settings.openPhone']));
    assert.ok(strings(page).includes(dawnWords()[0].prayer), 'the morning is still on the page');
    await act(async () => page.unmount());
  } finally { (globalThis as any).__pbsPlatform = 'web'; }
});

// "3 AM, back to sleep" and "For when you've lost someone" (her brief 21 Nov 2026), on the real screens with a fake clock.
const hushTrack = (lang: 'en' | 'es' = 'en'): Track => ({
  file: `${lang}/psalm-night/bs-01-psalm-4-0000000${lang === 'en' ? '1' : '2'}.m4a`, kind: 'psalm-night', lang, seconds: 372, voice: 'kokoro:af_nicole',
  titles: { [lang]: lang === 'en' ? 'Back to Sleep: In Peace I Will Lie Down' : 'Para volver a dormir: En paz me acostaré' },
  scriptureRef: 'PSA 4:8', journey: 'back-to-sleep', sha256: 'c'.repeat(63) + (lang === 'en' ? '1' : '2'),
  ref: `content/psalm-nights/${lang}/bs-01-psalm-4.json#bs-01-psalm-4`,
} as Track);
const griefTrack = (): Track => ({
  file: 'en/psalm-night/gn-01-psalm-13-00000001.m4a', kind: 'psalm-night', lang: 'en', seconds: 660, voice: 'kokoro:af_nicole',
  titles: { en: 'Psalm 13: How Long, O Lord' }, scriptureRef: 'PSA 13:1-6', journey: 'grief', sha256: 'd'.repeat(64),
  ref: 'content/psalm-nights/en/gn-01-psalm-13.json#gn-01-psalm-13',
} as Track);
const screenBg = (tree: ReactTestRenderer) => host(tree, 'SafeAreaView')[0]?.props.style?.backgroundColor;

// The 3 AM and grief shelves hold only the fixture's tracks: main's own voiced journey nights (the cloud fill)
// are set aside for the test and put back after, so "voiced but not published" means exactly the fixture.
async function withTracks(extra: Track[], published: Track[], run: () => Promise<void>) {
  const before = publishedTracks, library = [...audioTracks];
  const others = library.filter(track => !track.journey);
  audioTracks.splice(0, audioTracks.length, ...others, ...extra);
  publishedTracks = [...others, ...published];
  try { await run(); } finally {
    audioTracks.splice(0, audioTracks.length, ...library);
    publishedTracks = before;
  }
}

test('새벽기도 at dawn: from her picked dawn time before 5:00, Today is her dawn page, not "back to sleep"', async () => {
  const back = hushTrack();
  const person = dawnPerson(new Date());
  const at = (hour: number, minute: number) => { clock.now = () => { const d = realNow(); d.setHours(hour, minute, 0, 0); return d; }; };
  await withTracks([back], [back], async () => {
    for (const [hour, minute, picked, hush] of [[4, 45, { hour: 4, minute: 30 }, false], [4, 29, { hour: 4, minute: 30 }, true], [4, 45, null, true], [3, 0, { hour: 4, minute: 30 }, true]] as const) {
      reopen();
      if (picked) local.set(REMINDER_KEY, JSON.stringify({ on: true, firstValueAt: 1, ...picked })); else local.delete(REMINDER_KEY);
      at(hour, minute);
      const tree = await mount('today', person);
      await settle(); await settle();
      const where = `${hour}:${minute}, reminder ${picked ? `${picked.hour}:${picked.minute}` : 'default 5:00'}`;
      try {
        assert.equal(texts(tree).includes(i18n.t('hush.play', { locale: 'ko' })), hush, where);
        assert.equal(strings(tree).includes(ko['dawn.open']), !hush, where);
      } finally { await act(async () => tree.unmount()); }
    }
  });
  clock.now = realNow;
  local.delete(REMINDER_KEY);
});

/** Holds the published audio list back until called, or fails it. */
function lateList(fail = false) {
  const real = globalThis.fetch;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  globalThis.fetch = (async (input: any, init?: any) => {
    if (String(input) === audioBase + 'manifest.jsonl') {
      await gate;
      if (fail) throw new TypeError('Network request failed');
    }
    return real(input, init);
  }) as typeof fetch;
  return { arrive: async () => { release(); await settle(); await settle(); }, restore: () => { globalThis.fetch = real; } };
}
/** A finger on the screen: what React Native asks the screen's root before the thing under the finger. */
const touch = async (tree: ReactTestRenderer) => {
  let took: unknown;
  await act(async () => { took = host(tree, 'SafeAreaView')[0]!.props.onStartShouldSetResponderCapture(); });
  assert.equal(took, false, 'the screen never takes the touch from what is under it');
};

test('3 AM with an audio list that arrives late: untouched, the calm button appears; touched, her screen stays', async () => {
  const person = { ...base, journey: 'psalm-nights' };
  const back = hushTrack();
  await withTracks([back], [back], async () => {
    for (const [name, how] of [['nights', 'untouched'], ['nights', 'a touch'], ['nights', 'the shelf opened'], ['today', 'untouched'], ['today', 'a touch']] as const) {
      setHour(3);
      const list = lateList();
      const tree = await mount(name, person);
      try {
        await settle();
        const where = `${name}, ${how}`;
        assert.ok(!texts(tree).includes(en['hush.play']), `${where}: no button before the list`);
        if (how === 'a touch') await touch(tree);
        // VoiceOver opens a shelf with a press and no touch.
        if (how === 'the shelf opened') await press(tree, en['journey.psalmNights.name']);
        await list.arrive();
        assert.equal(texts(tree).includes(en['hush.play']), how === 'untouched', where);
        assert.equal(texts(tree).includes(en['hush.showAll']), how === 'untouched', where);
      } finally { list.restore(); await act(async () => tree.unmount()); }
    }
  });
});

test('Nights says "Loading…" until the list is here, "Not ready yet" only after, and offers Try again when it cannot load', async () => {
  const person = { ...base, journey: 'psalm-nights' };
  let list = lateList();
  let tree = await mount('nights', person);
  try {
    await press(tree, en['journey.psalmNights.name']);
    assert.ok(strings(tree).includes(en['listen.loading']));
    assert.ok(!strings(tree).includes(en['listen.notReady']), 'nothing is "not ready" while the list is on its way');
    publishedTracks = [];
    await list.arrive();
    assert.ok(strings(tree).includes(en['listen.notReady']));
    assert.ok(!strings(tree).includes(en['listen.loading']));
  } finally { list.restore(); await act(async () => tree.unmount()); }

  list = lateList(true);
  tree = await mount('nights', person);
  try {
    await press(tree, en['journey.psalmNights.name']);
    await list.arrive();
    assert.ok(strings(tree).includes(en['listen.listFailed']));
    assert.ok(!strings(tree).includes(en['listen.notReady']) && !strings(tree).includes(en['listen.loading']), 'a list that failed says neither');
    list.restore();
    await press(tree, en['listen.retry']);
    await settle(); await settle();
    assert.ok(!strings(tree).includes(en['listen.listFailed']));
    assert.ok(strings(tree).includes(en['listen.notReady']), 'the second read arrived, with nothing published');
  } finally { list.restore(); await act(async () => tree.unmount()); }
});

test('leaving the tab while the list is loading keeps the calm button away that night, and only that night', async () => {
  const { useHushHold } = require('../src/screens/listen/HushScreen') as typeof import('../src/screens/listen/HushScreen');
  const realClock = clock.now;
  try {
    for (const loading of [true, false]) {
      setHour(3);
      let held: boolean | undefined;
      const Probe = () => { [held] = useHushHold(loading); return null; };
      (globalThis as any).__pbsFocused = true;
      let tree!: ReactTestRenderer;
      await act(async () => { tree = create(<Probe />); });
      assert.equal(held, false);
      (globalThis as any).__pbsFocused = false;
      await act(async () => { tree.update(<Probe />); });
      (globalThis as any).__pbsFocused = true;
      await act(async () => { tree.update(<Probe />); });
      assert.equal(held, loading, `left while ${loading ? 'loading' : 'the list was there'}`);
      const tonight = clock.now();
      clock.now = () => new Date(tonight.getTime() + 24 * 60 * 60 * 1000);
      await act(async () => { tree.update(<Probe />); });
      assert.equal(held, false, 'the next night starts fresh');
      await act(async () => tree.unmount());
    }
  } finally { (globalThis as any).__pbsFocused = undefined; clock.now = realClock; }
});

test('3 AM: Nights and Today are one calm button on night; 10 PM and 6 AM never show it', async () => {
  const person = { ...base, journey: 'psalm-nights' };
  const back = hushTrack();
  await withTracks([back], [back], async () => {
    for (const name of ['nights', 'today'] as const) {
      setHour(3);
      let tree = await mount(name, person);
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      try {
        // Only the button, its one line and the way back: no shelves, cards, week dots or bright surface.
        assert.deepEqual(texts(tree), [en['hush.label'], en['hush.play'], i18n.t('hush.detail', { locale: 'en', minutes: 6, ref: formatReference(parseReference('PSA 4:8')!, 'en') }), en['hush.showAll']], name);
        assert.equal(screenBg(tree), '#0E1A22', name);
        assert.equal(host(tree, 'Pressable').length, 2, name);
        assertRoomAboveAndBelow(tree, en['hush.play']);
        await press(tree, en['hush.play']);
        assert.deepEqual(calls.pop(), ['push', { pathname: '/listen/[track]', params: { track: back.sha256, play: '1' } }]);
        // "Show everything" gives the usual screen, still on night colours.
        await press(tree, en['hush.showAll']);
        assert.ok(!texts(tree).includes(en['hush.play']), name);
        assert.equal(screenBg(tree), '#0E1A22', name);
      } finally { await act(async () => tree.unmount()); }
      for (const hour of [22, 23, 5, 6]) {
        setHour(hour);
        tree = await mount(name, person);
        await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
        try {
          assert.ok(!texts(tree).includes(en['hush.play']), `${name} at ${hour}:12`);
          assert.equal(screenBg(tree), '#F4F0E6', `${name} at ${hour}:12 follows the light phone`);
        } finally { await act(async () => tree.unmount()); }
      }
    }
    // The Mindset door never sees it; a Spanish phone gets only a published Spanish night (none here).
    setHour(3);
    for (const other of [{ ...base, door: 'mindset', journey: 'imagination-nights' }, { ...base, journey: 'mi-refugio', voice: 'spanish' }]) {
      const tree = await mount('nights', other);
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      try { assert.ok(!strings(tree).includes(en['hush.play']) && !strings(tree).includes(es['hush.play'])); } finally { await act(async () => tree.unmount()); }
    }
  });
});

test('3 AM: a voiced back-to-sleep night that is not published yet is never offered', async () => {
  const back = hushTrack();
  await withTracks([back], [], async () => {
    setHour(3);
    const tree = await mount('nights', { ...base, journey: 'psalm-nights' });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      assert.ok(!texts(tree).includes(en['hush.play']));
      assert.ok(!strings(tree).includes(trackTitle(back, 'en')), 'never listed on a shelf either');
      assert.equal(screenBg(tree), '#0E1A22', 'the small hours are night even without the button');
    } finally { await act(async () => tree.unmount()); }
  });
});

test('the back-to-sleep night starts from the one button, free even when the week is used, with no timer and no night spent', async () => {
  const back = hushTrack();
  const used = JSON.stringify([daysAgo(10), daysAgo(3)]);
  nightsRecord = used;
  publishedTracks = [...audioTracks, back];
  const player = testPlayer(back);
  saved = JSON.stringify({ ...base, journey: 'psalm-nights' });
  const Ready = () => useSettings().ready ? <PurchasesProvider><NowPlaying track={back} close={() => undefined} autoplay /></PurchasesProvider> : null;
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><Ready /></SettingsProvider>); });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  try {
    assert.ok(button(tree, en['listen.pause']), strings(tree));
    assert.equal(player.source(), audioBase + back.file);
    assert.equal(nightsRecord, used, 'no free night spent');
    assert.ok(!texts(tree).includes(en['listen.timer']) && !strings(tree).includes(en['listen.nextFreeNight'].split('%')[0]));
    assert.ok(!texts(tree).includes(en['listen.psalmWeekly']) && !texts(tree).includes(en['listen.paidDownload']));
    assert.ok(texts(tree).includes(en['hush.label']));
    assert.deepEqual(faithContentIssues(strings(tree)), []);
  } finally { await act(async () => tree.unmount()); await player.dispose(); }
});

test('a crisis line is a real link on the web preview (href tel:/sms:) that opens once, and a plain tap on a phone', async () => {
  // 27 Nov 2026, tap-through run 46098333472: "Call 988" had a link role and no href, so the web preview's sweep read
  // it as a dead button. The web gets the href; the tap still opens it once (the anchor's own navigation is cancelled).
  const person = { ...base, journey: 'psalm-nights' };
  const opened: string[] = [];
  (globalThis as any).__pbsOpenURL = (url: string) => opened.push(url);
  const links = (tree: ReactTestRenderer) => host(tree, 'Text').filter(n => n.props.accessibilityRole === 'link');
  for (const platform of ['web', 'ios'] as const) {
    (globalThis as any).__pbsPlatform = platform;
    opened.length = 0;
    const tree = await mount('grief', person);
    try {
      const [call, text] = links(tree);
      assert.deepEqual([call, text].map(n => n.props.accessibilityLabel), [en['chat.call.988'], en['chat.text.988']]);
      assert.deepEqual([call.props.href, text.props.href], platform === 'web' ? ['tel:988', 'sms:988'] : [undefined, undefined], platform);
      let cancelled = 0;
      await act(async () => call.props.onPress({ preventDefault: () => { cancelled++; } }));
      await act(async () => text.props.onPress());
      assert.deepEqual(opened, ['tel:988', 'sms:988'], `${platform}: each tap opens its line once`);
      assert.equal(cancelled, 1, `${platform}: the anchor's own navigation is cancelled, so the dialer never opens twice`);
    } finally { await act(async () => tree.unmount()); }
  }
  (globalThis as any).__pbsPlatform = 'web';
});

test('For when you\'ve lost someone: free stored verses and gentle lines, a pastor or counselor, nights only once published', async () => {
  const person = { ...base, journey: 'psalm-nights' };
  const today = await mount('today', person);
  try {
    await press(today, en['moment.grief.title']);
    assert.deepEqual(calls.pop(), ['push', { pathname: '/moment/[id]', params: { id: 'grief' } }]);
  } finally { await act(async () => today.unmount()); }
  const lines = (JSON.parse(readFileSync('../content/moments/en.json', 'utf8')).items as { moment: string; ref: string; declaration: string }[]).filter(line => line.moment === 'grief');
  assert.equal(lines.length, 10, 'the grief lines are all there');
  const voiced = griefTrack();
  await withTracks([voiced], [], async () => {
    let tree = await mount('grief', person);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    try {
      const shown = texts(tree);
      for (const line of lines) assert.ok(shown.includes(line.declaration), line.declaration);
      // Every verse is the stored KJV, read by reference (Ecclesiastes 3:4 has no supplied words in italics).
      assert.ok(texts(tree).includes(storedVerse('ECC', 3, 4)), strings(tree));
      // The crisis line is the phone region's (the render phone is en-US: 988), as one line with its links.
      const links = () => host(tree, 'Text').filter(n => n.props.accessibilityRole === 'link').map(n => n.props.accessibilityLabel);
      assert.ok(shown.includes(en['moment.grief.help']));
      assert.deepEqual(links(), [en['chat.call.988'], en['chat.text.988']], 'an en-US phone gets 988');
      await act(async () => tree.unmount());
      // The phone's region picks the line, never its language: Mexico gets Línea de la Vida; a Korean phone in the US 988.
      (globalThis as any).__pbsRegion = 'MX';
      tree = await mount('grief', person);
      assert.deepEqual(links(), ['Call Línea de la Vida 800 911 2000', 'Call 911'], 'a phone in Mexico');
      await act(async () => tree.unmount());
      (globalThis as any).__pbsRegion = 'US';
      tree = await mount('grief', { ...person, language: 'ko' });
      assert.deepEqual(links(), [ko['chat.call.988'], ko['chat.text.988']], 'a Korean phone in the US');
      delete (globalThis as any).__pbsRegion;
      assert.ok(!shown.includes(en['moment.nights']) && !strings(tree).includes(trackTitle(voiced, 'en')), 'a voiced but unpublished night is not shown');
      assert.deepEqual(faithContentIssues(strings(tree)), []);
    } finally { await act(async () => tree.unmount()); }
    publishedTracks = [...publishedTracks, voiced];
    tree = await mount('grief', person);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      await press(tree, trackTitle(voiced, 'en'));
      assert.deepEqual(calls.pop(), ['push', { pathname: '/listen/[track]', params: { track: voiced.sha256 } }]);
    } finally { await act(async () => tree.unmount()); }
    // On Nights the published grief night has its own shelf, never the Psalm Nights one.
    tree = await mount('nights', person);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      await press(tree, en['moment.grief.title']);
      assert.ok(strings(tree).includes(trackTitle(voiced, 'en')));
    } finally { await act(async () => tree.unmount()); }
  });
  // The Mindset door never reaches it; Spanish phones read the RV1909 lines.
  assert.equal(host(await mount('grief', { ...base, door: 'mindset', journey: 'imagination-nights' }), 'Redirect')[0].props.href, '/today');
  const spanish = await mount('grief', { ...base, journey: 'mi-refugio', voice: 'spanish' });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
  try {
    const es1 = JSON.parse(readFileSync('../content/moments/es.json', 'utf8')).items.find((line: { moment: string }) => line.moment === 'grief').declaration;
    assert.ok(texts(spanish).includes(es['moment.grief.title']) && texts(spanish).includes(es1));
  } finally { await act(async () => spanish.unmount()); }
});

test('a cold start whose first Bible reads fail recovers by itself: every verse card loads, none says it could not', async () => {
  (globalThis as any).__pbsSqlFailures = 3;
  const tree = await mount('grief', { ...base, journey: 'psalm-nights' });
  try {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 2000)); });
    assert.equal((globalThis as any).__pbsSqlFailures, 0, 'the failures were really hit');
    assert.ok(!texts(tree).includes(en['daily.verseUnavailable']), strings(tree));
    assert.ok(texts(tree).includes(storedVerse('ECC', 3, 4)), strings(tree));
    assert.ok(texts(tree).includes('Psalm 34:18 · KJV'), 'one psalm is singular');
  } finally {
    (globalThis as any).__pbsSqlFailures = 0;
    await act(async () => tree.unmount());
  }
});

// "What the chat remembers": a fake server for /api/memory and /api/token/renew; every request is kept.
function memoryServer(answer: (method: string, path: string, auth: string | null) => Response | Promise<Response>) {
  const seen: { method: string; path: string; search: string; auth: string | null; body: unknown }[] = [];
  const fetchMock = mock.method(globalThis, 'fetch', async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const auth = new Headers(init.headers).get('authorization');
    seen.push({ method: init.method ?? 'GET', path: url.pathname, search: url.search, auth, body: init.body });
    return answer(init.method ?? 'GET', url.pathname, auth);
  });
  return { seen, restore: () => fetchMock.mock.restore() };
}
const memoryOpts = { ...base, journey: 'psalm-nights' } as const;

test('Settings links "What the chat remembers" (13 and over only), and the screen shows her own note, read with her token alone', async t => {
  asSubscriber();
  const server = memoryServer(() => Response.json({ summary: 'Carrying a lot at work; Psalm 46 helps.' }));
  t.after(() => server.restore());
  const settings = await mount('settings', memoryOpts);
  await press(settings, 'What the chat remembers');
  assert.deepEqual(calls.at(-1), ['push', '/chat-memory']);
  const child = await mount('settings', { ...memoryOpts, age: 'child' });
  assert.doesNotMatch(strings(child), /What the chat remembers/);
  assert.equal(host(await mount('chatMemory', { ...memoryOpts, age: 'child' }), 'Redirect')[0]?.props.href, '/settings');

  const tree = await mount('chatMemory', memoryOpts);
  assert.match(strings(tree), /Carrying a lot at work; Psalm 46 helps\./);
  assert.match(strings(tree), new RegExp(en['memory.intro.paid'].slice(0, 40)));
  // ABUSE: the app never names an install; the server reads the id from the signed token only.
  const reads = server.seen.filter(r => r.path === '/api/memory');
  assert.deepEqual(reads.map(r => [r.method, r.search, r.auth, r.body]), [['GET', '', 'Bearer render-token', undefined]]);
  await act(async () => { settings.unmount(); child.unmount(); tree.unmount(); });
});

test('Chat memory is 18 and over: ages 13 to 17 are never offered it, and can still delete a note saved earlier', async t => {
  asSubscriber();
  chatRecord = JSON.stringify({ age: 'teen', token: 'render-token', installId: 'render-install' }); // saved under her own age: not a correction
  let note: string | null = 'An old note.';
  const server = memoryServer(method => method === 'DELETE' ? ((note = null), Response.json({ summary: null })) : Response.json({ summary: note }));
  t.after(() => server.restore());
  const teenager = { ...memoryOpts, age: 'teen', voice: 'teen' } as const;
  const settings = await mount('settings', teenager);
  assert.doesNotMatch(strings(settings), /What the chat remembers/);
  await press(settings, en['memory.teen.title']);
  assert.deepEqual(calls.at(-1), ['push', '/chat-memory']);
  const tree = await mount('chatMemory', teenager);
  for (const key of ['memory.teen.title', 'memory.teen.intro', 'memory.teen.kept'] as const) assert.ok(strings(tree).includes(en[key]), key);
  assert.match(strings(tree), /An old note\./);
  assert.doesNotMatch(strings(tree), /With a paid plan|pick(s)? up where/);
  await press(tree, en['memory.teen.delete']);
  await press(tree, en['memory.yes']);
  assert.equal(server.seen.filter(r => r.method === 'DELETE').length, 1);
  const none = await mount('chatMemory', teenager);
  assert.ok(strings(none).includes(en['memory.teen.none']), strings(none));
  assert.ok(!strings(none).includes(en['memory.teen.kept']), strings(none));
  const spanish = await mount('chatMemory', { ...teenager, language: 'es' });
  assert.match(strings(spanish), /La memoria del chat es para personas de 18 años o más\./);
  await act(async () => { settings.unmount(); tree.unmount(); none.unmount(); spanish.unmount(); });
});

test('The plan card offers memory words to an adult only', async () => {
  local.delete(OFFER_HIDDEN_KEY);
  const card = (tree: ReactTestRenderer) => tree.root.findAll(n => n.props.testID === 'paid-card' && (n.type as unknown) === 'View');
  asSubscriber(false);
  try {
    for (const [age, body] of [['adult', 'paid.offer.body.faith'], ['teen', 'paid.offer.body.faithTeen']] as const) {
      const tree = await mount('today', { ...readyForPaid, age, voice: age === 'teen' ? 'teen' : 'plain' });
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      try {
        assert.equal(card(tree).length, 1, strings(tree));
        assert.ok(textOf(card(tree)[0]).includes(en[body]), `${age}: ${textOf(card(tree)[0])}`);
        assert.equal(/remembers/.test(textOf(card(tree)[0])), age === 'adult', textOf(card(tree)[0]));
      } finally { await act(async () => tree.unmount()); }
    }
  } finally { asSubscriber(false); }
});

test('DATA LOSS: deleting what the chat remembers asks first, "Keep it" sends nothing, and only a confirmed delete says deleted', async t => {
  asSubscriber();
  let deleteAnswer = () => Response.json({ error: 'CHAT_INTERNAL' }, { status: 500 });
  const server = memoryServer(method => method === 'DELETE' ? deleteAnswer() : Response.json({ summary: 'She is grieving her mother.' }));
  t.after(() => server.restore());
  const deletes = () => server.seen.filter(r => r.method === 'DELETE');
  const tree = await mount('chatMemory', memoryOpts);
  await press(tree, 'Delete what the chat remembers');
  assert.match(strings(tree), /can't be undone/);
  assert.equal(deletes().length, 0, 'nothing is deleted before she confirms');
  await press(tree, 'Keep it');
  assert.equal(deletes().length, 0);
  assert.match(strings(tree), /grieving her mother/);
  // A failed delete says so and keeps the note on screen; it never claims "Deleted".
  await press(tree, 'Delete what the chat remembers');
  await press(tree, /^Delete$/);
  assert.equal(deletes().length, 1);
  assert.match(strings(tree), /couldn't confirm it was deleted/);
  assert.doesNotMatch(strings(tree), /Deleted\. /);
  assert.match(strings(tree), /grieving her mother/);
  // A 200 without {deleted:true} is not a delete either.
  deleteAnswer = () => Response.json({});
  await press(tree, /^Delete$/);
  assert.match(strings(tree), /couldn't confirm it was deleted/);
  deleteAnswer = () => Response.json({ deleted: true });
  await press(tree, /^Delete$/);
  assert.deepEqual(deletes().map(r => [r.auth, r.search, r.body]).at(-1), ['Bearer render-token', '', undefined]);
  assert.match(strings(tree), /Deleted\. The chat no longer remembers it\./);
  assert.doesNotMatch(strings(tree), /grieving her mother/);
  await act(async () => tree.unmount());
});

test('OUTAGE: a failed read says it couldn\'t load, never "nothing remembered"; only a clear empty answer says nothing is remembered', async t => {
  asSubscriber();
  let answer: () => Response | Promise<Response> = () => { throw new TypeError('Network request failed'); };
  const server = memoryServer(() => answer());
  t.after(() => server.restore());
  for (const [i, broken] of [
    () => { throw new TypeError('Network request failed'); },
    () => Response.json({ error: 'CHAT_INTERNAL' }, { status: 500 }),
    () => Response.json({ error: 'CHAT_TOKEN_SECRET_MISSING' }, { status: 503 }),
    () => new Response('<html>gateway</html>', { status: 200 }),
    () => Response.json({ summary: 42 }),
    () => Response.json({}),
  ].entries()) {
    answer = broken;
    const tree = await mount('chatMemory', memoryOpts);
    assert.match(strings(tree), /couldn't load what the chat remembers/, String(broken));
    assert.doesNotMatch(strings(tree), /Nothing is remembered/, String(broken));
    // She can still ask for it to be deleted.
    assert.match(strings(tree), /Delete what the chat remembers/);
    if (i === 0) {
      answer = () => Response.json({ summary: null });
      await press(tree, 'Try again');
      assert.match(strings(tree), /Nothing is remembered right now\./);
      assert.doesNotMatch(strings(tree), /couldn't load|Delete what the chat remembers/);
    }
    await act(async () => tree.unmount());
  }
});

test('an old token is renewed for the SAME install before the read; a refused renewal is "couldn\'t load", never a new empty identity', async t => {
  asSubscriber();
  let renew = () => Response.json({ token: 'renewed-token', installId: 'render-install' });
  const server = memoryServer((method, path, auth) => {
    if (path === '/api/token/renew') return renew();
    if (path === '/api/token') return Response.json({ token: 'brand-new', installId: 'someone-new' });
    return auth === 'Bearer renewed-token' ? Response.json({ summary: 'kept note' }) : Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  });
  t.after(() => server.restore());
  const tree = await mount('chatMemory', memoryOpts);
  assert.match(strings(tree), /kept note/);
  assert.deepEqual(JSON.parse(chatRecord!), { token: 'renewed-token', age: 'adult', installId: 'render-install' });
  await act(async () => tree.unmount());
  asSubscriber();
  renew = () => Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  const refused = await mount('chatMemory', memoryOpts);
  assert.match(strings(refused), /couldn't load/);
  assert.equal(server.seen.filter(r => r.path === '/api/token').length, 0, 'never a new install id');
  await act(async () => refused.unmount());
});

test('free, never chatted: nothing is stored, so nothing is asked of the server and the free line is shown', async t => {
  chatRecord = null;
  const server = memoryServer(() => { throw new Error('no request expected'); });
  t.after(() => server.restore());
  const tree = await mount('chatMemory', memoryOpts);
  assert.match(strings(tree), /With a paid plan, the chat keeps a short note like this/);
  assert.match(strings(tree), /Nothing is remembered right now\./);
  assert.deepEqual(server.seen.filter(r => r.path.startsWith('/api/memory')), []);
  await act(async () => tree.unmount());
});

test('"What the chat remembers" in Spanish, light and dark', async t => {
  asSubscriber();
  const server = memoryServer(() => Response.json({ summary: 'Nota guardada.' }));
  t.after(() => server.restore());
  for (const scheme of ['light', 'dark']) {
    (globalThis as any).__pbsScheme = scheme;
    const tree = await mount('chatMemory', { ...memoryOpts, language: 'es' });
    assert.match(strings(tree), /Lo que recuerda el chat/);
    assert.match(strings(tree), /Borrar lo que recuerda el chat/);
    assert.doesNotMatch(strings(tree), /What the chat|Delete what/);
    await act(async () => tree.unmount());
  }
});

// A corrected age, on the real screens: her earlier note is deleted, whatever the new age is.
const FORGET = 'peace-be-still-chat-forget';
const forgetRun = () => act(async () => new Promise(done => setTimeout(done, 20)));
const apiCalls = (seen: { method: string; path: string; auth: string | null }[]) => seen.filter(r => r.path.startsWith('/api/')).map(r => [r.method, r.path, r.auth]);

test('correcting the age to under 13 on the age screen deletes her saved note, and asks nothing else of the server', async t => {
  asSubscriber();
  const server = memoryServer(method => (method === 'DELETE' ? Response.json({ deleted: true }) : Response.json({})));
  t.after(() => server.restore());
  const tree = await mount('age', { ...base, journey: 'psalm-nights' }, { correct: '1' }, underRoot(screens.age));
  await forgetRun();
  assert.deepEqual(apiCalls(server.seen), []);
  await type(tree, String(thisYear - 12)); await press(tree, 'Continue');
  await forgetRun();
  assert.equal(store().age, 'child');
  assert.deepEqual(apiCalls(server.seen), [['DELETE', '/api/memory', 'Bearer render-token']]);
  assert.equal(chatRecord, null);
  await act(async () => tree.unmount());
});

test('an app that starts with the age already corrected to under 13 deletes the note at start', async t => {
  asSubscriber();
  const server = memoryServer(method => (method === 'DELETE' ? Response.json({ deleted: true }) : Response.json({})));
  t.after(() => server.restore());
  const tree = await mount('settings', { ...memoryOpts, age: 'child' }, {}, underRoot(screens.settings));
  await forgetRun();
  assert.deepEqual(apiCalls(server.seen), [['DELETE', '/api/memory', 'Bearer render-token']]);
  assert.equal(chatRecord, null);
  await act(async () => tree.unmount());
});

test('while a delete is still waiting, the screen never says there is no saved note', async t => {
  chatRecord = null;
  let up = false;
  const server = memoryServer(() => (up ? Response.json({ deleted: true }) : Response.json({}, { status: 500 })));
  t.after(() => server.restore());
  for (const age of ['teen', 'adult'] as const) {
    up = false;
    local.set(FORGET, JSON.stringify(['earlier-token']));
    const tree = await mount('chatMemory', { ...memoryOpts, age });
    assert.ok(strings(tree).includes(en['memory.pending']), age);
    assert.doesNotMatch(strings(tree), /There is no saved note|Nothing is remembered/, age);
    up = true;
    await press(tree, en['memory.retry']);
    assert.ok(!strings(tree).includes(en['memory.pending']), age);
    assert.ok(strings(tree).includes(en[age === 'teen' ? 'memory.teen.none' : 'memory.none']), age);
    await act(async () => tree.unmount());
  }
});

test('deleting the note on screen still says an earlier one is waiting', async t => {
  asSubscriber();
  local.set(FORGET, JSON.stringify(['earlier-token']));
  const server = memoryServer((method, _path, auth) => {
    if (method !== 'DELETE') return Response.json({ summary: 'A note.' });
    return auth === 'Bearer earlier-token' ? Response.json({}, { status: 500 }) : Response.json({ deleted: true });
  });
  t.after(() => server.restore());
  const tree = await mount('chatMemory', memoryOpts);
  assert.match(strings(tree), /A note\./);
  assert.ok(strings(tree).includes(en['memory.pending']));
  await press(tree, en['memory.delete']);
  await press(tree, en['memory.yes']);
  assert.ok(strings(tree).includes(en['memory.done']));
  assert.ok(strings(tree).includes(en['memory.pending']));
  await act(async () => tree.unmount());
});

// Write your own night (Living in the end, Mindset door): adults on a paid plan only. ---------------------------
const mindsetAdult: Settings = { door: 'mindset', age: 'adult', ageSetAt: 0, voice: 'plain', language: 'en', journey: 'living-in-the-end' };
const OWN_NIGHTS = 'peace-be-still-own-nights';
const sceneText = 'I am standing in my own kitchen on a slow Sunday. The new keys are warm in my hand. Everything is quiet and done.';
const inputs = (tree: ReactTestRenderer) => host(tree, 'TextInput');
async function typeInto(tree: ReactTestRenderer, label: string, value: string) {
  const field = inputs(tree).find(n => n.props.accessibilityLabel === label);
  assert.ok(field, `no field ${label} in: ${strings(tree)}`);
  await act(async () => field.props.onChangeText(value));
}
// On a phone the saved nights live in the own-nights folder (kept out of backups), on the web preview in the browser.
const NIGHTS_FILE = 'file:///doc/own-nights/nights.json';
const phoneFiles = () => ((globalThis as any).__pbsFiles ??= new Map()) as Map<string, string>;
const ownNightsSaved = () => JSON.parse(phoneFiles().get(NIGHTS_FILE) ?? local.get(OWN_NIGHTS) ?? '[]') as Array<Record<string, unknown>>;
const clearNights = () => { local.delete(OWN_NIGHTS); phoneFiles().clear(); };
const setNights = (json: string) => { local.set(OWN_NIGHTS, json); phoneFiles().set(NIGHTS_FILE, json); };
let excludedFromBackup: string[] = [];
let backupMarks = true;
// A phone binary built with Write your own night has the ExpoSpeech native module (the phone voice) and, on iPhone,
// the backup mark for its folder (modules/backup-exclude).
const nativeOwnNight = () => ({ ExpoSpeech: {}, PBSBackupExclude: { exclude: (uri: string) => { excludedFromBackup.push(uri); return backupMarks; } } });
// The one host scroll view on screen: a new one means React mounted a fresh screen (scroll offset 0).
const scrollViewOf = (tree: ReactTestRenderer) => tree.root.findAll(n => typeof n.type === 'string' && /ScrollView$/.test(n.type))[0];
const OWN_NIGHT_CONSENT = 'peace-be-still-own-night-consent';
// Every own-night test but the consent one starts after her one-time yes to the services that read a wish.
beforeEach(() => { (globalThis as any).__pbsNative = nativeOwnNight(); (globalThis as any).__pbsFiles = new Map(); (globalThis as any).__pbsDirs = new Set(); excludedFromBackup = []; backupMarks = true; local.set(OWN_NIGHT_CONSENT, 'yes'); });

test('Write your own night: a phone on an older binary (no phone-voice module, no microphone question) never shows it, even when updated over the air', async () => {
  (globalThis as any).__pbsNative = {};
  const tree = await asPaid(() => mount('nights', mindsetAdult));
  assert.doesNotMatch(strings(tree), /Write your own night/);
  await act(async () => tree.unmount());
  const route = await asPaid(() => mount('ownNight', mindsetAdult));
  assert.equal(host(route, 'Redirect')[0]?.props.href, '/nights');
  await act(async () => route.unmount());
  const price = await mountPaid(mindsetAdult);
  assert.doesNotMatch(strings(price), /Write your own night/);
  await act(async () => price.unmount());
  // An iPhone binary with the phone voice but without the backup mark for the folder never shows it either.
  (globalThis as any).__pbsNative = { ExpoSpeech: {} };
  const noMark = await asPaid(() => mount('nights', mindsetAdult));
  assert.doesNotMatch(strings(noMark), /Write your own night/);
  await act(async () => noMark.unmount());
  (globalThis as any).__pbsNative = nativeOwnNight();
  const updated = await asPaid(() => mount('nights', mindsetAdult));
  assert.match(strings(updated), /Write your own night/);
  await act(async () => updated.unmount());
});

// The tap-through (and VoiceOver) finds a button by its accessible name. A pill's › is drawn, never part of the name:
// main went red on 27 Nov 2026 when "Write my moment" and "See plans" could not be found as "Write my moment  ›".
test('a pill button is named by its words alone, on the own-night list, editor and locked screen', async () => {
  const pillsOf = (tree: ReactTestRenderer) => host(tree, 'Pressable').filter(n => /›$/.test(textOf(n)));
  const checked: string[] = [];
  const check = (tree: ReactTestRenderer, where: string) => {
    const pills = pillsOf(tree);
    assert.ok(pills.length >= 1, `${where}: no pill found in ${strings(tree)}`);
    for (const p of pills) { assert.equal(p.props.accessibilityLabel, textOf(p).replace(/\s*›$/, ''), where); checked.push(p.props.accessibilityLabel); }
  };
  const locked = await mount('ownNight', mindsetAdult);
  check(locked, 'locked');
  await act(async () => locked.unmount());
  const editor = await asPaid(() => mount('ownNight', mindsetAdult));
  check(editor, 'saved nights');
  await press(editor, 'Write a new night');
  await typeInto(editor, 'What do you hope for?', 'TEST a quiet morning');
  check(editor, 'editor');
  await act(async () => editor.unmount());
  assert.ok(checked.includes('Write my moment') && checked.includes('See plans'), `named: ${checked.join(', ')}`);
});

test('Write your own night: a free adult sees the entry marked for a paid plan, the explanation and the existing price screen', async () => {
  clearNights();
  for (const name of ['nights', 'today'] as const) {
    const tree = await mount(name, mindsetAdult);
    assert.match(strings(tree), /Write your own night/, name);
    assert.match(strings(tree), /Paid plan/, name);
    await press(tree, 'Write your own night');
    assert.deepEqual(calls.pop(), ['push', '/own-night']);
    await act(async () => tree.unmount());
  }
  const locked = await mount('ownNight', mindsetAdult);
  assert.match(strings(locked), new RegExp(en['ownNight.locked'].slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(inputs(locked).length, 0, 'no editor without a paid plan');
  await press(locked, 'See plans');
  assert.deepEqual(calls.pop(), ['push', '/paid']);
  assert.equal(sceneRequests.length, 0);
  await act(async () => locked.unmount());
  // The price screen names it on the Mindset door for an adult, and never for a teen or on the faith door.
  const adultPrice = await mountPaid(mindsetAdult);
  assert.match(strings(adultPrice), /Write your own night: hear the moment you hope for, read softly as you fall asleep\./);
  await act(async () => adultPrice.unmount());
  for (const value of [{ ...mindsetAdult, age: 'teen' }, { ...base, journey: 'psalm-nights' }] as Settings[]) {
    const price = await mountPaid(value);
    assert.doesNotMatch(strings(price), /Write your own night/, JSON.stringify(value));
    await act(async () => price.unmount());
  }
});

test('Write your own night: a teen (paid or not), a child and the faith door never see the entry, and a direct link sends them away', async () => {
  const teen: Settings = { ...mindsetAdult, age: 'teen', voice: 'teen' };
  for (const paid of [false, true]) {
    for (const name of ['nights', 'today'] as const) {
      const tree = paid ? await asPaid(() => mount(name, teen)) : await mount(name, teen);
      assert.doesNotMatch(strings(tree), /Write your own night|Escribe tu propia noche/, `${name} paid=${paid}`);
      await act(async () => tree.unmount());
    }
    const route = paid ? await asPaid(() => mount('ownNight', teen)) : await mount('ownNight', teen);
    assert.equal(host(route, 'Redirect')[0]?.props.href, '/nights');
    assert.equal(inputs(route).length, 0);
    const play = paid ? await asPaid(() => mount('ownNightPlay', teen, { id: 'x' })) : await mount('ownNightPlay', teen, { id: 'x' });
    assert.equal(host(play, 'Redirect')[0]?.props.href, '/nights');
  }
  const child = await mount('ownNight', { ...mindsetAdult, age: 'child', journey: 'imagination-nights' });
  assert.equal(host(child, 'Redirect')[0]?.props.href, '/nights');
  const faith = await asPaid(() => mount('nights', { ...base, journey: 'psalm-nights' }));
  assert.doesNotMatch(strings(faith), /Write your own night/);
  const faithRoute = await asPaid(() => mount('ownNight', { ...base, journey: 'psalm-nights' }));
  assert.equal(host(faithRoute, 'Redirect')[0]?.props.href, '/nights');
  assert.equal(sceneRequests.length, 0, 'no wish ever left the phone');
});

test('Write your own night, paid: write -> change a word -> save; the wish goes once to the Worker with her token, and the night is kept on the phone', async () => {
  clearNights();
  sceneRequests.length = 0;
  sceneAnswer = () => Response.json({ kind: 'scene', scene: sceneText, remaining: 49 });
  local.delete(OWN_NIGHT_CONSENT);
  const tree = await asPaid(() => mount('ownNight', mindsetAdult));
  assert.match(strings(tree), /No nights saved yet\./);
  await press(tree, 'Write a new night');
  assert.match(strings(tree), /read first by a safety model on Cloudflare Workers AI, then sent once to a paid AI service/);
  await typeInto(tree, 'What do you hope for?', 'TEST a cabin by the lake with a blue door');
  await typeInto(tree, 'Who is with you? (optional)', 'my sister');
  await press(tree, '90 min');
  const formScroll = scrollViewOf(tree);
  // Apple 5.1.2(i): the first wish waits for her yes, naming every service that reads it; nothing is sent before.
  await press(tree, 'Write my moment');
  assert.equal(sceneRequests.length, 0, 'sent before her yes');
  // A fresh scroll view, so the consent never opens at the form's scroll offset (#156 review: 148-266 px down at 320 px / large text).
  const consentScroll = scrollViewOf(tree);
  assert.ok(formScroll && consentScroll && formScroll !== consentScroll, 'the consent reuses the form scroll view, so it opens scrolled down');
  // The consent is the whole screen, read from the top (#153 review N4: under the form it opened below the fold).
  const wishBox = () => inputs(tree).find(n => n.props.accessibilityLabel === 'What do you hope for?');
  assert.equal(wishBox(), undefined, 'the form is still above the consent');
  const seen = texts(tree);
  assert.ok(/Back to my hope$/.test(seen[0]) && seen[1] === 'Before your first moment', `the consent is not at the top: ${seen.slice(0, 3).join(' | ')}`);
  assert.ok(!seen.includes('What do you hope for?'), 'the wish form shows above the consent');
  await press(tree, 'Back to my hope');
  assert.equal(wishBox()?.props.value, 'TEST a cabin by the lake with a blue door', 'her words were lost behind the consent');
  await press(tree, 'Write my moment');
  assert.equal(sceneRequests.length, 0, 'sent before her yes');
  for (const name of ['Cloudflare Workers AI', 'DeepSeek V4.1 Flash', 'OpenRouter', 'DeepInfra, Together or Fireworks', 'Google Gemini'])
    assert.ok(strings(tree).includes(name), `the consent does not name ${name}`);
  const opened: string[] = [];
  (globalThis as any).__pbsOpenURL = (url: string) => opened.push(url);
  await press(tree, 'Privacy policy');
  assert.deepEqual(opened, ['https://peacebestillapp.com/privacy']);
  await press(tree, 'Agree and write my moment');
  assert.equal(local.get(OWN_NIGHT_CONSENT), 'yes');
  assert.equal(sceneRequests.length, 1);
  assert.equal(sceneRequests[0].auth, 'Bearer render-token');
  assert.deepEqual(sceneRequests[0].body, { wish: 'TEST a cabin by the lake with a blue door', who: 'my sister', lang: 'en', region: 'US' });
  const scene = inputs(tree).find(n => n.props.accessibilityLabel === 'Your moment')!;
  assert.equal(scene.props.value, sceneText);
  assert.match(strings(tree), /Written with AI\. Every word is yours to change\./);
  assert.match(strings(tree), /49 paid chat messages left today\./);
  // App Review 1.2: the AI-written moment can be reported; only the reason leaves the phone.
  await press(tree, 'Report this moment');
  await press(tree, 'Hurtful or unkind');
  assert.deepEqual(reportRequests.pop(), { ownNight: true, reason: 'hurtful' });
  assert.match(strings(tree), /No words from your moment were sent with it\./);
  await typeInto(tree, 'Your moment', sceneText.replace('slow Sunday', 'bright Saturday'));
  await press(tree, 'Save this night');
  // Kept in the phone's own-nights folder, which was marked out of iCloud and device backups first.
  assert.ok(phoneFiles().has(NIGHTS_FILE), 'the night is in the own-nights folder');
  assert.ok(!local.has(OWN_NIGHTS), 'never in the app storage that backs up');
  assert.deepEqual([...new Set(excludedFromBackup)], ['file:///doc/own-nights']);
  const kept = ownNightsSaved();
  assert.equal(kept.length, 1);
  assert.match(String(kept[0].scene), /bright Saturday/);
  assert.equal(kept[0].minutes, 90);
  assert.equal(kept[0].voice, 'phone');
  assert.match(strings(tree), /1 of 20 saved on this phone/);
  await press(tree, /bright Saturday/);
  assert.deepEqual(calls.pop(), ['push', { pathname: '/own-night/play', params: { id: kept[0].id } }]);
  // Delete asks first, then removes it from the phone.
  await press(tree, 'Delete');
  assert.match(strings(tree), /Delete this night and its recording from this phone\?/);
  await press(tree, 'Delete it');
  assert.deepEqual(ownNightsSaved(), []);
  assert.match(strings(tree), /No nights saved yet\./);
  await act(async () => tree.unmount());
});

test('Write your own night: "Not now" sends nothing and opens the editor to write it herself; no yes is kept', async () => {
  clearNights();
  local.delete(OWN_NIGHT_CONSENT);
  sceneRequests.length = 0;
  const tree = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(tree, 'Write a new night');
  await typeInto(tree, 'What do you hope for?', 'TEST a quiet morning');
  await press(tree, 'Write my moment');
  await press(tree, "Not now, I'll write it myself");
  assert.equal(sceneRequests.length, 0);
  assert.ok(!local.has(OWN_NIGHT_CONSENT));
  assert.ok(inputs(tree).some(n => n.props.accessibilityLabel === 'Your moment'), 'the editor is open');
  await act(async () => tree.unmount());
});

test('Write your own night: when the phone cannot keep the folder out of its backups, nothing is saved and she is told', async () => {
  clearNights();
  backupMarks = false;
  const tree = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(tree, 'Write a new night');
  await press(tree, 'Write it myself');
  await typeInto(tree, 'Your moment', sceneText);
  await press(tree, 'Save this night');
  assert.match(strings(tree), /That night couldn't be saved on this phone\. Try again\./);
  assert.ok(!phoneFiles().has(NIGHTS_FILE) && !local.has(OWN_NIGHTS), 'nothing written while it would reach a backup');
  await act(async () => tree.unmount());
});

test('Write your own night: offline, busy, a refusal of who she is, and today\'s limit all leave the editor open to write it herself, never a blank scene', async () => {
  const cases: Array<[string, () => Response | Promise<Response>, RegExp]> = [
    ['offline', () => { throw new TypeError('Network request failed'); }, /You're offline, so I can't write it now\. You can write it yourself below\./],
    ['500', () => new Response('nope', { status: 500 }), /I couldn't write it right now\. You can write it yourself below\./],
    ['busy', () => Response.json({ kind: 'unavailable', reason: 'busy' }), /I couldn't write it right now/],
    ['limit', () => Response.json({ kind: 'unavailable', reason: 'limit' }), /You've used today's 50 paid chat messages/],
    ['402', () => Response.json({ error: 'PAID_ONLY' }, { status: 402 }), /I couldn't write it right now/],
    ['junk', () => Response.json({ kind: 'scene', scene: '' }), /I couldn't write it right now/],
  ];
  for (const [name, answer, line] of cases) {
    clearNights();
    sceneAnswer = answer;
    const tree = await asPaid(() => mount('ownNight', mindsetAdult));
    await press(tree, 'Write a new night');
    await typeInto(tree, 'What do you hope for?', 'TEST a steady job I like');
    await press(tree, 'Write my moment');
    assert.match(strings(tree), line, name);
    const scene = inputs(tree).find(n => n.props.accessibilityLabel === 'Your moment');
    assert.ok(scene, `${name}: the editor is open`);
    assert.equal(scene.props.value, '', `${name}: never a made-up scene`);
    const save = host(tree, 'Pressable').find(n => textOf(n).includes('Save this night'))!;
    assert.equal(save.props.disabled, true, `${name}: nothing to save yet`);
    await typeInto(tree, 'Your moment', 'I am at my new desk by the window. The work is mine and it is good.');
    await press(tree, 'Save this night');
    assert.equal(ownNightsSaved().length, 1, `${name}: her own words saved`);
    await act(async () => tree.unmount());
  }
});

test('Write your own night: a crisis reply shows the card and one-tap lines, keeps nothing, and a refusal keeps her on the wish', async () => {
  clearNights();
  sceneAnswer = () => Response.json({ kind: 'crisis', crisis: 'selfharm', text: 'Please reach out right now to the 988 Suicide & Crisis Lifeline. Call or text 988, any time, day or night.' });
  const tree = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(tree, 'Write a new night');
  await typeInto(tree, 'What do you hope for?', 'TEST crisis words');
  await press(tree, 'Write my moment');
  assert.match(strings(tree), /988/);
  assert.ok(host(tree, 'Pressable').some(n => textOf(n) === 'Call 988'));
  assert.match(strings(tree), /Nothing you wrote was kept\./);
  assert.deepEqual(ownNightsSaved(), []);
  await act(async () => tree.unmount());
  sceneAnswer = () => Response.json({ kind: 'refused', text: "I can't write that one as a night scene. Try a moment from your own life, just after what you hope for has happened." });
  const refused = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(refused, 'Write a new night');
  await typeInto(refused, 'What do you hope for?', 'TEST make him leave her');
  await press(refused, 'Write my moment');
  assert.match(strings(refused), /I can't write that one as a night scene/);
  assert.ok(inputs(refused).some(n => n.props.accessibilityLabel === 'What do you hope for?'), 'still on the wish');
  assert.ok(!inputs(refused).some(n => n.props.accessibilityLabel === 'Your moment'));
  await act(async () => refused.unmount());
});

// A5: her saved nights are never silently gone. A door or language that hides Write your own night says where they are.
test('A5: a door or language that hides Write your own night says where her saved nights are; a teen, or no nights, sees nothing', async () => {
  const words = (lang: 'en' | 'ko') => (require(`../src/i18n/${lang}.json`) as Record<string, string>)['ownNight.kept'];
  const night = JSON.stringify([{ id: 'n0', scene: 'I am home.', wish: 'TEST', who: '', lang: 'en', minutes: 20, voice: 'phone', savedAt: 1 }]);
  const faith: Settings = { ...mindsetAdult, door: 'faith', journey: 'hush-harbor' };
  const cases: Array<[string, Settings, string, boolean]> = [
    ['faith door', faith, night, true],
    ['Korean', { ...mindsetAdult, language: 'ko' }, night, true],
    ['nothing saved', faith, '[]', false],
    ['teen', { ...faith, age: 'teen' }, night, false],
    ['the entry itself shows', mindsetAdult, night, false],
  ];
  for (const [name, settings, nights, shown] of cases) {
    clearNights();
    setNights(nights);
    const tree = await mount('nights', settings);
    const lang = settings.language === 'ko' ? 'ko' : 'en';
    assert.equal(strings(tree).includes(words(lang)), shown, `${name}: ${strings(tree)}`);
    await act(async () => tree.unmount());
  }
});

// A9: what she typed for a new night is still there if the app closed before she saved it.
test('A9: the words of an unsaved new night come back; cancel, save and a crisis reply drop them', async () => {
  clearNights();
  const HOPE = 'What do you hope for?';
  const hoped = (tree: ReactTestRenderer) => inputs(tree).find(n => n.props.accessibilityLabel === HOPE)?.props.value;
  const open = async () => {
    const tree = await asPaid(() => mount('ownNight', mindsetAdult));
    await press(tree, 'Write a new night');
    return tree;
  };
  const leave = (tree: ReactTestRenderer) => act(async () => tree.unmount());

  let tree = await open();
  await typeInto(tree, HOPE, 'TEST a garden of my own');
  await leave(tree);
  tree = await open();
  assert.equal(hoped(tree), 'TEST a garden of my own', 'her words were lost when she left');
  await press(tree, 'Cancel');
  await press(tree, 'Write a new night');
  assert.equal(hoped(tree), '', 'cancel kept the words');

  // Saved: the night is kept, the draft is not.
  sceneAnswer = () => Response.json({ kind: 'scene', scene: sceneText, remaining: 49 });
  await typeInto(tree, HOPE, 'TEST a cabin by the lake');
  await press(tree, 'Write my moment');
  await leave(tree);
  tree = await open();
  const moment = () => inputs(tree).find(n => n.props.accessibilityLabel === 'Your moment')?.props.value;
  assert.equal(moment(), sceneText, 'a written scene comes back on its own step');
  await press(tree, 'Save this night');
  assert.equal(ownNightsSaved().length, 1);
  await press(tree, 'Write a new night');
  assert.equal(hoped(tree), '', 'the saved night is still in the draft');

  // Words that brought up the crisis line are never kept.
  sceneAnswer = () => Response.json({ kind: 'crisis', crisis: 'selfharm', text: 'Please reach out right now. Call or text 988.' });
  await typeInto(tree, HOPE, 'TEST crisis words');
  await press(tree, 'Write my moment');
  assert.match(strings(tree), /988/);
  assert.ok(![...phoneFiles().values(), ...local.values()].some(v => String(v).includes('TEST crisis words')), 'crisis words are stored on the phone');
  await leave(tree);
});

test('Write your own night: 20 saved nights is the limit; the 21st cannot be started', async () => {
  const nights = Array.from({ length: 20 }, (_, i) => ({ id: `n${i}`, scene: `I am home. Night ${i} is calm.`, wish: 'TEST', who: '', lang: 'en', minutes: 20, voice: 'phone', savedAt: i }));
  setNights(JSON.stringify(nights));
  const tree = await asPaid(() => mount('ownNight', mindsetAdult));
  assert.match(strings(tree), /You have 20 saved nights\. Delete one to save another\./);
  assert.ok(!host(tree, 'Pressable').some(n => textOf(n).includes('Write a new night')));
  await act(async () => tree.unmount());
  clearNights();
});

test('Write your own night in Spanish, light and dark: every line Spanish, no faith or manifest words', async () => {
  clearNights();
  sceneAnswer = () => Response.json({ kind: 'scene', scene: 'Estoy en mi propia cocina. Las llaves están en mi mano. Todo está en calma.', remaining: 10 });
  for (const scheme of ['light', 'dark']) {
    (globalThis as any).__pbsScheme = scheme;
    clearNights(); // the light pass left an unsaved night, which would come back on its own step
    const spanish = { ...mindsetAdult, language: 'es' as const };
    const tree = await asPaid(() => mount('ownNight', spanish));
    await press(tree, 'Escribir una noche nueva');
    await typeInto(tree, '¿Qué esperas?', 'PRUEBA una casa pequeña');
    await press(tree, 'Escribir mi momento');
    assert.equal(sceneRequests.at(-1)!.body.lang, 'es');
    const shown = strings(tree);
    assert.match(shown, /Tu momento/);
    assert.doesNotMatch(shown, /Write|Your moment|Save this/);
    assert.deepEqual(faithContentIssues(shown), []);
    await act(async () => tree.unmount());
  }
});

test('the night screen: on night, the scene shown, Start runs the night through the one gate, Stop stops it', async () => {
  const { OwnNightPlay } = require('../src/ownNight/Play') as typeof import('../src/ownNight/Play');
  const { createNight } = require('../src/ownNight/night') as typeof import('../src/ownNight/night');
  const said: number[] = [];
  const bed: string[] = [];
  const nightRow = { id: 'n1', scene: sceneText, wish: 'TEST', who: '', lang: 'en' as const, minutes: 20 as const, voice: 'phone' as const, ai: true, savedAt: 1 };
  const make = () => createNight({ sayS: 5, every: () => () => undefined,
    bed: { start: () => bed.push('start'), playing: () => true, resume: () => undefined, setVolume: () => undefined, stop: () => bed.push('stop') },
    voice: { say: async v => { said.push(v); }, stop: () => undefined } });
  const Screen = () => <OwnNightPlay night={nightRow} close={() => calls.push(['close'])} make={make} />;
  const tree = await asPaid(() => mount('today', mindsetAdult, {}, Screen));
  assert.ok(texts(tree).includes(sceneText));
  assert.match(strings(tree), /20 min · Phone voice · Written with AI/);
  await press(tree, 'Start the night');
  assert.deepEqual(bed, ['start']);
  assert.match(strings(tree), /then the sound fades out\./);
  await press(tree, 'Stop the night');
  assert.deepEqual(bed, ['start', 'stop']);
  await act(async () => tree.unmount());
  // A free adult who reaches the screen some other way cannot start it: the gate says no.
  storePaid = false;
  listeners = new Set();
  const free = await mount('today', mindsetAdult, {}, Screen);
  const start = host(free, 'Pressable').find(n => textOf(n).includes('Start the night'))!;
  assert.equal(start.props.disabled, true);
  await act(async () => free.unmount());
});

test('web preview only: the marked TEST recording and the ?state= replies; never on a phone build', async t => {
  const { previewRecording } = require('../src/ownNight/adapters') as typeof import('../src/ownNight/adapters');
  const { isOwnNightPreview } = require('../src/ownNight/api') as typeof import('../src/ownNight/api');
  const previous = process.env.EXPO_PUBLIC_PBS_PREVIEW;
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
  const page = { origin: 'https://preview.example', search: '' };
  const browser = new Map<string, string>();
  Object.defineProperty(globalThis, 'location', { configurable: true, value: page });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => browser.get(k) ?? null, setItem: (k: string, v: string) => void browser.set(k, v), removeItem: (k: string) => void browser.delete(k) } });
  t.after(() => {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_PBS_PREVIEW; else process.env.EXPO_PUBLIC_PBS_PREVIEW = previous;
    if (location) Object.defineProperty(globalThis, 'location', location); else Reflect.deleteProperty(globalThis, 'location');
    Reflect.deleteProperty(globalThis, 'localStorage');
  });
  delete process.env.EXPO_PUBLIC_PBS_PREVIEW;
  assert.equal(previewRecording('en'), null, 'a store build has no TEST recording');
  assert.equal(isOwnNightPreview(), false);
  process.env.EXPO_PUBLIC_PBS_PREVIEW = '1';
  (globalThis as any).__pbsPlatform = 'ios';
  assert.equal(previewRecording('en'), null, 'a phone build with the switch set still refuses it');
  (globalThis as any).__pbsPlatform = 'web';
  assert.deepEqual(previewRecording('es'), { uri: 'https://preview.example/own-night-preview/test-recording-es.mp3', seconds: 11 });
  for (const lang of ['en', 'es']) assert.ok(readFileSync(`public/own-night-preview/test-recording-${lang}.mp3`).length > 10_000);
  // ?state=scene: the editor opens with the TEST moment, no network.
  clearNights();
  const before = sceneRequests.length;
  // Locked without the preview's own ?paid=1, like a free phone; then the ?state= replies.
  const lockedPreview = await mount('ownNight', mindsetAdult, { state: 'scene' });
  assert.match(strings(lockedPreview), /See plans/);
  await act(async () => lockedPreview.unmount());
  page.search = '?paid=1';
  const tree = await mount('ownNight', mindsetAdult, { state: 'scene' });
  await typeInto(tree, 'What do you hope for?', 'TEST tap-through wish');
  await press(tree, 'Write my moment');
  assert.match(String(inputs(tree).find(n => n.props.accessibilityLabel === 'Your moment')?.props.value), /^TEST moment\./);
  await press(tree, 'My voice');
  await press(tree, 'Use the TEST recording (preview)');
  await press(tree, 'Save this night');
  assert.equal(ownNightsSaved()[0].recording, 'https://preview.example/own-night-preview/test-recording-en.mp3');
  assert.equal(sceneRequests.length, before, 'the preview never calls the Worker');
  await act(async () => tree.unmount());
  clearNights();
});

test('Write your own night deletes only its own recordings: a file outside its folder is refused, and the night stays listed', async () => {
  const { removeRecording, savedNights } = require('../src/ownNight/adapters') as typeof import('../src/ownNight/adapters');
  await assert.rejects(removeRecording('file:///var/mobile/Containers/Data/Documents/audio/psalm-23.m4a'), /NOT_OUR_FILE/);
  await removeRecording('https://preview.example/own-night-preview/test-recording-en.mp3'); // a web address: nothing on the phone
  setNights(JSON.stringify([{ id: 'x1', scene: 'I am home. It is quiet.', wish: 'TEST', who: '', lang: 'en', minutes: 20, voice: 'mine', recording: 'file:///var/mobile/Documents/audio/psalm-23.m4a', recordingSeconds: 9, savedAt: 1 }]));
  assert.deepEqual(await savedNights.remove('x1'), { ok: false, reason: 'failed' });
  assert.equal(ownNightsSaved().length, 1);
  clearNights();
});

// ---- Her asks 29 Nov 2026: more "For when…" moments, the journey picker one tap from Today, a real paid button in
// Settings, and one calm paid card on Today and the empty chat for the free lane.
const { MOMENTS } = require('../src/moments') as typeof import('../src/moments');
const { OFFER_HIDDEN_KEY } = require('../src/purchases/PaidOffer') as typeof import('../src/purchases/PaidOffer');
const zhHans = require('../src/i18n/zh-Hans.json');
const zhHant = require('../src/i18n/zh-Hant.json');
const momentCopy = { en, es, ko, 'zh-Hans': zhHans, 'zh-Hant': zhHant } as Record<string, Record<string, string>>;
/** Waits until every verse card has loaded (the Bible opens on the first read). */
async function versesLoaded(tree: ReactTestRenderer, loading: string) {
  for (let i = 0; i < 150 && texts(tree).includes(loading); i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
}

test('Today on the God\'s Word door lists every "For when…" moment and each opens its own screen; the Mindset door never sees them', async () => {
  assert.ok(MOMENTS.length >= 7 && MOMENTS.length <= 9, `${MOMENTS.length} moments`);
  const person = { ...base, journey: 'psalm-nights' };
  const today = await mount('today', person);
  try {
    const list = today.root.findAll(n => n.props.testID === 'moments' && (n.type as unknown) === 'View');
    assert.equal(list.length, 1, 'one "For when…" list');
    const rows = list[0].findAll(n => (n.type as unknown) === 'Pressable');
    assert.deepEqual(rows.map(r => r.props.accessibilityLabel), MOMENTS.map(m => en[`moment.${m.id}.title`]));
    assert.deepEqual(rows.map(textOf), MOMENTS.map(m => `${en[`moment.${m.id}.row`]} ›`));
    for (const m of MOMENTS) {
      await press(today, en[`moment.${m.id}.title`]);
      assert.deepEqual(calls.pop(), ['push', { pathname: '/moment/[id]', params: { id: m.id } }]);
    }
  } finally { await act(async () => today.unmount()); }
  const mindset = { ...base, door: 'mindset', journey: 'imagination-nights' } as const;
  const mind = await mount('today', mindset);
  try {
    assert.equal(mind.root.findAll(n => n.props.testID === 'moments').length, 0);
    for (const m of MOMENTS) assert.ok(!strings(mind).includes(en[`moment.${m.id}.row`]), m.id);
  } finally { await act(async () => mind.unmount()); }
  for (const m of MOMENTS) {
    const tree = await mount('moment', mindset, { id: m.id });
    assert.equal(host(tree, 'Redirect')[0]?.props.href, '/today', `the Mindset door never opens ${m.id}`);
    await act(async () => tree.unmount());
  }
  const unknown = await mount('moment', person, { id: 'not-a-moment' });
  assert.equal(host(unknown, 'Redirect')[0]?.props.href, '/today');
  await act(async () => unknown.unmount());
});

test('every moment shows its stored verses in each language\'s Bible, its own quiet lines (never English on a Korean or Chinese screen), the help card only where it can touch harm, and Talk it through', async () => {
  for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    const loc = momentCopy[language];
    const cjk = language !== 'en' && language !== 'es';
    for (const m of MOMENTS) {
      const tree = await mount('moment', { ...base, journey: 'psalm-nights', language }, { id: m.id });
      try {
        await versesLoaded(tree, loc['reader.loading']);
        const shown = texts(tree);
        const at = `${language} ${m.id}`;
        assert.ok(shown.includes(loc[`moment.${m.id}.title`]) && shown.includes(loc[`moment.${m.id}.intro`]), at);
        assert.ok(!shown.includes(loc['daily.verseUnavailable']) && !shown.includes(loc['reader.loading']), `${at}: every verse loads`);
        const lines = momentLines(m.id, language);
        assert.ok(lines.length >= 4 && lines.length <= 10, `${at}: ${lines.length} lines`);
        const english = momentLines(m.id, 'en');
        for (const line of lines) assert.equal(shown.includes(line.text), !cjk, `${at}: ${line.text}`);
        if (cjk) for (const line of english) assert.ok(!shown.includes(line.text), `${at} shows English: ${line.text}`);
        // One citation per line, in this language's Bible: "· KJV" / "· RV1909", or the 개역한글 / 和合本 credit line under it.
        const credit = TRANSLATION_CREDIT[translationFor(language)];
        const cites = shown.filter(text => credit ? text.endsWith(`\n${credit}`) : / · (KJV|RV1909)$/.test(text));
        assert.equal(!!credit, cjk, at);
        assert.equal(cites.length, lines.length, `${at}: ${cites.join(', ')}`);
        const crisis = host(tree, 'Text').filter(n => n.props.accessibilityRole === 'link');
        assert.equal(shown.includes(loc['moment.help.label']), m.help, `${at}: help card`);
        assert.equal(crisis.length > 0, m.help, `${at}: crisis line links`);
        if (m.help) assert.ok(shown.includes(loc[`moment.${m.id}.help`]), at);
        assert.deepEqual(faithContentIssues(strings(tree)), [], at);
        await press(tree, loc['moment.talk']);
        assert.deepEqual(calls.pop(), ['navigate', { pathname: '/chat', params: { moment: m.id } }], at);
      } finally { await act(async () => tree.unmount()); }
    }
  }
  // Under 13 there is no chat, so no Talk it through.
  const child = await mount('moment', { ...base, age: 'child', journey: 'psalm-nights' }, { id: 'lonely' });
  try { assert.ok(!texts(child).includes(en['moment.talk'])); } finally { await act(async () => child.unmount()); }
});

test('a moment\'s whispered nights shelf appears only with published audio that fits it, never empty', async () => {
  const night = MOMENTS.find(m => m.id === 'night')!;
  const family = MOMENTS.find(m => m.id === 'family')!;
  assert.deepEqual(family.psalms, [], 'home is hurting has no night that fits');
  const psalm4 = audioTracks.find(track => track.kind === 'psalm-night' && track.lang === 'en' && !track.journey && track.scriptureRef?.startsWith('PSA 4:'))!;
  assert.ok(psalm4, 'the library has the Psalm 4 night');
  const person = { ...base, journey: 'psalm-nights' };
  for (const [published, id, shelf] of [[[], 'night', false], [[psalm4], 'night', true], [audioTracks, 'family', false]] as const) {
    publishedTracks = [...published];
    const tree = await mount('moment', person, { id });
    try {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
      assert.equal(texts(tree).includes(en['moment.nights']), shelf, `${id} with ${published.length} published`);
      if (shelf) {
        assert.ok(strings(tree).includes(trackTitle(psalm4, 'en')));
        await press(tree, trackTitle(psalm4, 'en'));
        assert.deepEqual(calls.pop(), ['push', { pathname: '/listen/[track]', params: { track: psalm4.sha256 } }]);
      }
    } finally { await act(async () => tree.unmount()); }
  }
  assert.ok(night.psalms.includes(4));
});

test('/grief still opens "For when you\'ve lost someone"', async () => {
  const tree = await mount('grief', { ...base, journey: 'psalm-nights' });
  try {
    assert.ok(texts(tree).includes(en['moment.grief.title']));
    assert.equal(host(tree, 'Redirect').length, 0);
  } finally { await act(async () => tree.unmount()); }
});

test('Today on both doors names her journey with "Change ›", one tap to the journey picker for that door', async () => {
  for (const [person, door, name] of [
    [{ ...base, journey: 'hush-harbor', voice: 'church' }, 'faith', en['journey.hushHarbor.name']],
    [{ ...base, door: 'mindset', journey: 'imagination-nights' }, 'mindset', en['journey.imaginationNights.name']],
  ] as const) {
    const tree = await mount('today', person);
    try {
      const row = tree.root.findAll(n => n.props.testID === 'journey-row' && (n.type as unknown) === 'View');
      assert.equal(row.length, 1, door);
      assert.ok(textOf(row[0]).includes(name), `${door}: ${textOf(row[0])}`);
      // It sits right under the Home mark, before today's own items.
      const all = texts(tree);
      assert.ok(all.indexOf(en['home.label']) < all.indexOf(name) && all.indexOf(name) < all.indexOf(en['today.journey.change'] + '  ›'));
      await press(tree, en['today.journey.changeA11y']);
      assert.deepEqual(calls.pop(), ['push', { pathname: '/journeys', params: { change: '1', door } }]);
    } finally { await act(async () => tree.unmount()); }
  }
  // The picker says where it really lives now, in every language (it is no longer only in Settings).
  for (const [lang, loc] of Object.entries(momentCopy)) {
    assert.ok(loc['journeys.intro'].includes(loc['tabs.today']), `${lang}: ${loc['journeys.intro']}`);
    assert.ok(!loc['journeys.intro'].includes(loc['settings.title']), `${lang} still says Settings: ${loc['journeys.intro']}`);
  }
});

const pills = (tree: ReactTestRenderer) => host(tree, 'Pressable').filter(n => n.props.accessibilityRole === 'button' && textOf(n).endsWith('›') && n.props.style?.({ pressed: false })?.some?.((s: any) => s?.borderRadius === 999));

test('Settings: the free lane gets the one still-water button, verb first, with the store\'s own prices; a member sees their plan; nobody under 13 sees either', async () => {
  try {
    asSubscriber(false);
    const free = await mount('settings', readyForPaid);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      const button = pills(free);
      assert.equal(button.length, 1, 'one pill');
      assert.equal(button[0].props.accessibilityLabel, en['paid.offer.cta.faith']);
      assert.ok(texts(free).includes(en['paid.offer.price'].replace('%{monthly}', '$6.29').replace('%{yearly}', '$38.49')), strings(free));
      assert.ok(!texts(free).includes(en['paid.title']), 'the old "A paid plan" row is gone');
      assert.doesNotMatch(strings(free), /trial|week|today only|hurry|ends soon/i);
      await press(free, en['paid.offer.cta.faith']);
      assert.deepEqual(calls.pop(), ['push', '/paid']);
    } finally { await act(async () => free.unmount()); }
    const mind = await mount('settings', { ...base, door: 'mindset', journey: 'imagination-nights' });
    try { assert.equal(pills(mind)[0]?.props.accessibilityLabel, en['paid.offer.cta.mindset']); } finally { await act(async () => mind.unmount()); }
    // A teen gets the same button (her ruling 24 Dec 2026).
    const teen = await mount('settings', { ...base, age: 'teen', journey: 'young-faith' });
    try {
      assert.equal(pills(teen)[0]?.props.accessibilityLabel, en['paid.offer.cta.faith']);
      await press(teen, en['paid.offer.cta.faith']);
      assert.deepEqual(calls.pop(), ['push', '/paid']);
    } finally { await act(async () => teen.unmount()); }
    asSubscriber(true);
    const member = await mount('settings', readyForPaid);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      assert.equal(pills(member).length, 0, 'a member gets no buy button');
      assert.ok(texts(member).includes(en['paid.yours']) && texts(member).includes(en['paid.yours.value']), strings(member));
      assert.ok(!host(member, 'Text').some(n => n.props.testID === 'offer-price'));
    } finally { await act(async () => member.unmount()); }
  } finally { storePaid = false; (globalThis as any).__pbsPlatform = 'web'; (globalThis as any).__pbsExpoConfig = undefined; }
  (globalThis as any).__pbsPlatform = 'web';
  const child = await mount('settings', { ...base, age: 'child', journey: 'psalm-nights' });
  try {
    assert.equal(pills(child).length, 0);
    for (const key of ['paid.offer.cta.faith', 'paid.yours', 'paid.title'] as const) assert.ok(!texts(child).includes(en[key]), key);
  } finally { await act(async () => child.unmount()); }
});

test('"Unlimited" never shows without the whole line beside it: card, Settings button and plan screen, adult and teen, five languages', async () => {
  const UNLIMITED = /unlimited|ilimitad|무제한|无限|無限/i;
  local.delete(OFFER_HIDDEN_KEY);
  asSubscriber(false);
  for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    const words = require(`../src/i18n/${language}.json`) as Record<string, string>;
    for (const age of ['adult', 'teen'] as const) for (const door of ['faith', 'mindset'] as const) {
      const person = { ...readyForPaid, language, age, voice: age === 'teen' ? 'plain' : readyForPaid.voice, ...(door === 'mindset' ? { door, journey: 'imagination-nights' } : {}) } as Settings;
      const note = words[age === 'teen' ? 'paid.fairUseTeen' : 'paid.fairUse']!.replace('%{count}', '50');
      let claimed = 0;
      for (const screen of ['today', 'settings', 'paid'] as const) {
        const tree = screen === 'paid' ? await mountPaid(person) : await mount(screen, person);
        try {
          await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
          const seen = strings(tree);
          if (!UNLIMITED.test(seen)) continue;
          claimed++;
          assert.ok(seen.includes(note), `${language} ${age} ${door} ${screen}: "Unlimited" without its line: ${seen}`);
          if (age === 'teen') assert.ok(!seen.includes(words['paid.fairUse']!.replace('%{count}', '50')), `${language} ${door} ${screen}: the adult line on a teen's phone`);
        } finally { if (screen === 'paid') await closePaid(tree); else await act(async () => tree.unmount()); }
      }
      assert.ok(claimed >= 2, `${language} ${age} ${door}: only ${claimed} screens said the word, so this test watched almost nothing`);
    }
  }
});

test('Today and the empty chat: an adult or a teen on the free lane sees one calm paid card under today\'s items (door words, store prices, Not now for two weeks); a member or a child never does', async () => {
  local.delete(OFFER_HIDDEN_KEY);
  const card = (tree: ReactTestRenderer) => tree.root.findAll(n => n.props.testID === 'paid-card' && (n.type as unknown) === 'View');
  try {
    asSubscriber(false);
    const faith = await mount('today', readyForPaid);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      assert.equal(card(faith).length, 1, strings(faith));
      const words = textOf(card(faith)[0]);
      for (const key of ['paid.offer.head.faith', 'paid.offer.body.faith']) assert.ok(words.includes(en[key]), key);
      assert.ok(words.includes(en['paid.offer.price'].replace('%{monthly}', '$6.29').replace('%{yearly}', '$38.49')));
      assert.deepEqual(faithContentIssues(words), []);
      assert.ok(!words.includes(en['paid.offer.body.faithMadeForYou']), words);
      assert.doesNotMatch(words, /trial|week|today only|hurry|ends soon|guarantee/i);
      // Below today's own items (the declaration and the night), never above them.
      const all = texts(faith);
      assert.ok(all.indexOf(en['paid.offer.head.faith']) > all.indexOf(en['today.declaration.label']), all.join(' | '));
      assert.ok(all.indexOf(en['paid.offer.head.faith']) > all.findIndex(text => text.startsWith(en['today.tonight'].split('%{')[0])));
      assert.equal(pills(faith).length, 1, 'the card\'s button is Today\'s one pill');
      await press(faith, en['paid.offer.cta.faith']);
      assert.deepEqual(calls.pop(), ['push', '/paid']);
      await press(faith, en['paid.offer.notNow']);
      assert.equal(card(faith).length, 0, 'Not now puts it away');
      const until = Number(local.get(OFFER_HIDDEN_KEY));
      assert.ok(until > Date.now() + 13 * 86_400_000 && until < Date.now() + 15 * 86_400_000, 'for two weeks');
    } finally { await act(async () => faith.unmount()); }
    const later = await mount('today', readyForPaid);
    try { assert.equal(card(later).length, 0, 'still away on the next open'); } finally { await act(async () => later.unmount()); }
    local.delete(OFFER_HIDDEN_KEY);
    const mind = await mount('today', { ...base, door: 'mindset', journey: 'imagination-nights' });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try {
      assert.equal(card(mind).length, 1);
      const words = textOf(card(mind)[0]);
      assert.ok(words.includes(en['paid.offer.head.mindset']) && !words.includes(en['paid.offer.head.faith']) && !/Bible/.test(words), words);
      // The word "unlimited" has its whole line on the same card, small, under the button.
      assert.ok(words.indexOf(en['paid.fairUse'].replace('%{count}', '50')) > words.indexOf(en['paid.offer.cta.mindset']), words);
    } finally { await act(async () => mind.unmount()); }
    local.delete(OFFER_HIDDEN_KEY);
    for (const door of ['faith', 'mindset'] as const) {
      const teen = await mount('today', { ...base, age: 'teen', voice: 'plain', door, journey: door === 'faith' ? 'young-faith' : 'imagination-nights' });
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      try {
        assert.equal(card(teen).length, 1, `${door}: ${strings(teen)}`);
        const words = textOf(card(teen)[0]);
        assert.ok(words.includes(en[door === 'faith' ? 'paid.offer.head.faith' : 'paid.offer.head.mindset']), words);
        assert.ok(words.includes(en['paid.offer.price'].replace('%{monthly}', '$6.29').replace('%{yearly}', '$38.49')), words);
        assert.ok(!words.includes(en['paid.offer.body.mindsetOwnNight']), words);
        await press(teen, en[door === 'faith' ? 'paid.offer.cta.faith' : 'paid.offer.cta.mindset']);
        assert.deepEqual(calls.pop(), ['push', '/paid']);
      } finally { await act(async () => teen.unmount()); }
    }
    for (const person of [{ ...readyForPaid }] as Settings[]) {
      asSubscriber(true);
      const tree = await mount('today', person);
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      try { assert.equal(card(tree).length, 0, `${person.age} ${storePaid ? 'member' : 'free'}`); } finally { await act(async () => tree.unmount()); }
    }
  } finally { storePaid = false; (globalThis as any).__pbsPlatform = 'web'; (globalThis as any).__pbsExpoConfig = undefined; local.delete(OFFER_HIDDEN_KEY); }
  const child = await mount('today', { ...base, age: 'child', journey: 'psalm-nights' });
  try { assert.equal(card(child).length, 0); } finally { await act(async () => child.unmount()); }
});


test('The price screen says what the yearly plan saves against paying monthly, from the two live prices, smaller than the billed price; hidden without both or under 10%', async () => {
  asSubscriber(false);
  const line = (percent: number) => en['paid.save'].replace('%{percent}', String(percent));
  try {
    // $38.49 against 12 x $6.29 is 49.004%; $38 is 49.7%, which stays 49.
    for (const [yearly, monthly, percent] of [[38.49, 6.29, 49], [38, 6.29, 49], [70, 6.29, null], [undefined, 6.29, null], [38.49, undefined, null]] as const) {
      yearlyPrice = yearly;
      monthlyPrice = monthly;
      const tree = await mountPaid(readyForPaid);
      try {
        await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
        const shown = tree.root.findAll(n => n.props.testID === 'yearly-saving' && (n.type as unknown) === 'Text');
        assert.equal(shown.length, percent === null ? 0 : 1, `${yearly} against ${monthly}: ${strings(tree)}`);
        const cards = tree.root.findAll(n => n.props.accessibilityRole === 'radio' || n.props.role === 'radio').map(n => String(n.props.accessibilityLabel ?? n.props.label));
        if (percent === null) {
          assert.ok(cards.every(label => !label.includes('%')), cards.join(' | '));
          continue;
        }
        assert.equal(textOf(shown[0]!), line(percent));
        assert.ok(cards.some(label => label.includes(line(percent))), cards.join(' | '));
        const billed = tree.root.findAll(n => (n.type as unknown) === 'Text' && n.children[0] === '$38.49')[0]!;
        assert.ok([shown[0]!.props.style].flat()[0].fontSize < [billed.props.style].flat()[0].fontSize, 'the billed amount stays the largest');
      } finally { await closePaid(tree); }
    }
  } finally { yearlyPrice = 38.49; monthlyPrice = 6.29; storePaid = false; (globalThis as any).__pbsPlatform = 'web'; (globalThis as any).__pbsExpoConfig = undefined; }
});

test('Today\'s verse card names its reference while the bundled Bible is still opening (fresh install, slow first open)', async () => {
  (globalThis as any).__pbsSqlFailures = 3;
  const tree = await mount('today', { ...base, journey: 'psalm-nights' });
  try {
    const shown = strings(tree);
    const card = texts(tree).find(x => x.startsWith(en['reader.loading']));
    assert.ok(card, `the verse words are still loading: ${shown}`);
    assert.match(card!, /\n(?:[1-3] )?[A-Z][a-z]+(?: [A-Za-z]+)* \d+:\d+(-\d+)? · KJV$/, `a reference shows under "Loading…" before the verse loads`);
  } finally {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 2000)); });
    (globalThis as any).__pbsSqlFailures = 0;
    await act(async () => tree.unmount());
  }
});

// ---- The recorder repair: old recordings, plans that ended, and a recording that says what is true. ----
const DOCS = 'file:///doc/own-nights/';
// Versions up to 1.0.3 saved the full path, inside an app folder the next update moves.
const OLD_SAVED = 'file:///var/mobile/Containers/Data/Application/OLD/Documents/own-nights/n1-1700.m4a';
const mine = { id: 'x1', scene: 'I am home. The lamp is warm.', wish: 'TEST', who: '', lang: 'en', minutes: 20, voice: 'mine', recording: OLD_SAVED, recordingSeconds: 9, savedAt: 1 };
const putFile = (name: string) => { (globalThis as any).__pbsDirs.add('file:///doc/own-nights'); phoneFiles().set(DOCS + name, 'TEST audio'); };
/** A fake microphone and speaker: what the screens asked of them. */
function fakeAudio() {
  const played: string[] = [];
  const mic = { on: false, ms: 0, stops: 0, uri: null as string | null };
  const listeners = new Set<(status: { didJustFinish: boolean }) => void>();
  const players: Array<{ playing: boolean; volume: number }> = [];
  const audio = {
    granted: true, modes: [] as unknown[], played, mic, listeners, players,
    recorder: {
      get uri() { return mic.uri; },
      // As expo-audio does it: the file and its address exist once the recorder is prepared.
      prepareToRecordAsync: async () => { mic.uri = 'file:///cache/rec.m4a'; phoneFiles().set(mic.uri, 'TEST audio'); },
      record: () => { mic.on = true; mic.ms = 4000; },
      stop: async () => { mic.on = false; mic.ms = 0; mic.stops += 1; },
      getStatus: () => ({ isRecording: mic.on, durationMillis: mic.ms }),
    },
    player: (source: { uri?: string }) => {
      const player = {
        playing: false, volume: 1, loop: false,
        play() { player.playing = true; if (source?.uri) played.push(source.uri); },
        pause() { player.playing = false; }, remove() {},
        setActiveForLockScreen() {}, clearLockScreenControls() {},
        addListener(_: string, fn: (status: { didJustFinish: boolean }) => void) { listeners.add(fn); return { remove() { listeners.delete(fn); } }; },
      };
      players.push(player);
      return player;
    },
  };
  (globalThis as any).__pbsAudio = audio;
  (globalThis as any).__pbsAppState = new Set();
  return audio;
}
const tick = (ms = 0) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)); });
const finishUp = async (tree: ReactTestRenderer) => { await act(async () => tree.unmount()); clearNights(); (globalThis as any).__pbsAudio = undefined; };
// The night screen reads the listening player too: each test brings its own, never one a test before it left.
const ownPlayer = () => testPlayer(publishedTracks[0] as Track);
const startButton = (tree: ReactTestRenderer) => host(tree, 'Pressable').find(n => textOf(n).includes(en['ownNight.start']))!;

test('a night recorded on 1.0.3 still plays after the update moved the app folder, and Delete removes the audio', async () => {
  ownPlayer();
  clearNights();
  const audio = fakeAudio();
  setNights(JSON.stringify([mine]));
  putFile('n1-1700.m4a');
  const night = await asPaid(() => mount('ownNightPlay', mindsetAdult, { id: 'x1' }));
  assert.ok(!strings(night).includes(en['ownNight.recordingMissing']), strings(night));
  assert.notEqual(startButton(night).props.disabled, true);
  await act(async () => night.unmount());
  const tree = await asPaid(() => mount('ownNight', mindsetAdult));
  assert.ok(!strings(tree).includes(en['ownNight.recordingMissing']), strings(tree));
  await press(tree, en['ownNight.delete']);
  await press(tree, en['ownNight.deleteYes']);
  assert.ok(!phoneFiles().has(DOCS + 'n1-1700.m4a'), 'no audio file is left');
  assert.deepEqual(ownNightsSaved(), []);
  assert.deepEqual(audio.played, []);
  await finishUp(tree);
});

test('a recording that cannot be found says so plainly on the list and the night, and the night cannot be started', async () => {
  ownPlayer();
  clearNights();
  fakeAudio();
  setNights(JSON.stringify([mine]));
  const tree = await asPaid(() => mount('ownNight', mindsetAdult));
  assert.ok(strings(tree).includes(en['ownNight.recordingMissing']), strings(tree));
  await act(async () => tree.unmount());
  const night = await asPaid(() => mount('ownNightPlay', mindsetAdult, { id: 'x1' }));
  assert.ok(strings(night).includes(en['ownNight.recordingMissing']), strings(night));
  assert.equal(startButton(night).props.disabled, true);
  await finishUp(night);
});

test('a plan that ended: she can still play back and delete what she recorded, and nothing new', async () => {
  clearNights();
  const audio = fakeAudio();
  setNights(JSON.stringify([mine]));
  putFile('n1-1700.m4a');
  asSubscriber(false);
  const tree = await mount('ownNight', mindsetAdult);
  await tick();
  const shown = strings(tree);
  assert.ok(shown.includes(en['ownNight.locked']) && shown.includes(en['ownNight.savedLocked']) && shown.includes(mine.scene), shown);
  for (const key of ['ownNight.edit', 'ownNight.new'] as const) assert.ok(!host(tree, 'Pressable').some(n => textOf(n).includes(en[key])), key);
  await press(tree, en['ownNight.playBack']);
  await tick();
  assert.deepEqual(audio.played, [DOCS + 'n1-1700.m4a']);
  assert.ok(!host(tree, 'Pressable').some(n => textOf(n).includes(mine.scene)), 'the night itself needs a plan');
  await press(tree, en['ownNight.delete']).catch(() => assert.fail('Delete is offered without a plan'));
  await press(tree, en['ownNight.deleteYes']);
  assert.ok(!phoneFiles().has(DOCS + 'n1-1700.m4a'));
  assert.deepEqual(ownNightsSaved(), []);
  await finishUp(tree);
});

test('a saved list that cannot be read is said, never shown as none, and no recording is swept', async () => {
  clearNights();
  fakeAudio();
  setNights('{half');
  putFile('n1-1700.m4a');
  const tree = await asPaid(() => mount('ownNight', mindsetAdult));
  assert.ok(strings(tree).includes(en['ownNight.readFailed']), strings(tree));
  assert.ok(!strings(tree).includes(en['ownNight.none']), strings(tree));
  assert.ok(phoneFiles().has(DOCS + 'n1-1700.m4a'));
  assert.ok(!button(tree, en['ownNight.new']) && !host(tree, 'Pressable').some(n => textOf(n).includes(en['ownNight.new'])), 'no new night until it is cleared');
  const { savedNights } = require('../src/ownNight/adapters') as typeof import('../src/ownNight/adapters');
  assert.deepEqual(await savedNights.save({ ...mine, lang: 'en', voice: 'mine', minutes: 20 }), { ok: false, reason: 'failed' });
  assert.equal(phoneFiles().get(NIGHTS_FILE), '{half', 'nothing is written over the unread list');
  await finishUp(tree);
});

for (const paid of [true, false]) {
  test(`a list that stays unreadable can be deleted, only when she confirms, and the recorder works again (${paid ? 'with a plan' : 'plan ended'})`, async () => {
    clearNights();
    fakeAudio();
    setNights('{half');
    putFile('n1-1700.m4a');
    asSubscriber(paid);
    const tree = await mount('ownNight', mindsetAdult);
    await tick();
    const has = (key: keyof typeof en) => host(tree, 'Pressable').some(n => textOf(n).includes(en[key]));
    await press(tree, en['ownNight.deleteAll']);
    assert.ok(strings(tree).includes(en['ownNight.deleteAllConfirm']), strings(tree));
    assert.equal(phoneFiles().get(NIGHTS_FILE), '{half');
    assert.ok(phoneFiles().has(DOCS + 'n1-1700.m4a'), 'asking deletes nothing');
    await press(tree, en['ownNight.deleteAllNo']);
    assert.ok(phoneFiles().has(DOCS + 'n1-1700.m4a'), 'Keep them keeps them');
    assert.ok(!has('ownNight.deleteAllYes'));
    (globalThis as any).__pbsNoDelete = true;
    try {
      await press(tree, en['ownNight.deleteAll']);
      await press(tree, en['ownNight.deleteAllYes']);
    } finally { (globalThis as any).__pbsNoDelete = false; }
    assert.ok(strings(tree).includes(en['ownNight.deleteAllFailed']) && strings(tree).includes(en['ownNight.readFailed']), strings(tree));
    await press(tree, en['ownNight.deleteAllYes']);
    assert.ok(!phoneFiles().has(DOCS + 'n1-1700.m4a') && !phoneFiles().has(NIGHTS_FILE), 'recordings and list are gone');
    assert.ok(!strings(tree).includes(en['ownNight.readFailed']), strings(tree));
    assert.equal(has('ownNight.new'), paid);
    const { savedNights } = require('../src/ownNight/adapters') as typeof import('../src/ownNight/adapters');
    assert.equal((await savedNights.save({ ...mine, lang: 'en', voice: 'mine', minutes: 20 })).ok, true);
    assert.equal(ownNightsSaved().length, 1);
    await finishUp(tree);
  });
}

test('while the microphone is on the night cannot be saved, and the screen says leaving drops the recording', async () => {
  clearNights();
  fakeAudio();
  asSubscriber(true);
  const tree = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(tree, 'Write a new night');
  await press(tree, 'Write it myself');
  await typeInto(tree, 'Your moment', sceneText);
  await press(tree, 'My voice');
  const save = () => host(tree, 'Pressable').find(n => textOf(n).includes('Save this night'))!;
  await press(tree, en['ownNight.record']);
  await tick();
  assert.equal(save().props.disabled, true);
  assert.ok(strings(tree).includes(en['ownNight.leaveDrops']), strings(tree));
  await press(tree, en['ownNight.stop']);
  await tick();
  assert.notEqual(save().props.disabled, true);
  await press(tree, 'Save this night');
  // The full path is what is stored, so 1.0.3 could still play it; the screen reads it by name.
  assert.match(String(ownNightsSaved()[0].recording), /^file:\/\/\/doc\/own-nights\/[^/]+\.m4a$/);
  assert.ok(phoneFiles().has(String(ownNightsSaved()[0].recording)));
  await finishUp(tree);
});

test('a recorder that reports no length after a real recording is timed by the clock and kept', async () => {
  clearNights();
  const audio = fakeAudio();
  const { tree, kept } = await recorderOn();
  await tick(700);
  audio.mic.ms = 0;
  await press(tree, en['ownNight.stop']);
  await tick();
  assert.equal(kept.length, 1, strings(tree));
  assert.equal(kept[0][1], 1);
  await finishUp(tree);
});

test('a kept recording is in its folder when keeping returns, and the sweep removes only a file no night names', async () => {
  clearNights();
  fakeAudio();
  asSubscriber(true); // a phone: the web preview has no folder to sweep
  const { keepRecording, savedNights } = require('../src/ownNight/adapters') as typeof import('../src/ownNight/adapters');
  setNights(JSON.stringify([mine]));
  putFile('n1-1700.m4a');
  putFile('orphan-1.m4a');
  phoneFiles().set('file:///cache/new.m4a', 'TEST audio');
  const name = keepRecording('file:///cache/new.m4a', 'fresh');
  assert.match(name, /^fresh-\d+\.m4a$/, 'the name only, never a path');
  assert.ok(phoneFiles().has(DOCS + name));
  await savedNights.sweep();
  assert.ok(phoneFiles().has(DOCS + 'n1-1700.m4a'), 'named by a night');
  assert.ok(phoneFiles().has(DOCS + name), 'just recorded, still in the editor');
  assert.ok(!phoneFiles().has(DOCS + 'orphan-1.m4a'));
  clearNights();
  (globalThis as any).__pbsAudio = undefined;
});

async function recorderOn(recording?: string) {
  const { Recorder } = require('../src/ownNight/Recorder') as typeof import('../src/ownNight/Recorder');
  const kept: Array<[string, number]> = [];
  const Screen = () => <Recorder nightId="n9" lang="en" recording={recording} onRecorded={(uri, seconds) => kept.push([uri, seconds])} />;
  const tree = await asPaid(() => mount('today', mindsetAdult, {}, Screen));
  await press(tree, en[recording ? 'ownNight.recordAgain' : 'ownNight.record']);
  await tick();
  assert.ok(strings(tree).includes(en['ownNight.recording']), strings(tree));
  return { tree, kept };
}

test('a call stops the recorder: the screen stops saying Recording, keeps what was said and says so', async () => {
  clearNights();
  const audio = fakeAudio();
  const { tree, kept } = await recorderOn();
  audio.mic.on = false; // the phone paused it; what was captured is still counted
  await tick(700);
  assert.ok(!strings(tree).includes(en['ownNight.recording']), strings(tree));
  assert.ok(strings(tree).includes(en['ownNight.recordingStopped']), strings(tree));
  assert.match(en['ownNight.recordingStopped'], /then save it/);
  assert.equal(kept.length, 1);
  assert.equal(kept[0][1], 4);
  assert.ok(phoneFiles().has(DOCS + kept[0][0]), 'kept in the own-nights folder');
  assert.equal(audio.mic.stops, 1);
  await finishUp(tree);
});

test('leaving the app while recording ends the recording and keeps it, instead of starting again by itself', async () => {
  clearNights();
  const audio = fakeAudio();
  const { tree, kept } = await recorderOn();
  await act(async () => { for (const fn of [...(globalThis as any).__pbsAppState]) fn('background'); });
  await tick();
  assert.ok(strings(tree).includes(en['ownNight.recordingStopped']), strings(tree));
  assert.equal(kept.length, 1);
  assert.equal(audio.mic.on, false);
  await finishUp(tree);
});

test('A2: a very quiet recording is kept and she is told to play it back; a normal one says nothing', async () => {
  for (const [db, warned] of [[-70, true], [-20, false]] as const) {
    clearNights();
    const audio = fakeAudio();
    const real = audio.recorder.getStatus.bind(audio.recorder);
    audio.recorder.getStatus = () => ({ ...real(), metering: db });
    const { tree, kept } = await recorderOn();
    await press(tree, en['ownNight.stop']);
    await tick();
    assert.equal(strings(tree).includes(en['ownNight.recordQuiet']), warned, `${db} dB: ${strings(tree)}`);
    assert.equal(kept.length, 1, 'a quiet recording is still hers');
    await finishUp(tree);
  }
});

test('A2: a phone with no room says so before recording; a microphone that is off offers phone Settings', async t => {
  clearNights();
  const { Recorder } = require('../src/ownNight/Recorder') as typeof import('../src/ownNight/Recorder');
  const Screen = () => <Recorder nightId="n9" lang="en" onRecorded={() => undefined} />;
  t.after(() => { delete (globalThis as any).__pbsDiskFree; });
  const audio = fakeAudio();
  (globalThis as any).__pbsDiskFree = 1_000_000;
  let tree = await asPaid(() => mount('today', mindsetAdult, {}, Screen));
  await press(tree, en['ownNight.record']);
  await tick();
  assert.ok(strings(tree).includes(en['ownNight.phoneFull']), strings(tree));
  assert.equal(audio.mic.on, false, 'it recorded anyway');
  await act(async () => tree.unmount());

  delete (globalThis as any).__pbsDiskFree;
  audio.granted = false;
  const opened: string[] = [];
  const openURL = (globalThis as any).__pbsOpenURL;
  t.after(() => { (globalThis as any).__pbsOpenURL = openURL; });
  tree = await asPaid(() => mount('today', mindsetAdult, {}, Screen));
  (globalThis as any).__pbsOpenURL = (url: string) => { opened.push(url); };
  await press(tree, en['ownNight.record']);
  await tick();
  assert.ok(strings(tree).includes(en['ownNight.micDenied']), strings(tree));
  await press(tree, en['reminder.settings.openPhone']);
  assert.deepEqual(opened, ['app-settings:']);
  await finishUp(tree);
});

test('an empty recording is not kept and says it was too short; the one already there stays', async () => {
  clearNights();
  const audio = fakeAudio();
  putFile('n1-1700.m4a');
  const now = Date.now;
  Date.now = () => 1_000_000; // stopped the instant it started
  const { tree, kept } = await recorderOn('n1-1700.m4a');
  audio.mic.ms = 0;
  try {
    await press(tree, en['ownNight.stop']);
    await tick();
  } finally { Date.now = now; }
  assert.ok(!phoneFiles().has('file:///cache/rec.m4a'), 'the unkept audio is not left in the cache');
  assert.ok(strings(tree).includes(en['ownNight.recordShort']), strings(tree));
  assert.ok(!strings(tree).includes(en['ownNight.recordFailed']), 'a too-short try is not called a failed save');
  assert.deepEqual(kept, []);
  assert.ok(phoneFiles().has(DOCS + 'n1-1700.m4a'));
  await finishUp(tree);
});

test('leaving the screen while recording lets the microphone go', async () => {
  clearNights();
  const audio = fakeAudio();
  const { tree, kept } = await recorderOn();
  await act(async () => tree.unmount());
  await tick();
  assert.ok(!phoneFiles().has('file:///cache/rec.m4a'), 'the dropped audio is not left in the cache');
  clearNights();
  (globalThis as any).__pbsAudio = undefined;
  assert.equal(audio.mic.stops, 1);
  assert.equal(audio.mic.on, false);
  assert.deepEqual(kept, []);
});

test('headphones out or a call during a night: the screen says Paused, and Keep going starts it again', async () => {
  ownPlayer();
  const { OwnNightPlay } = require('../src/ownNight/Play') as typeof import('../src/ownNight/Play');
  const { createNight } = require('../src/ownNight/night') as typeof import('../src/ownNight/night');
  const sound = { playing: false, changed: undefined as undefined | (() => void) };
  const make = () => createNight({ sayS: 5, every: () => () => undefined,
    bed: { start: (_, changed) => { sound.playing = true; sound.changed = changed; }, playing: () => sound.playing, resume: () => { sound.playing = true; }, setVolume: () => undefined, stop: () => { sound.playing = false; } },
    voice: { say: async () => undefined, stop: () => undefined } });
  const Screen = () => <OwnNightPlay night={{ id: 'n1', scene: mine.scene, wish: 'TEST', who: '', lang: 'en', minutes: 20, voice: 'phone', savedAt: 1 }} close={() => undefined} make={make} />;
  const tree = await asPaid(() => mount('today', mindsetAdult, {}, Screen));
  await press(tree, en['ownNight.start']);
  await act(async () => { sound.playing = false; sound.changed!(); });
  assert.ok(strings(tree).includes(en['ownNight.paused']), strings(tree));
  await press(tree, en['ownNight.keepGoing']);
  assert.equal(sound.playing, true);
  assert.ok(!strings(tree).includes(en['ownNight.paused']), strings(tree));
  await act(async () => tree.unmount());
});

test('the night sound reports a pause it did not ask for, and her recording never hangs or plays a missing file', async () => {
  clearNights();
  const audio = fakeAudio();
  const { bedOutput, recordingVoice } = require('../src/ownNight/adapters') as typeof import('../src/ownNight/adapters');
  const bed = bedOutput('TEST');
  let heard = 0;
  bed.start(0.5, () => { heard += 1; });
  assert.equal(bed.playing(), true);
  audio.players.at(-1)!.playing = false;
  for (const fn of [...audio.listeners]) fn({ didJustFinish: false });
  assert.equal(heard, 1);
  assert.equal(bed.playing(), false);
  bed.resume();
  assert.equal(bed.playing(), true);
  bed.stop();
  assert.equal(audio.listeners.size, 0);
  await assert.rejects(recordingVoice('gone.m4a').say(1), /RECORDING_MISSING/);
  putFile('n1-1700.m4a');
  const voice = recordingVoice(OLD_SAVED);
  const saying = voice.say(1);
  voice.stop();
  let settled = false;
  await Promise.race([saying.then(() => { settled = true; }), new Promise(resolve => setTimeout(resolve, 200))]);
  assert.ok(settled, 'stopping ends the saying');
  clearNights();
  (globalThis as any).__pbsAudio = undefined;
});

// ---- One wish (Mindset door): the question, her line, Today, pages and the own-night hand-off. ----
const { wishBook, WISH_KEY } = require('../src/wish/phone') as typeof import('../src/wish/phone');
const { wishAsk } = require('../src/wish/ask') as typeof import('../src/wish/ask');
const { release, HELD_LANGUAGES } = require('../src/wish/open') as typeof import('../src/wish/open');
const { SAVE_EVERY_MS } = require('../src/wish/autosave') as typeof import('../src/wish/autosave');
const { daily } = require('../src/screens/daily/Daily') as typeof import('../src/screens/daily/Daily');
const wishScreens = { wish: require('../app/wish').default, pages: require('../app/pages').default };
const WISH_FILE = 'file:///doc/own-nights/my-wish.json';
const SECRET_WISH = 'TEST a blue door on Larkspur Street';
const SECRET_PAGE = 'TEST the kettle is on and my sister is laughing in the kitchen';
const wishMindset: Settings = { ...base, door: 'mindset', journey: 'living-in-the-end' };
const storedWish = () => JSON.parse(phoneFiles().get(WISH_FILE) ?? local.get(WISH_KEY) ?? 'null');
const seedWish = (text = SECRET_WISH, pages: object[] = []) => JSON.stringify({ v: 1, wish: { id: 'w1', text, at: 1 }, pages });
const wishMount = (name: 'wish' | 'pages', value: Settings = wishMindset, params: Record<string, string> = {}) => mount('today', value, params, wishScreens[name]);
const later = (ms: number) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)); });
/** A new phone for the wish: nothing stored, and the one book re-read so no earlier test's wish is left in it. */
async function freshWish(raw?: string) {
  local.delete(WISH_KEY); phoneFiles().clear();
  if (raw !== undefined) local.set(WISH_KEY, raw);
  wishAsk.pending = false;
  await wishBook.load();
}

/** A wish test still running after 30 s is looping. node:test's own timeout cannot stop a loop that never lets the
 * event loop turn, so a second thread ends the whole process: it fails instead of growing. */
function wishTest(name: string, run: () => Promise<void>) {
  const { Worker } = require('node:worker_threads') as typeof import('node:worker_threads');
  test(name, { timeout: 30_000 }, async () => {
    const watch = new Worker(`setTimeout(() => { require('node:fs').writeSync(2, ${JSON.stringify(`still running after 30 s: ${name}\n`)}); process.kill(process.pid, 'SIGKILL'); }, 30_000)`, { eval: true });
    // The wish screens are tested with the release hold off; the hold has its own test below.
    const shipped = release.privacyWordsPublic, shippedHeld = [...HELD_LANGUAGES];
    release.privacyWordsPublic = true;
    // One clock: what the wish book stamps (Date.now) is what the screen reads (clock.now), whatever hour the test sets.
    const since = machineNow();
    oneClock.at = () => clock.now().getTime() + (machineNow() - since);
    try { await run(); } finally { oneClock.at = undefined; release.privacyWordsPublic = shipped; HELD_LANGUAGES.splice(0, HELD_LANGUAGES.length, ...shippedHeld); await watch.terminate(); }
  });
}

/** Chooses a first journey and says where onboarding sends her next. */
const afterStart = async (value: Settings, journey: string, hour: number) => {
  await freshWish(); setHour(hour);
  const picker = await mount('journeys', value);
  await press(picker, journey);
  await press(picker, `Start ${journey}`);
  (globalThis as any).__pbsSegments = ['(onboarding)', 'journeys'];
  return host(await mount('onboarding', store()), 'Redirect')[0].props.href;
};

wishTest('wish: the question follows a first Mindset journey choice; never the faith door, never the small hours', async () => {
  const mindset: Settings = { door: 'mindset', age: 'adult', ageSetAt: 0, voice: 'plain', language: 'en' };
  assert.equal(await afterStart(mindset, 'Imagination Nights', 22), '/wish');
  assert.equal(await afterStart({ ...mindset, door: 'faith' }, 'Psalm Nights', 22), '/today');
  assert.equal(await afterStart(mindset, 'Imagination Nights', 3), '/today');
  assert.equal(await afterStart(mindset, 'Imagination Nights', 4), '/today');
  assert.equal(await afterStart(mindset, 'Imagination Nights', 5), '/wish');
});

wishTest('wish: held until the privacy words are public, nobody is offered it and Today keeps "Your scene"', async () => {
  release.privacyWordsPublic = false;
  await freshWish(); setHour(22);
  const today = await mount('today', wishMindset);
  assert.match(strings(today), /Your scene/);
  assert.doesNotMatch(strings(today), /My wish/);
  await act(async () => today.unmount());
  for (const name of ['wish', 'pages'] as const) assert.equal(host(await asPaid(() => wishMount(name)), 'Redirect')[0]?.props.href, '/today', name);
  assert.equal(await afterStart(wishMindset, 'Imagination Nights', 22), '/today');
});

wishTest('wish: she writes her wish, says it as if it is here, then writes a page that saves itself', async () => {
  await freshWish();
  const asked = await wishMount('wish');
  assert.match(strings(asked), /What do you hope for\?.*This is a practice, not a promise\./s);
  // Never assert.equal on a drawn node: a failure prints the whole tree, and the diff grows without end.
  assert.equal(button(asked, en['wish.hope.keep'])?.props.disabled, true, 'the pill is named by its words and waits for hers');
  await type(asked, SECRET_WISH);
  await press(asked, en['wish.hope.keep']);
  assert.equal(storedWish().wish.text, SECRET_WISH);
  assert.match(strings(asked), /Say it as if it's here/);
  await press(asked, en['wish.now.have']);
  assert.equal(host(asked, 'TextInput')[0].props.value, 'I have ');
  // A starter alone is not a line.
  assert.equal(host(asked, 'Pressable').find(n => textOf(n).startsWith(en['wish.now.keep']))!.props.disabled, true);
  await type(asked, 'I have a blue door on Larkspur Street');
  await press(asked, en['wish.now.keep']);
  assert.equal(storedWish().wish.text, 'I have a blue door on Larkspur Street');
  assert.deepEqual(calls.pop(), ['replace', '/pages']);
  await act(async () => asked.unmount());

  const writer = await wishMount('pages');
  await type(writer, SECRET_PAGE);
  await later(SAVE_EVERY_MS + 60);
  assert.deepEqual(storedWish().pages.map((p: any) => p.text), [SECRET_PAGE]);
  assert.match(strings(writer), /Saved on this phone/);
  // Leaving the app saves the newest words at once, without waiting for the timer.
  await type(writer, `${SECRET_PAGE} and it is warm`);
  await act(async () => { for (const tell of (globalThis as any).__pbsAppState) tell('background'); });
  assert.equal(storedWish().pages[0].text, `${SECRET_PAGE} and it is warm`);
  await press(writer, en['wish.pages.done']);
  assert.deepEqual(calls.pop(), ['replace', '/today']);
  await act(async () => writer.unmount());
});

wishTest('wish: the faith door never gets the wish screens or the card, and a wish kept from before stays hidden there', async () => {
  const faith: Settings = { ...base, journey: 'psalm-nights' };
  // With no wish saved the question itself would show, so only the door keeps her out.
  await freshWish();
  assert.equal(host(await wishMount('wish', faith), 'Redirect')[0]?.props.href, '/today', 'the question');
  await freshWish(seedWish());
  assert.equal(host(await wishMount('wish', faith, { mode: 'edit' }), 'Redirect')[0]?.props.href, '/today', 'changing her wish');
  assert.equal(host(await wishMount('pages', faith), 'Redirect')[0]?.props.href, '/today', 'pages');
  const today = strings(await mount('today', faith));
  assert.doesNotMatch(today, /My wish|Larkspur|Write a page|Need a person now/);
});

wishTest('wish: Today shows her wish, lets her change or let it go, and offers one quietly to someone with none', async () => {
  await freshWish();
  const none = await mount('today', wishMindset);
  assert.match(strings(none), /My wish.*Add my wish.*Write a page/s);
  assert.doesNotMatch(strings(none), /What do you hope for/);
  assert.deepEqual(calls, [], 'an existing person is never sent to the question');
  await act(async () => none.unmount());
  setHour(2);
  const night = await mount('today', wishMindset);
  assert.doesNotMatch(strings(night), /Add my wish/);
  assert.match(strings(night), /Write a page/);
  await act(async () => night.unmount());

  setHour(22);
  await freshWish(seedWish());
  const today = await mount('today', wishMindset);
  assert.match(strings(today), /Larkspur.*Begin/s);
  await press(today, en['wish.today.change']);
  assert.deepEqual(calls.pop(), ['push', { pathname: '/wish', params: { mode: 'edit' } }]);
  await press(today, en['wish.today.letGo']);
  assert.ok(strings(today).includes(en['wish.today.letGoNote']), 'she is told what goes before she presses');
  assert.equal(storedWish().wish.text, SECRET_WISH, 'one tap never lets it go');
  await press(today, en['wish.today.letGoYes']);
  assert.equal(storedWish().wish, null);
  assert.deepEqual([...local.values()].filter(x => String(x).includes('Larkspur')), [], 'let go, and nowhere in the browser');
  await act(async () => today.unmount());

  // "See you tonight" is said from 5 AM to 6 PM; after that tonight has come.
  for (const [hour, line] of [[5, 'wish.today.done'], [17, 'wish.today.done'], [18, 'wish.today.doneNight'], [22, 'wish.today.doneNight'], [4, 'wish.today.doneNight']] as const) {
    setHour(hour);
    await freshWish(seedWish(SECRET_WISH, [{ id: 'p1', prompt: 0, text: SECRET_PAGE, at: clock.now().getTime(), savedAt: clock.now().getTime(), wishId: 'w1' }]));
    const card = await mount('today', wishMindset);
    assert.ok(texts(card).includes(en[line]), `${hour}h: ${strings(card)}`);
    await act(async () => card.unmount());
  }
});

wishTest('wish: a phone keeps her wish out of backups, and letting go leaves it in no file', async () => {
  await freshWish();
  const asked = await asPaid(() => wishMount('wish'));
  await type(asked, SECRET_WISH);
  await press(asked, en['wish.hope.keep']);
  await act(async () => asked.unmount());
  assert.equal(JSON.parse(phoneFiles().get(WISH_FILE) ?? 'null')?.wish.text, SECRET_WISH, 'kept in a file on the phone');
  assert.ok(!local.has(WISH_KEY), 'never in the app storage that backs up');
  assert.deepEqual([...new Set(excludedFromBackup)], ['file:///doc/own-nights']);

  const today = await asPaid(() => mount('today', wishMindset));
  await press(today, en['wish.today.letGo']);
  // It cannot be written: she is told in words about letting go, and the wish is still there.
  backupMarks = false;
  await press(today, en['wish.today.letGoYes']);
  assert.ok(strings(today).includes(en['wish.today.letGoFailed']), strings(today));
  assert.ok(!strings(today).includes(en['wish.notSaved']));
  assert.equal(storedWish().wish.text, SECRET_WISH);
  backupMarks = true;
  await press(today, en['wish.today.letGoYes']);
  await act(async () => today.unmount());
  assert.equal(storedWish().wish, null);
  assert.deepEqual([...phoneFiles().values(), ...local.values()].filter(x => String(x).includes('Larkspur')), [], 'let go, and in no file');

  // The folder cannot be kept out of backups: nothing new is written, and she is told.
  backupMarks = false;
  const again = await asPaid(() => wishMount('wish', wishMindset, { mode: 'add' }));
  await type(again, 'TEST new words');
  await press(again, en['wish.hope.keep']);
  assert.ok(strings(again).includes(en['wish.notSaved']), strings(again));
  assert.deepEqual([...phoneFiles().values(), ...local.values()].filter(x => String(x).includes('TEST new words')), []);
  await act(async () => again.unmount());
});

wishTest('wish: deleting all her nights keeps her wish, which lives in the same folder', async () => {
  await freshWish();
  phoneFiles().set(WISH_FILE, seedWish());
  setNights('{half');
  phoneFiles().set('file:///doc/own-nights/n1-1700.m4a', 'sound');
  const night = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(night, en['ownNight.deleteAll']);
  await press(night, en['ownNight.deleteAllYes']);
  assert.ok(!phoneFiles().has(NIGHTS_FILE) && !phoneFiles().has('file:///doc/own-nights/n1-1700.m4a'), 'the nights are gone');
  assert.equal(JSON.parse(phoneFiles().get(WISH_FILE) ?? 'null')?.wish.text, SECRET_WISH);
  await act(async () => night.unmount());
});

wishTest('wish: record a night, save a wish and a page, delete all recordings, reopen: her words are intact and no recording is left', async () => {
  await freshWish();
  clearNights();
  fakeAudio();
  const recordings = () => [...phoneFiles().keys()].filter(name => name.endsWith('.m4a'));

  const recorder = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(recorder, 'Write a new night');
  await press(recorder, 'Write it myself');
  await typeInto(recorder, 'Your moment', sceneText);
  await press(recorder, 'My voice');
  await press(recorder, en['ownNight.record']);
  await tick();
  await press(recorder, en['ownNight.stop']);
  await tick();
  await press(recorder, 'Save this night');
  assert.equal(recordings().length, 1, strings(recorder));
  await act(async () => recorder.unmount());

  const asked = await asPaid(() => wishMount('wish'));
  await type(asked, SECRET_WISH);
  await press(asked, en['wish.hope.keep']);
  await act(async () => asked.unmount());
  const writer = await asPaid(() => wishMount('pages'));
  await type(writer, SECRET_PAGE);
  await later(SAVE_EVERY_MS + 60);
  await act(async () => writer.unmount());
  const saved = phoneFiles().get(WISH_FILE) ?? '';
  assert.ok(saved.includes(SECRET_WISH) && saved.includes(SECRET_PAGE), 'both are in the file before anything is deleted');

  // The button shows when the list cannot be read.
  setNights('{half');
  const clearing = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(clearing, en['ownNight.deleteAll']);
  await press(clearing, en['ownNight.deleteAllYes']);
  assert.deepEqual(recordings(), []);
  assert.equal(phoneFiles().get(WISH_FILE), saved);
  await act(async () => clearing.unmount());

  // She reopens: the book is read again from the phone, and the clean-up of unlisted recordings runs on a readable list.
  putFile('n9-1700.m4a');
  setNights('[]');
  await wishBook.load();
  const reopened = await asPaid(() => mount('ownNight', mindsetAdult));
  await tick();
  assert.deepEqual(recordings(), [], 'no recording is left');
  assert.equal(phoneFiles().get(WISH_FILE), saved, 'the wish and pages, byte for byte');
  await act(async () => reopened.unmount());
  const today = await asPaid(() => mount('today', wishMindset));
  assert.ok(strings(today).includes(SECRET_WISH), strings(today));
  await act(async () => today.unmount());
  clearNights();
  (globalThis as any).__pbsAudio = undefined;
});

wishTest('wish: a full phone loses nothing already saved, says so, and keeps her words on screen', async () => {
  const before = seedWish(SECRET_WISH, [{ id: 'p1', prompt: 0, text: 'TEST an older page', at: 1, savedAt: 1, wishId: 'w1' }]);
  await freshWish(before);
  const storage = (globalThis as any).__pbsStorage;
  const setItem = storage.setItem;
  storage.setItem = async () => { throw new Error('QUOTA_EXCEEDED'); };
  try {
    const writer = await wishMount('pages');
    await type(writer, SECRET_PAGE);
    await later(SAVE_EVERY_MS + 60);
    assert.match(strings(writer), /That did not save/);
    assert.doesNotMatch(strings(writer), /Saved on this phone/);
    assert.equal(host(writer, 'TextInput')[0].props.value, SECRET_PAGE);
    calls = [];
    await press(writer, en['wish.pages.done']);
    assert.deepEqual(calls, [], 'the first Done after a failed save keeps her here');
    await press(writer, en['wish.pages.done']);
    assert.deepEqual(calls, [['replace', '/today']]);
    await act(async () => writer.unmount());

    const edit = await wishMount('wish', wishMindset, { mode: 'edit' });
    await type(edit, 'TEST new words');
    await press(edit, en['wish.now.keep']);
    assert.match(strings(edit), /That did not save/);
    assert.equal(host(edit, 'TextInput')[0].props.value, 'TEST new words');
    await act(async () => edit.unmount());
  } finally { storage.setItem = setItem; }
  assert.equal(local.get(WISH_KEY), before);
});

wishTest('wish: a file that cannot be read is said to be unreadable, never shown as empty, and is never written over', async () => {
  await freshWish();
  phoneFiles().set(WISH_FILE, '{"v":1,"wish":{"id":"w1","te');
  const damaged = phoneFiles().get(WISH_FILE);
  const today = await asPaid(() => mount('today', wishMindset));
  assert.match(strings(today), /We couldn't read your saved wish and pages/);
  assert.doesNotMatch(strings(today), /Add my wish/);
  await act(async () => today.unmount());
  const writer = await asPaid(() => wishMount('pages'));
  assert.match(strings(writer), /We couldn't read your saved wish and pages/);
  await type(writer, SECRET_PAGE);
  await later(SAVE_EVERY_MS + 60);
  assert.match(strings(writer), /That did not save/);
  assert.equal(phoneFiles().get(WISH_FILE), damaged);
  await act(async () => writer.unmount());
});

wishTest('wish: old journal notes stay readable under her pages, and nothing rewrites them', async () => {
  await freshWish(seedWish());
  await daily.update(value => ({ ...value, journal: { '2026-12-01': 'TEST an old note from before pages' } }));
  const kept = local.get('pbs-daily');
  const writer = await wishMount('pages');
  assert.match(strings(writer), /From your journal.*TEST an old note from before pages/s);
  await type(writer, SECRET_PAGE);
  await later(SAVE_EVERY_MS + 60);
  assert.equal(local.get('pbs-daily'), kept);
  await act(async () => writer.unmount());
  await daily.update(value => ({ ...value, journal: {} }));
});

/** Where the phone keeps a night she has not saved (ownNight/shelf; a paid render is an iPhone). */
const NIGHT_DRAFT = 'file:///doc/own-nights/draft.json';
const dropNightDraft = () => { phoneFiles().delete(NIGHT_DRAFT); phoneFiles().delete(`${NIGHT_DRAFT}.tmp`); };

wishTest('wish: own night sends nothing of her wish before her yes, then her yes sends it', async () => {
  // A paid phone: the wish is read from its file.
  await freshWish();
  phoneFiles().set(WISH_FILE, seedWish());
  local.delete(OWN_NIGHT_CONSENT);
  sceneRequests.length = 0;
  sceneAnswer = () => Response.json({ kind: 'scene', scene: sceneText, remaining: 49 });
  const night = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(night, 'Write a new night');
  const box = () => inputs(night).find(n => n.props.accessibilityLabel === 'What do you hope for?');
  assert.equal(box()!.props.value, '', 'her wish was put in the box before her yes');
  await press(night, en['wish.night.use']);
  assert.match(strings(night), /Before your first moment/);
  assert.equal(sceneRequests.length, 0);
  await press(night, en['ownNight.consent.agree']);
  assert.deepEqual(sceneRequests.map(r => r.body.wish), [SECRET_WISH]);
  await act(async () => night.unmount());

  // Once she has said yes, a new night starts with her wish already there, and still sends nothing by itself.
  sceneRequests.length = 0;
  dropNightDraft(); // the written night above was not saved, and would come back on its own step
  const next = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(next, 'Write a new night');
  await act(async () => { await Promise.resolve(); });
  assert.equal(inputs(next).find(n => n.props.accessibilityLabel === 'What do you hope for?')!.props.value, SECRET_WISH);
  assert.equal(sceneRequests.length, 0);
  await act(async () => next.unmount());
});

wishTest('wish: letting it go takes the unsaved night that holds her words, and leaves a draft of other words', async () => {
  for (const [typed, stays] of [[null, false], ['TEST a garden of my own', true]] as const) {
    await freshWish();
    phoneFiles().set(WISH_FILE, seedWish());
    local.delete(OWN_NIGHTS);
    local.set(OWN_NIGHT_CONSENT, 'yes');
    const night = await asPaid(() => mount('ownNight', mindsetAdult));
    await press(night, 'Write a new night');
    await act(async () => { await Promise.resolve(); });
    if (typed) await typeInto(night, 'What do you hope for?', typed);
    else { sceneAnswer = () => Response.json({ kind: 'scene', scene: sceneText, remaining: 49 }); await press(night, 'Write my moment'); }
    await act(async () => night.unmount());
    assert.ok(phoneFiles().has(NIGHT_DRAFT), 'the unsaved night is kept');
    const today = await asPaid(() => mount('today', wishMindset));
    await press(today, en['wish.today.letGo']);
    await press(today, en['wish.today.letGoYes']);
    await act(async () => today.unmount());
    assert.equal(storedWish().wish, null);
    assert.equal(phoneFiles().has(NIGHT_DRAFT), stays);
    assert.deepEqual([...phoneFiles().values(), ...local.values()].filter(x => String(x).includes('Larkspur')), [], 'her wish is in no file');
  }
  dropNightDraft();
  local.delete(OWN_NIGHT_CONSENT);
});

wishTest('wish: a night written by hand from a filled box, then the wish let go: her wish is in no file', async () => {
  await freshWish();
  phoneFiles().set(WISH_FILE, seedWish());
  local.delete(OWN_NIGHTS);
  local.set(OWN_NIGHT_CONSENT, 'yes');
  const night = await asPaid(() => mount('ownNight', mindsetAdult));
  await press(night, 'Write a new night');
  await act(async () => { await Promise.resolve(); });
  assert.equal(inputs(night).find(n => n.props.accessibilityLabel === 'What do you hope for?')!.props.value, SECRET_WISH, 'the box starts with her wish');
  await press(night, en['ownNight.myself']);
  await typeInto(night, 'Your moment', sceneText);
  await press(night, 'Save this night');
  await act(async () => night.unmount());
  assert.deepEqual(ownNightsSaved().map(n => n.scene), [sceneText]);
  const today = await asPaid(() => mount('today', wishMindset));
  await press(today, en['wish.today.letGo']);
  await press(today, en['wish.today.letGoYes']);
  await act(async () => today.unmount());
  assert.equal(storedWish().wish, null);
  assert.deepEqual([...phoneFiles().values(), ...local.values()].filter(x => String(x).includes('Larkspur')), [], 'her wish is in no file');
  clearNights();
  local.delete(OWN_NIGHT_CONSENT);
});

wishTest('wish: nothing she writes leaves the phone before her yes: no request, log, link, share or route carries it', async () => {
  await freshWish();
  local.delete(OWN_NIGHT_CONSENT);
  const out: string[] = [];
  const keep = (...parts: unknown[]) => out.push(parts.map(p => typeof p === 'string' ? p : JSON.stringify(p) ?? String(p)).join(' '));
  const sent = globalThis.fetch;
  const logs = { log: console.log, info: console.info, warn: console.warn, error: console.error, debug: console.debug };
  const sharing = (globalThis as any).__pbsSharing;
  (globalThis as any).__pbsSharing = { available: true, shared: [] as unknown[] };
  (globalThis as any).__pbsOpenURL = (url: string) => keep(url);
  globalThis.fetch = ((url: any, init?: RequestInit) => { keep(String(url), Object.fromEntries(new Headers(init?.headers)), String(init?.body ?? '')); return sent(url, init); }) as typeof fetch;
  for (const name of Object.keys(logs) as (keyof typeof logs)[]) console[name] = keep;
  try {
    const asked = await asPaid(() => wishMount('wish'));
    await type(asked, SECRET_WISH);
    await press(asked, en['wish.hope.keep']);
    await type(asked, `I am home: ${SECRET_WISH}`);
    await press(asked, en['wish.now.keep']);
    await act(async () => asked.unmount());
    const writer = await asPaid(() => wishMount('pages'));
    await type(writer, SECRET_PAGE);
    await press(writer, en['wish.pages.done']);
    await act(async () => writer.unmount());
    const today = await asPaid(() => mount('today', wishMindset));
    // She has written a page today, so the card's link is the one for another page.
    await press(today, en['wish.today.write']);
    await act(async () => today.unmount());
    const night = await asPaid(() => mount('ownNight', mindsetAdult));
    await press(night, 'Write a new night');
    await press(night, en['wish.night.use']);
    await act(async () => night.unmount());
    onPhone(); setHour(12);
    const phone = notificationPhone();
    const letter = await wayMount('letter');
    await type(letter, SECRET_PAGE);
    await press(letter, en['quiet.letter.seal']);
    await later(20);
    await act(async () => tellSwitch(letter).props.onPress());
    await later(20);
    assert.equal(phone.schedule.size, 1, 'the notice was not set');
    keep([...phone.schedule]);
    await act(async () => letter.unmount());
    clock.now = () => new Date(`${storedWish().letters[0].opensOn}T12:00:00`);
    const ready = await wayMount('letter');
    await press(ready, en['quiet.letter.open']);
    await later(20);
    assert.ok(strings(ready).includes(SECRET_PAGE), 'the letter did not open');
    await act(async () => ready.unmount());
    keep(calls, (globalThis as any).__pbsSharing.shared);
  } finally {
    globalThis.fetch = sent; Object.assign(console, logs); (globalThis as any).__pbsSharing = sharing;
  }
  assert.equal(storedWish().pages[0].text, SECRET_PAGE, 'the flow did not run');
  assert.deepEqual(out.filter(line => /Larkspur|kettle is on/.test(line)), []);
});

wishTest('wish: every language is asked and shown the wish in its own words', async () => {
  for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    const theirs = require(`../src/i18n/${language}.json`) as typeof en;
    const person: Settings = { ...wishMindset, language };
    await freshWish(); setHour(22);
    wishAsk.pending = true;
    (globalThis as any).__pbsSegments = ['(onboarding)', 'journeys'];
    assert.equal(host(await mount('onboarding', person), 'Redirect')[0]?.props.href, '/wish', language);
    (globalThis as any).__pbsSegments = [];
    const asked = await asPaid(() => wishMount('wish', person));
    assert.ok(strings(asked).includes(theirs['wish.hope.title']), `${language}: ${strings(asked)}`);
    await act(async () => asked.unmount());
    const today = await asPaid(() => mount('today', person));
    assert.ok(strings(today).includes(theirs['wish.today.add']), `${language}: ${strings(today)}`);
    await act(async () => today.unmount());
  }
});

wishTest('wish: a held language is not offered it, and a wish already saved still shows, all in English', async () => {
  HELD_LANGUAGES.push('es', 'ko', 'zh-Hans', 'zh-Hant');
  for (const language of ['es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    const theirs = require(`../src/i18n/${language}.json`) as typeof en;
    const waiting: Settings = { ...wishMindset, language };
    const href = (tree: ReactTestRenderer) => host(tree, 'Redirect')[0]?.props.href;

    // Nothing saved: no question, no screens, and Today keeps the card it had.
    await freshWish();
    assert.equal(href(await asPaid(() => wishMount('wish', waiting))), '/today', `${language}: the question`);
    assert.equal(href(await asPaid(() => wishMount('pages', waiting))), '/today', `${language}: pages`);
    wishAsk.pending = true;
    (globalThis as any).__pbsSegments = ['(onboarding)', 'journeys'];
    assert.equal(href(await mount('onboarding', waiting)), '/today', `${language}: no question after the journey choice`);
    (globalThis as any).__pbsSegments = [];
    const without = await asPaid(() => mount('today', waiting));
    assert.ok(strings(without).includes(theirs['today.scene.text']), `${language}: the scene card she had is there`);
    assert.deepEqual(texts(without).filter(x => x.includes(theirs['wish.today.add']) || x.includes(en['wish.today.add'])), [], language);
    await act(async () => without.unmount());

    // Saved before she switched: it is there to read, change and let go, in English.
    await freshWish();
    phoneFiles().set(WISH_FILE, seedWish());
    const today = await asPaid(() => mount('today', waiting));
    assert.ok(strings(today).includes(SECRET_WISH) && strings(today).includes(en['wish.today.letGo']), `${language}: ${strings(today)}`);
    assert.equal(strings(today).includes(theirs['wish.today.letGo']), false, `${language}: half translated`);
    await act(async () => today.unmount());
    const edit = await asPaid(() => wishMount('wish', waiting, { mode: 'edit' }));
    assert.equal(href(edit), undefined, `${language}: changing her wish`);
    assert.ok(strings(edit).includes(en['wish.now.title']), language);
    await act(async () => edit.unmount());
    const writer = await asPaid(() => wishMount('pages', waiting));
    assert.equal(href(writer), undefined, `${language}: her pages`);
    assert.ok(strings(writer).includes(en['wish.pages.done']), language);
    await act(async () => writer.unmount());

    local.delete(OWN_NIGHT_CONSENT);
    const night = await asPaid(() => mount('ownNight', { ...mindsetAdult, language }));
    // Her own night is not offered in Korean or Chinese at all, so only a Spanish phone gets as far as the editor.
    if (language === 'es') {
      await press(night, theirs['ownNight.new']);
      assert.ok(strings(night).includes(theirs['ownNight.wish']), `${language}: the editor is open`);
      assert.deepEqual(texts(night).filter(x => x.includes(en['wish.night.use']) || x.includes(theirs['wish.night.use'])), [], `${language}: her wish is not offered to her night`);
    } else {
      assert.equal(href(night), '/nights', `${language}: her own night`);
    }
    await act(async () => night.unmount());
    local.set(OWN_NIGHT_CONSENT, 'yes');
    assert.equal(phoneFiles().get(WISH_FILE), seedWish(), `${language}: her wish is as she left it`);
  }
});

// ---- The counted ways: the chooser, 3-6-9, 55x5 and the three said ways. ----
const wayScreens = { ways: require('../app/ways').default, way: require('../app/way/[way]').default };
const { letWishGo } = require('../src/wish/phone') as typeof import('../src/wish/phone');
const WAYS_FILE = 'file:///doc/own-nights/my-wish-ways.json';
/** A paying phone on the Mindset door with her wish already kept, as the app leaves it. */
async function phoneWithWish() { await freshWish(); phoneFiles().set(WISH_FILE, seedWish()); }
const wayMount = (way: string, value: Settings = wishMindset) => asPaid(() => mount('today', value, { way }, wayScreens.way));
const countNow = (tree: ReactTestRenderer) => host(tree, 'Text').find(n => n.props.testID === 'way-count')?.children.join('');
/** A card by its whole spoken label: the Write card's hint names 3-6-9 too. */
async function tapCard(tree: ReactTestRenderer, label: string) {
  const card = host(tree, 'Pressable').find(n => n.props['aria-label'] === label);
  assert.ok(card, `no card ${label} in: ${strings(tree)}`);
  await act(async () => card.props.onPress());
}

wishTest('letter: the words of a sealed letter are never drawn, and it opens on its day after the app was closed', async () => {
  await freshWish(); setHour(12);
  const words = 'TEST not to be read until its day';
  const way = await wayMount('letter');
  await type(way, words);
  await press(way, en['quiet.letter.seal']);
  await later(20);
  assert.equal(host(way, 'TextInput')[0].props.value, '');
  assert.ok(!strings(way).includes(words), strings(way));
  assert.equal(button(way, en['quiet.letter.open']), undefined, 'not offered before its day');
  await closePaid(way);
  const opens = JSON.parse(phoneFiles().get(WISH_FILE)!).letters[0].opensOn as string;
  clock.now = () => new Date(`${opens}T12:00:00`);
  const again = await wayMount('letter');
  assert.ok(!strings(again).includes(words), strings(again));
  await press(again, en['quiet.letter.open']);
  await later(20);
  assert.ok(strings(again).includes(words), strings(again));
  await closePaid(again);
});

// A letter she keeps: a copy by the share sheet when she asks, and a quiet notice on its day when she turns one on.
const { LetterSync } = require('../src/wish/LetterSync') as typeof import('../src/wish/LetterSync');
const tellSwitch = (tree: ReactTestRenderer, label: string = en['quiet.letter.tell']) => switches(tree).find(n => n.props['aria-label'] === label)!;
const letterIds = (phone: ReturnType<typeof notificationPhone>) => [...phone.schedule.keys()].filter(id => id.startsWith('pbs-letter-')).sort();
/** Writes and seals one letter on the letter screen. */
async function sealOne(way: ReactTestRenderer, words: string) {
  await type(way, words);
  await press(way, en['quiet.letter.seal']);
  await later(20);
}

wishTest('letter notice: off until she turns it on, asked only then, and it shows none of her words', async () => {
  await freshWish(); setHour(12); onPhone();
  const phone = notificationPhone();
  const way = await wayMount('letter');
  await sealOne(way, 'TEST a letter about Larkspur Street');
  assert.equal(tellSwitch(way).props['aria-checked'], false, 'off by default');
  assert.equal(phone.asked, 0, 'no phone prompt before she asks');
  assert.equal(phone.schedule.size, 0);
  assert.equal(switches(way).length, 1, 'one switch for the letter just sealed, not two');
  await act(async () => tellSwitch(way).props.onPress());
  await later(20);
  assert.equal(phone.asked, 1);
  assert.equal(tellSwitch(way).props['aria-checked'], true);
  const opens = storedWish().letters[0].opensOn as string;
  assert.deepEqual(letterIds(phone), [`pbs-letter-${opens}`]);
  const booked = phone.schedule.get(`pbs-letter-${opens}`) as { content: object; trigger: { type: string; date: Date } };
  assert.deepEqual(booked.content, { title: en['reminder.title'], body: en['quiet.letter.notice'], sound: false }, 'no data, no words of hers');
  assert.equal(booked.trigger.type, 'date');
  assert.equal(booked.trigger.date.getTime(), new Date(`${opens}T12:00:00`).getTime(), 'midday on its day');
  await act(async () => tellSwitch(way).props.onPress());
  await later(20);
  assert.equal(tellSwitch(way).props['aria-checked'], false);
  assert.deepEqual(letterIds(phone), [], 'turned off, it is cancelled');
  await closePaid(way);
});

wishTest('letter notice: refused permission leaves it off, says so and offers the phone Settings', async () => {
  await freshWish(); setHour(12); onPhone();
  const phone = notificationPhone('undetermined', 'denied');
  const opened: string[] = [];
  (globalThis as any).__pbsOpenURL = (url: string) => opened.push(url);
  const way = await wayMount('letter');
  await sealOne(way, 'TEST refused');
  await act(async () => tellSwitch(way).props.onPress());
  await later(20);
  assert.equal(tellSwitch(way).props['aria-checked'], false);
  assert.ok(strings(way).includes(en['quiet.letter.denied']), strings(way));
  assert.equal(phone.schedule.size, 0);
  assert.ok(!storedWish().letters[0].tell, 'nothing kept as on');
  await press(way, en['reminder.settings.openPhone']);
  assert.deepEqual(opened, ['app-settings:']);
  (globalThis as any).__pbsOpenURL = undefined;
  await closePaid(way);
});

wishTest('letter notice: a phone that cannot set it leaves the switch off and says so', async () => {
  await freshWish(); setHour(12); onPhone();
  const phone = notificationPhone('granted');
  phone.scheduleNotificationAsync = async () => { throw new Error('unavailable'); };
  const way = await wayMount('letter');
  await sealOne(way, 'TEST cannot set');
  await act(async () => tellSwitch(way).props.onPress());
  await later(20);
  assert.equal(tellSwitch(way).props['aria-checked'], false);
  assert.ok(strings(way).includes(en['quiet.letter.tellFailed']), strings(way));
  assert.equal(storedWish().letters[0].tell, false);
  await closePaid(way);
});

wishTest('letter notice: deleting the letter cancels it, and the app keeps the notices in step at each open', async () => {
  await freshWish(); setHour(12); onPhone();
  const phone = notificationPhone('granted');
  const way = await wayMount('letter');
  await sealOne(way, 'TEST to be deleted');
  await act(async () => tellSwitch(way).props.onPress());
  await later(20);
  assert.equal(letterIds(phone).length, 1);
  let sync!: ReactTestRenderer;
  await act(async () => { sync = create(<SettingsProvider><LetterSync /></SettingsProvider>); });
  await later(20);
  await press(way, en['quiet.letter.delete']);
  await press(way, en['quiet.letter.deleteYes']);
  await later(20);
  assert.deepEqual(letterIds(phone), [], 'a deleted letter still has its notice');
  // A notice left from a phone whose book is gone (an old install, a restore) is cancelled at the next open.
  phone.schedule.set('pbs-letter-2999-01-01', { content: { body: '' }, trigger: {} });
  phone.schedule.set('pbs-daily-reminder', { content: { body: '' }, trigger: {} });
  await act(async () => { for (const listener of (globalThis as any).__pbsAppState) listener('active'); });
  await later(20);
  assert.deepEqual([...phone.schedule.keys()], ['pbs-daily-reminder'], 'only the letter notices are touched');
  await act(async () => sync.unmount());
  await closePaid(way);
});

wishTest('letter notice: the daily reminder never wipes it', async () => {
  await freshWish(); onPhone();
  const phone = notificationPhone('granted');
  phone.schedule.set('pbs-letter-2999-01-01', { content: { body: '' }, trigger: {} });
  phone.schedule.set('pbs-daily-reminder', { content: { body: '' }, trigger: {} });
  await reminders.reminderApi()!.cancelAll();
  assert.deepEqual([...phone.schedule.keys()], ['pbs-letter-2999-01-01']);
});

wishTest('letter notice: a wish book the phone cannot read leaves the notices as they are', async () => {
  await freshWish(); onPhone();
  phoneFiles().set(WISH_FILE, '{"v":1,"wish":{"id":"w1","te');
  await wishBook.load();
  assert.equal(wishBook.state().failed, true, 'the phone really cannot read it');
  const phone = notificationPhone('granted');
  phone.schedule.set('pbs-letter-2999-01-01', { content: { body: '' }, trigger: {} });
  let sync!: ReactTestRenderer;
  await act(async () => { sync = create(<SettingsProvider><LetterSync /></SettingsProvider>); });
  await later(20);
  assert.deepEqual(letterIds(phone), ['pbs-letter-2999-01-01']);
  await act(async () => sync.unmount());
});

wishTest('letter notice: the app itself brings the notices into step when it opens', async () => {
  await freshWish(); onPhone();
  const phone = notificationPhone('granted');
  phone.schedule.set('pbs-letter-2999-01-01', { content: { body: '' }, trigger: {} });
  saved = JSON.stringify(wishMindset);
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><screens.root.Root fontsLoaded /></SettingsProvider>); });
  await later(20);
  assert.deepEqual(letterIds(phone), [], 'no letter waits, so no notice is left');
  await act(async () => tree.unmount());
});

wishTest('letter notice: turned off later in the phone Settings, the switch shows off', async () => {
  await freshWish(); setHour(12); onPhone();
  const phone = notificationPhone('granted');
  const way = await wayMount('letter');
  await sealOne(way, 'TEST later refused');
  await act(async () => tellSwitch(way).props.onPress());
  await later(20);
  assert.equal(tellSwitch(way).props['aria-checked'], true);
  phone.permission = 'denied';
  await act(async () => { for (const listener of (globalThis as any).__pbsAppState) listener('active'); });
  await later(20);
  assert.equal(tellSwitch(way).props['aria-checked'], false, 'it promised a notice the phone will not show');
  await closePaid(way);
});

wishTest('letter copy: only an opened letter, only by the share sheet, only after she is told it leaves the app', async () => {
  await freshWish(); setHour(12);
  const sharing = (globalThis as any).__pbsSharing;
  const shared: { message: string }[] = [];
  (globalThis as any).__pbsSharing = { available: true, shared };
  try {
    const words = 'TEST a copy I keep';
    const way = await wayMount('letter');
    await sealOne(way, words);
    assert.ok(!button(way, en['quiet.letter.share']), 'a sealed letter has no copy to share');
    await closePaid(way);
    clock.now = () => new Date(`${storedWish().letters[0].opensOn}T12:00:00`);
    const again = await wayMount('letter');
    await press(again, en['quiet.letter.open']);
    await later(20);
    await press(again, en['quiet.letter.share']);
    assert.ok(strings(again).includes(en['quiet.letter.leaves']), strings(again));
    assert.equal(shared.length, 0, 'nothing leaves before her tap');
    await press(again, en['quiet.letter.shareNo']);
    assert.equal(shared.length, 0);
    assert.ok(!strings(again).includes(en['quiet.letter.leaves']));
    await press(again, en['quiet.letter.share']);
    await press(again, en['quiet.letter.shareYes']);
    await later(20);
    assert.equal(shared.length, 1);
    assert.ok(shared[0].message.endsWith(`\n\n${words}`), shared[0].message);
    assert.deepEqual(Object.keys(shared[0]), ['message']);
    (globalThis as any).__pbsSharing = undefined;
    await press(again, en['quiet.letter.share']);
    await press(again, en['quiet.letter.shareYes']);
    await later(20);
    assert.ok(strings(again).includes(en['quiet.letter.shareFailed']), strings(again));
    await closePaid(again);
  } finally { (globalThis as any).__pbsSharing = sharing; }
});

const quietDay = () => Object.values(JSON.parse(phoneFiles().get(WAYS_FILE) ?? '{"days":{}}').days)[0] as { quiet: number } | undefined;
const say = (key: string, fill: Record<string, string>) => Object.entries(fill).reduce((words, [name, value]) => words.replace(`%{${name}}`, value), (en as Record<string, string>)[key]);

wishTest('wheel: a numbered list that never passes twelve lines, kept on the phone as one of her pages', async () => {
  await phoneWithWish(); setHour(12);
  const way = await wayMount('wheel');
  assert.equal(host(way, 'TextInput').length, 1);
  for (let i = 0; i < 12; i++) await act(async () => host(way, 'TextInput')[i].props.onChangeText(`TEST line ${i + 1}`));
  assert.equal(host(way, 'TextInput').length, 12, 'no thirteenth line');
  await press(way, en['quiet.wheel.done']);
  await later(30);
  const pages = storedWish().pages as Array<{ text: string }>;
  assert.equal(pages.length, 1);
  assert.equal(pages[0].text.split('\n').length, 12);
  await closePaid(way);
});

wishTest('wheel: twelve full lines are kept whole, none cut off', async () => {
  await phoneWithWish(); setHour(12);
  const way = await wayMount('wheel');
  const full = Array.from({ length: 12 }, (_, i) => String.fromCharCode(97 + i).repeat(280));
  for (let i = 0; i < 12; i++) {
    assert.equal(host(way, 'TextInput')[i].props.maxLength, 280, 'a line stops where the kept page can hold twelve of them');
    await act(async () => host(way, 'TextInput')[i].props.onChangeText(full[i]));
  }
  await press(way, en['quiet.wheel.done']);
  await later(30);
  assert.equal((storedWish().pages as Array<{ text: string }>)[0].text, full.join('\n'));
  await closePaid(way);
});

wishTest('quiet minute on Android: the polite region reads each prompt, and nothing is said a second time', async () => {
  await phoneWithWish(); setHour(12);
  const heard: string[] = [];
  (globalThis as any).__pbsAnnounced = heard;
  try {
    const way = await wayMount('minute');
    (globalThis as any).__pbsPlatform = 'android';  // wayMount's paid stand-in is an iPhone
    await press(way, en['quiet.minute.start']);
    const polite = way.root.findAll(n => (n.type as unknown) === 'View' && n.props.accessibilityLiveRegion === 'polite');
    assert.ok(polite.some(n => textOf(n).includes(en['quiet.minute.prompt1'])), strings(way));
    assert.deepEqual(heard, []);
    await closePaid(way);
  } finally { (globalThis as any).__pbsAnnounced = undefined; }
});

wishTest('quiet minute: the count follows the clock, Stop marks nothing, and the full minute marks today', async () => {
  await phoneWithWish(); setHour(12);
  const start = clock.now().getTime();
  let gone = 0;
  clock.now = () => new Date(start + gone);
  const heard: string[] = [];
  (globalThis as any).__pbsAnnounced = heard;
  (globalThis as any).__pbsPlatform = 'ios';
  try {
    const way = await wayMount('minute');
    await press(way, en['quiet.minute.start']);
    assert.ok(strings(way).includes(say('quiet.minute.left', { n: '60' })), strings(way));
    gone = 25_000; await later(400);
    assert.ok(strings(way).includes(say('quiet.minute.left', { n: '35' })), strings(way));
    assert.ok(heard.length >= 2, 'a new prompt is read out');
    await press(way, en['quiet.minute.stop']);
    gone = 200_000; await later(400);
    assert.equal(quietDay(), undefined, 'a stopped minute is not marked');
    await press(way, en['quiet.minute.start']);
    gone = 261_000; await later(400);
    assert.ok(strings(way).includes(en['quiet.minute.done']), strings(way));
    assert.equal(quietDay()?.quiet, 1);
    await closePaid(way);
  } finally { (globalThis as any).__pbsAnnounced = undefined; }
});

wishTest('two cups: one step at a time, and today is marked only when she says she drank it', async () => {
  await phoneWithWish(); setHour(12);
  const way = await wayMount('cups');
  for (const [step, next] of [[1, 'quiet.cups.next'], [2, 'quiet.cups.next'], [3, 'quiet.cups.next']] as const) {
    assert.ok(strings(way).includes(say('quiet.cups.count', { n: String(step), total: '4' })), strings(way));
    await press(way, en[next]);
  }
  assert.ok(strings(way).includes(en['quiet.cups.step4']), strings(way));
  await later(20);
  assert.equal(quietDay(), undefined, 'not marked before the last step');
  await press(way, en['quiet.cups.done']);
  await later(30);
  assert.equal(quietDay()?.quiet, 1);
  await closePaid(way);
});

wishTest('pillow: the clock and battery are light over the black screen, and go back after', async () => {
  await phoneWithWish(); setHour(12);
  nightScreens.clear();
  const way = await asPaid(() => mount('today', wishMindset, { way: 'pillow' }, underRoot(wayScreens.way)));
  assert.deepEqual(host(way, 'StatusBar').map(n => n.props.barStyle), ['dark-content']);
  await press(way, en['quiet.pillow.dim']);
  await later(30);
  assert.equal(host(way, 'Modal').length, 1);
  assert.deepEqual(host(way, 'StatusBar').map(n => n.props.barStyle), ['light-content']);
  await press(way, en['quiet.pillow.back']);
  assert.deepEqual(host(way, 'StatusBar').map(n => n.props.barStyle), ['dark-content']);
  await closePaid(way);
});

wishTest('pillow: her line alone on a black screen, gone on a press; a day that could not be saved is said', async () => {
  await phoneWithWish(); setHour(12);
  const way = await wayMount('pillow');
  assert.equal(host(way, 'Modal').length, 0);
  await press(way, en['quiet.pillow.dim']);
  await later(30);
  assert.equal(host(way, 'Modal').length, 1);
  assert.ok(strings(way).includes(SECRET_WISH), strings(way));
  await press(way, en['quiet.pillow.back']);
  assert.equal(host(way, 'Modal').length, 0);
  assert.equal(quietDay()?.quiet, 1);
  const files = phoneFiles(), set = files.set;
  files.set = () => { throw new Error('ENOSPC'); };
  try {
    await press(way, en['quiet.pillow.paper']);
    await later(30);
    assert.ok(strings(way).includes(en['wish.notSaved']), strings(way));
    assert.ok(!strings(way).includes(en['quiet.pillow.noted']), 'not said to be noted when it was not');
  } finally { files.set = set; }
  await closePaid(way);
});

wishTest('ways: the chooser is offered on Today, opens 3-6-9 and Today then offers the one she chose', async () => {
  await phoneWithWish(); setHour(9);
  const today = await asPaid(() => mount('today', wishMindset));
  await press(today, en['wish.ways.title']);
  assert.deepEqual(calls.at(-1), ['push', '/ways']);
  await closePaid(today);
  const chooser = await asPaid(() => mount('today', wishMindset, {}, wayScreens.ways));
  await tapCard(chooser, en['wish.verb.write']);
  await tapCard(chooser, en['wish.way.369']);
  assert.deepEqual(calls.at(-1), ['push', { pathname: '/way/[way]', params: { way: '369' } }]);
  await later(20);
  await closePaid(chooser);
  const again = await asPaid(() => mount('today', wishMindset));
  assert.ok(strings(again).includes(en['wish.today.way.369']), strings(again));
  await closePaid(again);
});

wishTest('ways: 3-6-9 keeps a typed line and half a line through closing, and paper finishes the part', async () => {
  await phoneWithWish(); setHour(9);
  const first = await wayMount('369');
  assert.equal(countNow(first), '0 of 3');
  await press(first, en['wish.ways.type']);
  await typeInto(first, en['wish.ways.lineLabel'], 'TEST my key is in the blue door');
  await press(first, en['wish.ways.keepLine']);
  assert.equal(countNow(first), '1 of 3');
  // Half a line, then she closes it.
  await typeInto(first, en['wish.ways.lineLabel'], 'TEST half a li');
  await closePaid(first);
  const back = await wayMount('369');
  assert.equal(countNow(back), '1 of 3');
  assert.equal(inputs(back)[0]?.props.value, 'TEST half a li');
  // Paper counts in full.
  await press(back, en['wish.ways.paper']);
  assert.equal(countNow(back), '3 of 3');
  assert.ok(strings(back).includes(en['wish.369.partDone']), strings(back));
  await closePaid(back);
});

wishTest('ways: 55x5 and the mirror count, and nothing on a way screen is clipped by large text', async () => {
  await phoneWithWish(); setHour(21);
  for (const way of ['369', '55x5', 'repeat', 'mirror', 'whisper']) {
    const tree = await wayMount(way);
    if (way === '55x5') {
      await press(tree, en['wish.55x5.paper']);
      assert.ok(strings(tree).includes('Day 1 of 5'), strings(tree));
    } else if (way === '369') {
      await press(tree, en['wish.ways.type']);
    } else {
      await press(tree, en['wish.ways.said']);
      assert.equal(countNow(tree), '1 of 3', way);
    }
    const fixed = ['Text', 'TextInput', 'Pressable'].flatMap(type => host(tree, type)).filter(n => {
      const style = Object.assign({}, ...[typeof n.props.style === 'function' ? n.props.style({ pressed: false }) : n.props.style].flat(5).filter(Boolean));
      // Names, titles and labels stop growing at 1.7 times or more (they wrap, never clip); nothing may stop sooner.
      return style.height !== undefined || style.maxHeight !== undefined || n.props.allowFontScaling === false || n.props.maxFontSizeMultiplier < 1.7;
    }).map(n => n.props.accessibilityLabel ?? n.children.join(''));
    assert.deepEqual(fixed, [], way);
    // At rest her wish wraps in full, however large her text is.
    assert.equal(host(tree, 'Text').find(n => n.props.testID === 'her-line')?.props.numberOfLines, undefined, way);
    await closePaid(tree);
  }
});

wishTest('ways: a damaged count says so and offers a retry, and her wish still shows', async () => {
  await phoneWithWish(); phoneFiles().set(WAYS_FILE, '{half'); setHour(9);
  const tree = await wayMount('369');
  assert.ok(strings(tree).includes(en['wish.ways.unreadable']), strings(tree));
  assert.ok(strings(tree).includes(SECRET_WISH), strings(tree));
  assert.equal(countNow(tree), undefined, 'never shown as a count of zero');
  assert.equal(phoneFiles().get(WAYS_FILE), '{half', 'nothing is written over it');
  await closePaid(tree);
});

wishTest('ways: letting the wish go takes its counts with it', async () => {
  await phoneWithWish(); setHour(9);
  const tree = await wayMount('mirror');
  await press(tree, en['wish.ways.said']);
  assert.ok(phoneFiles().has(WAYS_FILE));
  await act(async () => { assert.equal(await letWishGo(), true); });
  assert.ok(!phoneFiles().has(WAYS_FILE), 'the counts are gone');
  await closePaid(tree);
});

wishTest('ways: never on the faith door; until the privacy words are public they are not offered, and a saved wish is never hidden', async () => {
  const gated = [['ways', {}], ...['369', 'thanks', 'one', 'showing', 'letgo'].map(way => ['way', { way }] as const)] as const;
  for (const [name, params] of gated) {
    await phoneWithWish();
    const faith = await asPaid(() => mount('today', { ...wishMindset, door: 'faith', journey: 'hush-harbor' }, params, wayScreens[name]));
    assert.equal(host(faith, 'Redirect')[0]?.props.href, '/today', `faith door: ${name}`);
    await closePaid(faith);
    release.privacyWordsPublic = false;
    const kept = await asPaid(() => mount('today', wishMindset, params, wayScreens[name]));
    assert.equal(host(kept, 'Redirect').length, 0, `her saved wish still opens: ${name}`);
    await closePaid(kept);
    await freshWish();
    const held = await asPaid(() => mount('today', wishMindset, params, wayScreens[name]));
    assert.equal(host(held, 'Redirect')[0]?.props.href, '/today', `held: ${name}`);
    await closePaid(held);
    release.privacyWordsPublic = true;
  }
});

wishTest('ways: counting is free, on a phone that has never paid', async () => {
  await freshWish(seedWish()); setHour(9);
  const tree = await mount('today', wishMindset, { way: 'mirror' }, wayScreens.way);
  assert.equal(host(tree, 'Redirect').length, 0, strings(tree));
  await press(tree, en['wish.ways.said']);
  assert.equal(countNow(tree), '1 of 3');
  await act(async () => tree.unmount());
});

wishTest('ways: two 3-6-9 reminder switches flipped at once both stay on', async () => {
  await phoneWithWish(); setHour(9);
  const phone = notificationPhone('granted');
  local.delete(REMINDER_KEY);
  reminders.resetReminderForTests();
  const tree = await wayMount('369');
  await press(tree, en['wish.369.remind']);
  await later(20);
  const toggle = (part: 'morning' | 'night') => host(tree, 'Pressable').find(n => n.props.role === 'switch' && n.props['aria-label'] === en[`wish.369.${part}`])!;
  const [morning, night] = [toggle('morning'), toggle('night')];
  await act(async () => { morning.props.onPress(); night.props.onPress(); });
  await later(20);
  assert.deepEqual([...phone.schedule.keys()].sort(), [IDS_369[0], IDS_369[2]].sort());
  assert.deepEqual([toggle('morning').props['aria-checked'], toggle('night').props['aria-checked']], [true, true]);
  await closePaid(tree);
});

wishTest('wish: Today marks a written day by the day that turns at 4 a.m., as the ways do', async () => {
  const page = (at: number) => seedWish(SECRET_WISH, [{ id: 'p1', prompt: 0, text: SECRET_PAGE, at, savedAt: at, wishId: 'w1' }]);
  const todayAt = (hour: number, daysBack = 0) => { const d = new Date(); d.setDate(d.getDate() - daysBack); d.setHours(hour, 12, 0, 0); return d.getTime(); };
  const marked = async () => {
    const card = await mount('today', wishMindset);
    const found = [en['wish.today.done'], en['wish.today.doneNight']].some(line => strings(card).includes(line));
    await act(async () => card.unmount());
    return found;
  };
  // Written at 1 a.m., read at 9: the same date on the calendar, but that line belonged to the night before.
  setHour(9); await freshWish(page(todayAt(1)));
  assert.equal(await marked(), false);
  // Written last night at 11, read at 1 a.m.: the date has changed and the day has not.
  setHour(1); await freshWish(page(todayAt(23, 1)));
  assert.equal(await marked(), true);
});

// ---- Notice and return: what showed up, thank you, one small thing, letting go, and coming back. ----
const { VISIT_KEY } = require('../src/wish/phone') as typeof import('../src/wish/phone');
const everythingStored = () => JSON.stringify([...phoneFiles(), ...local]);
const freeWay = (way: string) => mount('today', wishMindset, { way }, wayScreens.way);
const closeFree = (tree: ReactTestRenderer) => act(async () => tree.unmount());

wishTest('notice: she keeps what showed up, deletes a line only on the second tap, and says it is here', async () => {
  await freshWish(seedWish()); setHour(9);
  const tree = await freeWay('showing');
  assert.equal(host(tree, 'Redirect').length, 0, strings(tree));
  assert.ok(strings(tree).includes(en['wish.showing.empty']), strings(tree));
  assert.ok(strings(tree).includes(en['wish.needPerson']), strings(tree));
  await typeInto(tree, en['wish.showing.body'], 'TEST a landlord replied about a north-facing room');
  await press(tree, en['wish.showing.keep']);
  assert.equal(storedWish().seen[0].text, 'TEST a landlord replied about a north-facing room');
  assert.equal(inputs(tree)[0]?.props.value, '', 'the box is ready for the next one');
  assert.ok(strings(tree).includes('north-facing room'), strings(tree));
  await press(tree, en['wish.showing.delete']);
  assert.equal(storedWish().seen.length, 1, 'one tap never deletes');
  await press(tree, en['wish.pages.deleteYes']);
  assert.equal(storedWish().seen.length, 0);
  await press(tree, en['wish.showing.here']);
  assert.equal(storedWish().wish.arrivedAt, undefined, 'she is asked first');
  await press(tree, en['wish.showing.hereYes']);
  assert.ok(storedWish().wish.arrivedAt > 0);
  assert.equal(storedWish().wish.text, SECRET_WISH);
  await closeFree(tree);
});

wishTest('notice: an arrived wish shows on Today with its date and offers the next one', async () => {
  await freshWish(JSON.stringify({ v: 1, wish: { id: 'w1', text: SECRET_WISH, at: 1, arrivedAt: clock.now().getTime() }, pages: [] })); setHour(9);
  const today = await mount('today', wishMindset);
  assert.ok(strings(today).includes(en['wish.today.arrived'].split('%{date}')[0]), strings(today));
  assert.ok(strings(today).includes(en['wish.today.add']), strings(today));
  assert.ok(!strings(today).includes(en['wish.today.begin']), strings(today));
  await closeFree(today);
});

wishTest('notice: back after a week, the line she noticed is under the greeting until she picks it up', async () => {
  const evidence = 'TEST A landlord replied about a north-facing room.';
  await freshWish(JSON.stringify({ v: 1, wish: { id: 'w9', text: SECRET_WISH, at: 1 }, pages: [], seen: [{ id: 's1', wishId: 'w9', text: evidence, at: 1 }] }));
  local.set(VISIT_KEY, JSON.stringify({ wishId: 'w9', day: '2000-01-01' }));
  setHour(9);
  release.off = ['return'];
  try {
    const off = await mount('today', wishMindset);
    await later(20);
    assert.ok(!strings(off).includes(en['wish.return.title']), strings(off));
    await closeFree(off);
  } finally { release.off = []; }
  const today = await mount('today', wishMindset);
  await later(20);
  assert.ok(strings(today).includes(en['wish.return.title']), strings(today));
  assert.ok(strings(today).includes(evidence), strings(today));
  await press(today, en['wish.return.pick']);
  assert.ok(!strings(today).includes(en['wish.return.title']), strings(today));
  await closeFree(today);
});

wishTest('notice: thank you keeps the lines she wrote as one page, and nothing when all are empty', async () => {
  await freshWish(); setHour(21);
  const empty = await freeWay('thanks');
  await typeInto(empty, en['wish.thanks.line'].replace('%{n}', '1'), '   ');
  await press(empty, en['wish.pages.done']);
  assert.equal(storedWish()?.pages.length ?? 0, 0);
  await closeFree(empty);
  const tree = await freeWay('thanks');
  const line = (n: number) => en['wish.thanks.line'].replace('%{n}', String(n));
  await typeInto(tree, line(1), 'TEST my sister');
  await press(tree, en['wish.thanks.more']);
  await typeInto(tree, line(4), 'TEST the warm kettle');
  await press(tree, en['wish.pages.done']);
  assert.deepEqual(storedWish().pages.map((p: any) => p.text), [`${en['wish.now.thanks']}\nTEST my sister\nTEST the warm kettle`]);
  await closeFree(tree);
});

wishTest('notice: one small thing is kept as she types and is there when she comes back', async () => {
  await phoneWithWish(); setHour(9);
  const tree = await wayMount('one');
  await typeInto(tree, en['wish.one.thing'], 'TEST ring the letting agent');
  await later(SAVE_EVERY_MS + 150);
  assert.ok(everythingStored().includes('TEST ring the letting agent'), 'on the phone without leaving the box');
  await press(tree, en['wish.one.did']);
  assert.ok(strings(tree).includes(en['wish.one.done']), strings(tree));
  await closePaid(tree);
  const again = await wayMount('one');
  assert.equal(inputs(again)[0]?.props.value, 'TEST ring the letting agent');
  assert.ok(strings(again).includes(en['wish.one.done']), strings(again));
  await closePaid(again);
});

wishTest('notice: what is not hers to carry is let go and written nowhere, and the monthly day is hers to set', async () => {
  await phoneWithWish(); setHour(9);
  const switching = await wayMount('letgo');
  await press(switching, en['wish.letgo.monthly']);
  assert.equal(storedWish().monthly, clock.now().getDate());
  await closePaid(switching);
  const due = await asPaid(() => mount('today', wishMindset));
  assert.ok(strings(due).includes(en['wish.today.way.letgo']), strings(due));
  await closePaid(due);
  const tree = await wayMount('letgo');
  await typeInto(tree, en['wish.letgo.notMine'], 'TEST what my cousin thinks of me');
  await later(SAVE_EVERY_MS + 150);
  assert.ok(!everythingStored().includes('cousin'), 'not while it is in the box');
  await press(tree, en['wish.letgo.button']);
  assert.ok(strings(tree).includes(en['wish.letgo.done']), strings(tree));
  assert.equal(inputs(tree).find(n => n.props.accessibilityLabel === en['wish.letgo.notMine'])?.props.value, '');
  assert.ok(!everythingStored().includes('cousin'), 'nor after');
  assert.ok(everythingStored().includes('released'), 'only that she let something go');
  await closePaid(tree);
  // Once she has let something go, the day is done: Today stops asking.
  const after = await asPaid(() => mount('today', wishMindset));
  assert.ok(!strings(after).includes(en['wish.today.way.letgo']), strings(after));
  await closePaid(after);
});

wishTest('notice: See and Notice are on the chooser, and a way switched off is neither listed nor opened', async () => {
  await phoneWithWish(); setHour(9);
  const chooser = await asPaid(() => mount('today', wishMindset, {}, wayScreens.ways));
  await press(chooser, en['wish.verb.see']);
  assert.ok(strings(chooser).includes(en['wish.way.one']), strings(chooser));
  await press(chooser, en['wish.verb.notice']);
  assert.ok(strings(chooser).includes(en['wish.way.showing']), strings(chooser));
  assert.ok(strings(chooser).includes(en['wish.way.letgo']), strings(chooser));
  await closePaid(chooser);
  release.off = ['showing'];
  try {
    const without = await asPaid(() => mount('today', wishMindset, {}, wayScreens.ways));
    await press(without, en['wish.verb.notice']);
    assert.ok(!strings(without).includes(en['wish.way.showing']), strings(without));
    assert.ok(strings(without).includes(en['wish.way.letgo']), strings(without));
    await closePaid(without);
    const opened = await freeWay('showing');
    assert.equal(host(opened, 'Redirect')[0]?.props.href, '/today');
    await closeFree(opened);
  } finally { release.off = []; }
});

wishTest('ways: a part picked last night never takes this morning\'s line, with the box closed or still open', async () => {
  for (const stillTyping of [false, true]) {
    await phoneWithWish();
    clock.now = () => new Date(2026, 11, 22, 21, 12);
    const tree = await wayMount('369');
    await press(tree, en['wish.ways.type']);
    await act(async () => inputs(tree)[0].props.onFocus());
    if (!stillTyping) await act(async () => inputs(tree)[0].props.onBlur());
    assert.equal(countNow(tree), '0 of 9');
    clock.now = () => new Date(2026, 11, 23, 9, 12);
    await act(async () => { for (const tell of (globalThis as any).__pbsAppState) tell('active'); });
    assert.equal(countNow(tree), '0 of 3', `still typing: ${stillTyping}`);
    await closePaid(tree);
  }
});

wishTest('ways: deleting all of a kept half line leaves the box to type in', async () => {
  await phoneWithWish(); setHour(9);
  const first = await wayMount('369');
  await press(first, en['wish.ways.type']);
  await typeInto(first, en['wish.ways.lineLabel'], 'TEST half');
  await closePaid(first);
  const back = await wayMount('369');
  assert.equal(inputs(back)[0]?.props.value, 'TEST half');
  await typeInto(back, en['wish.ways.lineLabel'], '');
  await later(700);
  assert.equal(inputs(back).length, 1);
  await closePaid(back);
});

wishTest('ways: a counts file left behind by a let-go is deleted when Today next opens', async () => {
  await freshWish(); phoneFiles().set(WAYS_FILE, '{"left":"behind"}');
  const today = await asPaid(() => mount('today', wishMindset));
  await later(20);
  assert.ok(!phoneFiles().has(WAYS_FILE));
  await closePaid(today);
});

// Every switch from a plan's paid chat to free chat asks before the first message goes (consent review 23 Dec 2026).
test('a yes to free chat is used up once the paid service answers again: the next switch asks again', async () => {
  const fetch = globalThis.fetch;
  const sent: Array<{ overflowConsent?: boolean }> = [];
  const answer = (over: object) => ({ kind: 'answer', ai: true, text: 'An answer.', scripture: [], remaining: null, limit: null, reminder: false, ...over });
  // The paid service is down (she is asked, and says yes), one free answer, then the paid service answers again.
  const replies = [answer({ kind: 'overflow_consent', ai: false, text: 'Free chat?' }), answer({ notPrivate: true }), answer({ remaining: 10, limit: 50 }), answer({ remaining: 9, limit: 50 })];
  globalThis.fetch = async (url, options) => String(url).endsWith('/chat')
    ? (sent.push(JSON.parse(String(options?.body))), Response.json(replies.shift()))
    : Response.json({ private: false });
  local.set('peace-be-still-chat-disclosure-v2', 'yes');
  const tree = await asPaid(() => mount('chat', { ...base, journey: 'psalm-nights' }));
  try {
    const say = async (words: string) => { await type(tree, words); await press(tree, en['chat.send']); await settle(); };
    await say('one');
    await press(tree, en['chat.overflow.continue']);
    await settle();
    await say('two');
    await say('three');
    assert.deepEqual(sent.map(body => body.overflowConsent === true), [false, true, true, false]);
    assert.equal(local.get('peace-be-still-chat-overflow-day'), undefined);
  } finally {
    globalThis.fetch = fetch;
    local.delete('peace-be-still-chat-disclosure-v2');
    local.delete('peace-be-still-chat-overflow-day');
    await closePaid(tree);
  }
});

test('a plan drops the earlier yes to free chat: when the plan ends she is asked before anything goes', async () => {
  const fetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ private: false });
  local.set('peace-be-still-chat-disclosure-v2', 'yes');
  local.set('peace-be-still-free-chat-consent-v2', 'yes');
  const tree = await asPaid(() => mount('chat', { ...base, journey: 'psalm-nights' }));
  try {
    await settle();
    assert.equal(local.get('peace-be-still-free-chat-consent-v2'), undefined);
    await act(async () => listeners.forEach(fn => fn(customerInfo(false))));
    await settle();
    assert.equal(tree.root.findAll(n => n.props.testID === 'free-continue').length > 0, true);
    assert.equal(host(tree, 'TextInput').length, 0);
  } finally {
    globalThis.fetch = fetch;
    local.delete('peace-be-still-chat-disclosure-v2');
    local.delete('peace-be-still-free-chat-consent-v2');
    await closePaid(tree);
  }
});

// The largest text on a 320 wide phone broke the chat title letter by letter, a price inside its number, and words
// inside their middle on Today and Nights. One test per screen; names stop at 2x (src/ui NAME_SCALE).
const styleOf = (style: unknown) => Object.assign({}, ...[style].flat(5).filter(Boolean)) as Record<string, unknown>;
const atScale = async (fontScale: number, run: () => Promise<void>) => {
  (globalThis as any).__pbsFontScale = fontScale;
  try { await run(); } finally { (globalThis as any).__pbsFontScale = undefined; }
};
const uncapped = (node: ReactTestInstance) => node.findAll(n => (n.type as unknown) === 'Text').filter(n => n.props.maxFontSizeMultiplier !== 2).map(textOf);

test('at the largest text size the chat title has its own line and "+ New chat" goes under it', async () => {
  for (const [fontScale, direction] of [[1, 'row'], [3.571, 'column']] as const) {
    await atScale(fontScale, async () => {
      // A subscriber who has said yes to the one-time note: the note's card has no header.
      local.set('peace-be-still-chat-disclosure-v2', 'yes');
      const tree = await asPaid(() => mount('chat', { ...base, journey: 'psalm-nights' }));
      await settle();
      try {
        const head = host(tree, 'View').find(n => n.props.testID === 'chat-head')!;
        assert.equal(styleOf(head.props.style).flexDirection, direction, `chat header at ${fontScale}`);
        for (const words of [en['tabs.chat'], en['chat.new']]) {
          const [text] = head.findAll(n => (n.type as unknown) === 'Text' && n.children.join('') === words);
          assert.equal(text!.props.maxFontSizeMultiplier, 2, words);
        }
      } finally {
        local.delete('peace-be-still-chat-disclosure-v2');
        await closePaid(tree);
      }
    });
  }
});

// Three faults on a phone at the largest text size: the week line cut off at the right edge, "Pea/ce" on a Short's
// cover, "answer/s" in the chat title. Word widths come from the real serif font (widestEm, below).
// Two sets of words side by side go under each other at the largest text sizes, never off the screen.
function assertRowWraps(tree: ReactTestRenderer, first: string, second: string) {
  const rows = [...host(tree, 'View'), ...host(tree, 'Pressable')].filter(n =>
    styleOf(n.props.style).flexDirection === 'row' && textOf(n).includes(first) && textOf(n).includes(second));
  assert.ok(rows.length, `no row holds "${first}" and "${second}"`);
  for (const row of rows) assert.equal(styleOf(row.props.style).flexWrap, 'wrap', `"${first}" and "${second}" share a row that cannot wrap`);
}
// A bordered box grows with its words at the largest text sizes, so it needs its own room above and below them.
function assertRoomAboveAndBelow(tree: ReactTestRenderer, words: string) {
  const box = host(tree, 'Pressable').find(n => textOf(n).includes(words.replace(/\u00a0/g, ' ')));
  assert.ok(box, `no button holds "${words}"`);
  assert.ok(Number(styleOf(box.props.style).paddingVertical) >= 8, `"${words}" touches the top and bottom of its box`);
}
const hostView = (node: ReactTestInstance): ReactTestInstance => ((node.parent!.type as unknown) === 'View' ? node.parent! : hostView(node.parent!));

test('at the largest text size the week line wraps instead of running off the screen', async () => {
  await atScale(LARGEST, async () => {
    const tree = await mount('today', { ...base, journey: 'psalm-nights' });
    await settle();
    try {
      const count = host(tree, 'Text').find(n => /this week$/.test(written(n)));
      assert.ok(count, strings(tree));
      const row = styleOf(hostView(count).props.style);
      assert.equal(row.flexDirection, 'row');
      assert.equal(row.flexWrap, 'wrap', 'the count goes under the date when both do not fit');
    } finally { await act(async () => tree.unmount()); }
  });
});

test('at the largest text size a Short cover keeps every word of its title whole, and is unchanged at normal size', async () => {
  const items = ['Peace, be still', 'The Resurrection'].map((title, n) => ({ id: `short-${n}`, storyId: `story-${n}`, posterId: `short-${n}`, title, passageRef: 'Mark 4:39', lang: 'en' }));
  const { ShortsRow } = require('../src/shorts/ShortsRow');
  await (globalThis as any).__pbsStorage.setItem('peace-be-still-story-shorts-manifest', JSON.stringify({ at: Date.now(), manifest: { version: 1, items } }));
  try {
    for (const [fontScale, width, height] of [[1, 124, 220], [LARGEST, 248, 440]] as const) {
      await atScale(fontScale, async () => {
        const tree = await mount('notFound', { ...base, journey: 'psalm-nights' }, {}, () => <ShortsRow />);
        await settle();
        try {
          for (const item of items) {
            const card = host(tree, 'Pressable').find(n => n.props.testID === `story-short-card-${item.id}`)!;
            const cover = styleOf(card.props.style({ pressed: false }));
            assert.deepEqual([cover.width, cover.height], [width, height], `cover at ${fontScale}`);
            const title = host(tree, 'Text').find(n => written(n) === item.title)!;
            const grows = Math.min(fontScale, Number(title.props.maxFontSizeMultiplier));
            // 22: the cover's padding and border.
            assert.ok(widestEm(item.title) * 14 * grows <= width - 22, `"${item.title}" at ${fontScale}: a word breaks in two`);
            if (fontScale === 1) assert.equal(grows, 1);
            else assert.ok(grows >= 1.5, `"${item.title}" still grows with her text size (${grows}x)`);
          }
        } finally { await act(async () => tree.unmount()); }
      });
    }
  } finally { await (globalThis as any).__pbsStorage.removeItem('peace-be-still-story-shorts-manifest'); }
});

test('at the largest text size the chat title keeps every word whole in every language, and the note under it keeps growing', async () => {
  (globalThis as any).__pbsWidth = 320;
  try {
    await atScale(LARGEST, async () => {
      for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant']) {
        const words = require(`../src/i18n/${language}.json`) as Record<string, string>;
        const tree = await mount('chat', { ...base, language, journey: 'psalm-nights' });
        await settle();
        try {
          const title = host(tree, 'Text').find(n => written(n) === words['chat.disclosure.title']);
          assert.ok(title, `${language}: ${strings(tree)}`);
          const grows = Math.min(LARGEST, Number(title.props.maxFontSizeMultiplier));
          // The note's card: 20 points of padding and a border on each side.
          const px = widestEm(words['chat.disclosure.title']) * Number(styleOf(title.props.style).fontSize) * grows;
          assert.ok(px <= cardRoom(320, 20, 1), `${language}: a word of the title is ${Math.round(px)} wide and breaks in two`);
          assert.ok(grows >= 1.4, `${language}: the title still grows (${grows}x)`);
          const note = host(tree, 'Text').find(n => written(n) === words['chat.disclosure.faith']);
          assert.ok(note, `${language}: ${strings(tree)}`);
          assert.equal(note.props.maxFontSizeMultiplier, undefined, `${language}: reading words are never capped`);
        } finally { await act(async () => tree.unmount()); }
      }
    });
  } finally { (globalThis as any).__pbsWidth = undefined; }
});

test('at the largest text size a Settings row puts its value under its name, so neither is cut', async () => {
  for (const [fontScale, direction] of [[1, 'row'], [3.571, undefined]] as const) {
    await atScale(fontScale, async () => {
      const tree = await mount('settings', { ...base, journey: 'psalm-nights' });
      await settle();
      try {
        const words = host(tree, 'View').find(n => n.props.testID === 'row-words' && textOf(n).includes(en['settings.door']))!;
        assert.equal(styleOf(words.props.style).flexDirection, direction, `"Your door" at ${fontScale}`);
        for (const text of words.findAll(n => (n.type as unknown) === 'Text')) assert.equal(text.props.maxFontSizeMultiplier, 2, textOf(text));
      } finally { await act(async () => tree.unmount()); }
    });
  }
});

test('at the largest text size a voice or language name in Settings stops at twice its size', async () => {
  await atScale(3.571, async () => {
    const tree = await mount('settings', { ...base, journey: 'psalm-nights', age: 'teen', voice: 'plain' });
    await settle();
    try {
      const choices = host(tree, 'Pressable').filter(n => n.props.role === 'radio');
      assert.ok(choices.length > 5, 'the voice and the five languages');
      for (const choice of choices) assert.deepEqual(uncapped(choice), []);
    } finally { await act(async () => tree.unmount()); }
  });
});

test('a Korean link in Settings wraps between words, not inside one', async () => {
  const tree = await mount('settings', { ...base, journey: 'psalm-nights', language: 'ko' });
  await settle();
  try {
    const links = host(tree, 'Pressable').filter(n => n.props.accessibilityRole === 'link').flatMap(n => n.findAll(x => (x.type as unknown) === 'Text'));
    const korean = links.filter(n => /\p{Script=Hangul}/u.test(textOf(n)));
    assert.ok(korean.length > 0, 'no Korean link on Settings');
    for (const link of korean) assert.equal(link.props.lineBreakStrategyIOS, 'hangul-word', textOf(link));
  } finally { await act(async () => tree.unmount()); }
});

test('at the largest text size a Settings switch goes under its words', async () => {
  for (const [fontScale, direction] of [[1, 'row'], [3.571, 'column']] as const) {
    await atScale(fontScale, async () => {
      const tree = await mount('settings', { ...base, door: 'mindset', journey: 'imagination-nights' });
      await settle();
      try {
        const row = switches(tree).find(n => n.props['aria-label'] === en['journeys.scripture.title'])!;
        assert.equal(styleOf(row.props.style({ pressed: false })).flexDirection, direction, `switch row at ${fontScale}`);
        const [title] = row.findAll(n => (n.type as unknown) === 'Text' && n.children.join('') === en['journeys.scripture.title']);
        assert.equal(title!.props.maxFontSizeMultiplier, 2);
        // The grey status line under a title stops growing with it (the daily reminder's too).
        for (const each of switches(tree)) assert.deepEqual(uncapped(each), [], String(each.props['aria-label']));
      } finally { await act(async () => tree.unmount()); }
    });
  }
});

test('the next free night line stays inside the screen: it stops at twice its size and takes the screen width', async () => {
  nightsRecord = JSON.stringify([daysAgo(10), daysAgo(3)]);
  const s = await nightPlayer(sleepTrack('psalm-night', 'en'), { ...base, journey: 'psalm-nights', age: 'teen', voice: 'plain' });
  try {
    const head = en['listen.nextFreeNight'].split('%')[0]!;
    const line = host(s.tree, 'Text').find(n => n.children.join('').startsWith(head))!;
    assert.equal(line.props.maxFontSizeMultiplier, 2);
    assert.equal(styleOf(line.props.style).alignSelf, 'stretch');
  } finally { await s.close(); }
});

test('at the largest text size a plan row keeps its name and price whole, and the links under it can wrap', async () => {
  await atScale(3.571, async () => {
    const tree = await mountPaid(readyForPaid);
    await settle();
    const rows = host(tree, 'Pressable').filter(n => n.props.role === 'radio');
    assert.ok(rows.length > 0);
    for (const row of rows) assert.deepEqual(uncapped(row), []);
    for (const key of ['paid.restore', 'paid.terms', 'paid.privacy'] as const) {
      const link = host(tree, 'Pressable').find(n => n.props.accessibilityRole === 'link' && textOf(n) === en[key])!;
      assert.equal(styleOf(typeof link.props.style === 'function' ? link.props.style({ pressed: false }) : link.props.style).maxWidth, '100%', key);
      assert.deepEqual(uncapped(link), []);
    }
  });
});

test('at the largest text size no card on Today grows its name past the width, and the tonight card stacks', async () => {
  for (const [fontScale, direction] of [[1, 'row'], [3.571, 'column']] as const) {
    await atScale(fontScale, async () => {
      const tree = await mount('today', { ...base, journey: 'psalm-nights' });
      await settle();
      const tonight = host(tree, 'View').find(n => n.props.testID === 'tonight')!;
      assert.equal(styleOf(tonight.props.style).flexDirection, direction, `tonight card at ${fontScale}`);
      assert.deepEqual(uncapped(tonight), []);
      const [link] = host(tree, 'Text').filter(n => n.children.join('') === en['daily.openDeclaration']);
      assert.equal(link!.props.maxFontSizeMultiplier, 2);
      const card = host(tree, 'View').find(n => n.props.testID === 'paid-card')!;
      assert.deepEqual(uncapped(card), []);
      const moments = host(tree, 'View').find(n => n.props.testID === 'moments')!;
      assert.deepEqual(uncapped(moments), []);
    });
  }
});

test('at the largest text size the Nights cards keep their words whole', async () => {
  await atScale(3.571, async () => {
    const tree = await mount('nights', { ...base, journey: 'psalm-nights' });
    await settle();
    const cards = host(tree, 'Pressable').filter(n => n.props['aria-expanded'] !== undefined);
    assert.ok(cards.length > 1);
    for (const card of cards) assert.deepEqual(uncapped(card), []);
  });
});

test('the › on a pill never goes to a second line by itself', async () => {
  const tree = await mount('today', { ...base, journey: 'psalm-nights' });
  await settle();
  const pill = host(tree, 'Pressable').find(n => n.props.accessibilityRole === 'button' && textOf(n).endsWith('›'))!;
  const [drawn] = pill.findAll(n => (n.type as unknown) === 'Text');
  assert.match(drawn!.children.join(''), /\S\u00a0\u00a0›$/);
});


test('the plan screen at the largest text: "A paid plan" grows at least as large as the body under it', async () => {
  const tree = await mountPaid({ ...readyForPaid, age: 'adult' });
  try {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    // iOS grows uncapped text up to 3.571 times; a cap stops it sooner.
    const largest = (node: ReactTestInstance) => (flatStyle(node.props.style).fontSize as number) * Math.min(3.571, (node.props.maxFontSizeMultiplier as number | undefined) ?? 3.571);
    const texts = host(tree, 'Text');
    const title = texts.find(node => node.props.accessibilityRole === 'header' && textOf(node) === en['paid.title']);
    assert.ok(title, 'the title is on screen');
    const body = texts.filter(node => flatStyle(node.props.style).fontFamily === fonts.body);
    assert.ok(body.length > 3, 'the body under it is on screen');
    for (const node of body) assert.ok(largest(title) >= largest(node), `${largest(title)} < ${largest(node)}: ${textOf(node)}`);
    assert.equal(title.props.numberOfLines, undefined, 'and it wraps, never cut');
  } finally { await closePaid(tree); }
});

test('the yearly card reads "a year, just ..." in lower case, in English and Spanish', async () => {
  for (const [language, words] of [['en', en], ['es', es]] as const) {
    const tree = await mountPaid({ ...readyForPaid, age: 'adult', language });
    try {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
      const joined = `, ${words['paid.equivalent'].replace('%{price}', '$3.21')}`;
      assert.ok(strings(tree).includes(joined), strings(tree));
      assert.match(joined, /^, (just|solo) /, 'it continues the sentence, so no capital');
    } finally { await closePaid(tree); }
  }
});

// A12: "a night you write" is said only where Write your own night exists (an adult, English or Spanish).
wishTest('A12: the wish note names a night she writes only where she can write one', async () => {
  for (const [value, key] of [
    [wishMindset, 'wish.hope.note'],
    [{ ...wishMindset, age: 'teen' }, 'wish.hope.noteOnly'],
    [{ ...wishMindset, language: 'ko' }, 'wish.hope.noteOnly'],
  ] as const) {
    await freshWish();
    const tree = await wishMount('wish', value as Settings);
    const words = value.language === 'ko' ? require('../src/i18n/ko.json') : en;
    assert.ok(strings(tree).includes(words[key]), `${key}: ${strings(tree)}`);
    await act(async () => tree.unmount());
  }
});

// ---- My board (Mindset door): her own pictures, kept on the phone. -------------------------------------------------
const { board, BOARD_KEY } = require('../src/board/phone') as typeof import('../src/board/phone');
const { boardRelease } = require('../src/board/open') as typeof import('../src/board/open');
const { emptyNightsFolder } = require('../src/ownNight/folder') as typeof import('../src/ownNight/folder');
const BoardRoute = require('../app/board').default;
const BOARD_DIR = 'file:///doc/own-nights/board';
const boardPhone = () => ({ ...nativeOwnNight(), ExponentImagePicker: {}, ExpoImageManipulator: {} });
type FakeGallery = { uris: string[]; fail?: boolean; asked: Array<Record<string, unknown>>; kept?: Array<{ size: object }> };
const gallery = () => (globalThis as any).__pbsPicker as FakeGallery;
const chosen = (count: number) => Array.from({ length: count }, (_, i) => `file:///cache/ImagePicker/${i + 1}.jpg`);
const boardFiles = () => [...phoneFiles().keys()].filter(key => key.startsWith(`${BOARD_DIR}/`) && !key.endsWith('.json'));
const listed = () => (JSON.parse(phoneFiles().get(`${BOARD_DIR}/board.json`) ?? '{"photos":[]}') as { photos: Array<{ file: string }> }).photos.map(photo => photo.file);
const boardMount = (value: Settings = mindsetAdult) => mount('today', value, {}, BoardRoute);
const boardPictures = (tree: ReactTestRenderer) => host(tree, 'ExpoImage').filter(n => n.props.testID === 'board-picture');
const emptyPlaces = (tree: ReactTestRenderer) => host(tree, 'Pressable').filter(n => n.props.testID === 'board-slot');

/** A board test: both holds off, an iPhone with the picker, an empty phone. */
function boardTest(name: string, run: () => Promise<void>) {
  wishTest(name, async () => {
    boardRelease.boardWordsPublic = true;
    Object.assign(globalThis, { __pbsPlatform: 'ios', __pbsNative: boardPhone(), __pbsPicker: { uris: [], asked: [] } });
    local.delete(BOARD_KEY);
    await freshWish();
    await board.load();
    try { await run(); } finally { boardRelease.boardWordsPublic = true; (globalThis as any).__pbsPicker = undefined; }
  });
}

boardTest('board: with the hold on, on the faith door, to a child and in an older build, nobody is offered it', async () => {
  const closed = async (label: string, value: Settings = mindsetAdult) => {
    for (const name of ['more', 'today'] as const) {
      const tree = await mount(name, value);
      assert.doesNotMatch(strings(tree), /My board/, `${label}: ${name}`);
      await act(async () => tree.unmount());
    }
    const route = await boardMount(value);
    assert.equal(host(route, 'Redirect')[0]?.props.href, '/today', label);
    await act(async () => route.unmount());
  };
  boardRelease.boardWordsPublic = false;
  await closed('held');
  boardRelease.boardWordsPublic = true;
  await closed('faith door', { ...mindsetAdult, door: 'faith', journey: 'psalm-nights' });
  await closed('a child', { ...mindsetAdult, age: 'child' });
  (globalThis as any).__pbsNative = nativeOwnNight();
  await closed('a build without the picker');
  (globalThis as any).__pbsNative = boardPhone();
  for (const name of ['more', 'today'] as const) {
    const tree = await mount(name, mindsetAdult);
    assert.match(strings(tree), /My board/, name);
    await act(async () => tree.unmount());
  }
});

boardTest('board: an empty place is built to the size of a filled one, with the + centred, at normal and largest text', async () => {
  try {
    for (const fontScale of [undefined, 3.1]) {
      (globalThis as any).__pbsFontScale = fontScale;
      const label = fontScale ? 'largest text' : 'normal text';
      const tree = await boardMount();
      if (!boardPictures(tree).length) { gallery().uris = chosen(1); await press(tree, en['board.add']); }
      const [filled] = host(tree, 'Pressable').filter(n => n.findAll(c => (c.type as unknown) === 'ExpoImage' && c.props.testID === 'board-picture').length);
      const picture = styleOf(boardPictures(tree)[0]!.props.style);
      assert.equal(emptyPlaces(tree).length, 5, label);
      for (const place of emptyPlaces(tree)) {
        // The tile she taps takes only its width, as a filled one does; its shape comes from what is inside it.
        assert.deepEqual(styleOf(place.props.style), styleOf(filled!.props.style), label);
        const inside = place.findAll(n => (n.type as unknown) === 'View');
        assert.equal(inside.length, 1, label);
        const shape = styleOf(inside[0]!.props.style);
        for (const key of ['width', 'aspectRatio', 'borderRadius']) assert.equal(shape[key], picture[key], `${label}: ${key}`);
        assert.deepEqual([shape.alignItems, shape.justifyContent], ['center', 'center'], label);
        assert.equal(written(inside[0]!), '+', label);
      }
      await act(async () => tree.unmount());
    }
  } finally { (globalThis as any).__pbsFontScale = undefined; }
});

boardTest('board: without a plan six pictures are kept, small and left out of backups, and the picked originals are dropped', async () => {
  const tree = await boardMount();
  assert.equal(emptyPlaces(tree).length, 6);
  assert.deepEqual(gallery().asked, [], 'the phone is asked for pictures only when she taps');
  // More than were asked for: a picker that ignores the limit never gets more than six kept.
  gallery().uris = chosen(8);
  await press(tree, en['board.add']);
  await later(20);
  assert.equal(gallery().asked[0].selectionLimit, 6);
  assert.equal(gallery().asked[0].exif, false);
  assert.equal(boardPictures(tree).length, 6);
  assert.equal(emptyPlaces(tree).length, 0);
  assert.equal(button(tree, en['board.add']), undefined);
  assert.ok(strings(tree).includes(en['board.full'].replace('%{count}', '6')), strings(tree));
  assert.match(strings(tree), /See the plans/);
  assert.equal(boardFiles().length, 6);
  assert.deepEqual(gallery().kept?.map(k => k.size), Array(6).fill({ maxWidth: 1400, maxHeight: 1400 }));
  assert.ok(excludedFromBackup.includes('file:///doc/own-nights'));
  assert.equal((globalThis as any).__pbsDirs.has('file:///cache/ImagePicker'), false);
  assert.equal([...phoneFiles().keys()].some(key => key.startsWith('file:///cache/ImagePicker/')), false);
  // Deleting her nights leaves the board where it is.
  emptyNightsFolder();
  assert.equal(boardFiles().length, 6);
  await act(async () => tree.unmount());
});

boardTest('board: a plan keeps more than six', async () => {
  const tree = await asPaid(() => boardMount());
  gallery().uris = chosen(8);
  await press(tree, en['board.add']);
  await later(20);
  assert.equal(gallery().asked[0].selectionLimit, 0);
  assert.equal(boardPictures(tree).length, 8);
  assert.doesNotMatch(strings(tree), /See the plans/);
  await act(async () => tree.unmount());
});

boardTest('board: she moves a picture and removes it only after saying yes', async () => {
  const tree = await boardMount();
  gallery().uris = chosen(3);
  await press(tree, en['board.add']);
  await later(20);
  const [first, second, third] = listed();
  await press(tree, 'Picture 2 of 3');
  await press(tree, en['board.earlier']);
  await later(20);
  assert.deepEqual(listed(), [second, first, third]);
  await press(tree, en['board.remove']);
  assert.equal(listed().length, 3, 'nothing goes before the yes');
  await press(tree, en['board.removeYes']);
  await later(20);
  assert.deepEqual(listed(), [first, third]);
  assert.deepEqual(boardFiles().sort(), [first, third].map(file => `${BOARD_DIR}/${file}`).sort());
  await press(tree, en['board.removeAll']);
  await press(tree, en['board.removeAllYes']);
  await later(20);
  assert.deepEqual(listed(), []);
  assert.deepEqual(boardFiles(), []);
  await act(async () => tree.unmount());
});

boardTest('board: what fails is said, and nothing is kept outside a folder left out of backups', async () => {
  const tree = await boardMount();
  gallery().fail = true;
  await press(tree, en['board.add']);
  await later(20);
  assert.ok(strings(tree).includes(en['board.pickFailed']), strings(tree));
  gallery().fail = false;
  backupMarks = false;
  gallery().uris = chosen(2);
  await press(tree, en['board.add']);
  await later(20);
  assert.ok(strings(tree).includes(en['board.notSaved']), strings(tree));
  assert.deepEqual(boardFiles(), []);
  assert.equal(boardPictures(tree).length, 0);
  backupMarks = true;
  gallery().uris = ['file:///cache/ImagePicker/1.jpg', 'file:///cache/ImagePicker/broken.jpg'];
  await press(tree, en['board.add']);
  await later(20);
  assert.equal(boardPictures(tree).length, 1);
  assert.ok(strings(tree).includes(en['board.missed'].one.replace('%{count}', '1')), strings(tree));
  await act(async () => tree.unmount());
});

boardTest('board: a list that cannot be read is said, and nothing is deleted', async () => {
  phoneFiles().set(`${BOARD_DIR}/board.json`, 'not a list');
  phoneFiles().set(`${BOARD_DIR}/p-kept.jpg`, 'her picture');
  await board.load();
  const tree = await boardMount();
  assert.ok(strings(tree).includes(en['board.unreadable']), strings(tree));
  assert.equal(phoneFiles().get(`${BOARD_DIR}/p-kept.jpg`), 'her picture');
  await act(async () => tree.unmount());
});

// Android 14 grows a large line height less than small text: at her largest text the tails of g and y were cut off.
test('Android with its text turned up draws no line too short for its letters; normal size keeps the design', async () => {
  (globalThis as any).__pbsPlatform = 'android';
  try {
    for (const [name, params] of [['door', { change: '1' }], ['journeys', { change: '1' }], ['today', {}]] as const) {
      const lines = async () => {
        const tree = await mount(name, { ...base, journey: 'psalm-nights' }, params);
        await settle();
        const found = host(tree, 'Text').map(n => styleOf(n.props.style)).filter(s => typeof s.lineHeight === 'number');
        await act(async () => tree.unmount());
        return found;
      };
      assert.ok((await lines()).length > 0, `${name} sets no line at normal size: this test reads nothing`);
      await atScale(2, async () => {
        assert.deepEqual((await lines()).filter(s => (s.lineHeight as number) < 2 * ((s.fontSize as number | undefined) ?? 14)), [], name);
      });
    }
  } finally {
    (globalThis as any).__pbsPlatform = undefined;
  }
});

// Record in your own voice (version 1.1.0): the way in, one take from Record to Delete, and a plan that ended.
const voiceAt = (version: string, name: 'dailyPage' | 'nights' | 'ownVoice' | 'ownVoiceRecord' | 'paid', who: Settings) => () => {
  (globalThis as any).__pbsExpoConfig = { ...(globalThis as any).__pbsExpoConfig, version };
  return mount(name, who, name === 'dailyPage' ? { page: 'declaration' } : {});
};
const paidVoice = (name: Parameters<typeof voiceAt>[1], who: Settings = mindsetAdult, version = '1.1.0') => asPaid(voiceAt(version, name, who));
const freeVoice = (name: Parameters<typeof voiceAt>[1], who: Settings = mindsetAdult) => {
  (globalThis as any).__pbsPlatform = 'ios';
  (globalThis as any).__pbsExpoConfig = {};
  chatRecord = null;
  storePaid = false;
  return voiceAt('1.1.0', name, who)();
};
const declarationFiles = () => [...phoneFiles().keys()].filter(uri => /\/declarations\/[^/]+\.m4a$/.test(uri));
const offered = [en['ownVoice.link'], en['ownVoice.offer'], en['ownVoice.title'], en['ownVoice.plan']];
const none = async (tree: ReactTestRenderer) => {
  for (const words of offered) assert.ok(!strings(tree).includes(words), `"${words}" is shown: ${strings(tree)}`);
  await act(async () => tree.unmount());
};

test('own voice: a paying adult on 1.1.0 is offered it under Mark as said and on Nights; 1.0.4 and a teen see nothing of it', async () => {
  clearNights();
  calls = [];
  const word = await paidVoice('dailyPage');
  await press(word, en['ownVoice.link']);
  assert.deepEqual(calls.filter(call => call[0] === 'push').pop(), ['push', '/own-voice/record']);
  await act(async () => word.unmount());
  const nights = await paidVoice('nights');
  await tick();
  assert.ok(strings(nights).includes(en['ownVoice.title']), strings(nights));
  await act(async () => nights.unmount());
  const teen: Settings = { ...mindsetAdult, age: 'teen' };
  for (const name of ['dailyPage', 'nights'] as const) {
    await none(await paidVoice(name, mindsetAdult, '1.0.4'));
    await none(await paidVoice(name, teen));
    await none(await freeVoice(name, teen));
  }
  for (const name of ['ownVoice', 'ownVoiceRecord'] as const) {
    const route = await paidVoice(name, teen);
    assert.equal(host(route, 'Redirect').length, 1, `a teen reaches ${name}`);
    await act(async () => route.unmount());
  }
});

test('own voice: a free adult sees the offer under Mark as said, and no card on Nights with nothing recorded', async () => {
  clearNights();
  calls = [];
  const word = await freeVoice('dailyPage');
  assert.ok(!texts(word).includes(en['ownVoice.link']), strings(word)); // the offer begins with the link's words, so the link is matched whole
  await press(word, en['ownVoice.offer']);
  assert.deepEqual(calls.filter(call => call[0] === 'push').pop(), ['push', '/paid']);
  await act(async () => word.unmount());
  const nights = await freeVoice('nights');
  await tick();
  assert.ok(!strings(nights).includes(en['ownVoice.title']), strings(nights));
  await act(async () => nights.unmount());
});

const koreanLine = (n: ReactTestInstance) => {
  const own = n.children.filter(x => typeof x === 'string').join('');
  return /\p{Script=Hangul}/u.test(own) && !/\p{Script=Han}/u.test(own);
};
// A nested run of words inherits from the line around it.
const keepsWords = (node: ReactTestInstance) => {
  let strategy = false, wordBreak = false;
  for (let n: ReactTestInstance | null = node; n; n = n.parent) {
    if ((n.type as unknown) !== 'Text') continue;
    strategy ||= n.props.lineBreakStrategyIOS === 'hangul-word';
    wordBreak ||= flatStyle(n.props.style).wordBreak === 'keep-all';
  }
  return strategy && wordBreak;
};
const wholeWords = (tree: ReactTestRenderer, where: string, ...said: string[]) => {
  const lines = host(tree, 'Text').filter(koreanLine);
  for (const words of said) assert.ok(lines.some(n => written(n).includes(words)), `${where}: "${words}" is on the screen: ${strings(tree)}`);
  assert.deepEqual(lines.filter(n => !keepsWords(n)).map(written), [], where);
};

// Every Korean line on a night screen breaks between words, never inside one ("조용/히" at the largest text).
test('the night screens in Korean: no line may break inside a word', async () => {
  const ko = (key: string) => i18n.t(key, { locale: 'ko' });
  const who: Settings = { ...mindsetAdult, language: 'ko' };
  ownPlayer();
  clearNights();
  fakeAudio();
  const record = await paidVoice('ownVoiceRecord', who);
  await tick();
  wholeWords(record, 'record', ko('ownVoice.stays'));
  await press(record, ko('ownVoice.record'));
  await tick();
  wholeWords(record, 'recording', ko('ownVoice.stop'));
  await press(record, ko('ownVoice.stop'));
  await tick(5);
  wholeWords(record, 'saved', ko('ownVoice.saved'));
  await act(async () => record.unmount());

  const playing = await paidVoice('ownVoice', who);
  await tick(5);
  wholeWords(playing, 'own voice list', ko('ownVoice.title'));
  await press(playing, ko('ownVoice.start'));
  await tick(5);
  wholeWords(playing, 'own voice night', i18n.t('ownVoice.playerNote', { locale: 'ko', minutes: 20 }), ko('ownNight.start'), ko('listen.close'));
  await press(playing, ko('ownNight.start'));
  await tick(5);
  wholeWords(playing, 'own voice playing', ko('ownNight.stopNight'));
  await act(async () => playing.unmount());

  // The alert lines are Korean too: a take that is gone from the phone, then a saved list that cannot be read.
  const takes = declarationFiles();
  assert.ok(takes.length, 'a take was saved');
  const shelf = await paidVoice('ownVoice', who);
  await tick(5);
  for (const uri of takes) phoneFiles().delete(uri);
  await press(shelf, ko('ownNight.playBack'));
  await tick();
  wholeWords(shelf, 'a take that is gone', ko('ownNight.recordingMissing'));
  await act(async () => shelf.unmount());
  const lists = [...phoneFiles().keys()].filter(uri => uri.includes('/declarations/declarations.json'));
  assert.ok(lists.length, 'the saved list is on the phone');
  for (const uri of lists) phoneFiles().set(uri, 'TEST not a list');
  for (const [name, where] of [['ownVoice', 'unreadable list'], ['ownVoiceRecord', 'unreadable list on record']] as const) {
    const tree = await paidVoice(name, who);
    await tick(5);
    wholeWords(tree, where, ko('ownVoice.unreadable'));
    await act(async () => tree.unmount());
  }

  // Write your own night is never shown in Korean (mayWriteOwnNight), so it has no Korean line to check.
  ownPlayer();
  setNights('[]');
  // A Korean phone is listed the English night (there is no Korean audio), with Korean words around it.
  const track = audioTracks.find(t => t.ref === 'PSA 23' && t.lang === 'en')!;
  testPlayer(track);
  const listening = await mount('listen', { ...base, language: 'ko', journey: 'psalm-nights' }, { track: track.sha256 });
  await tick(5);
  wholeWords(listening, 'the player', ko('listen.close'), ko('listen.timer'));
  await press(listening, ko('listen.timer'));
  wholeWords(listening, 'the timer sheet', ko('listen.timerFade'));
  await act(async () => listening.unmount());

  const nights = await mount('nights', { ...base, language: 'ko', journey: 'psalm-nights' });
  await tick(5);
  wholeWords(nights, 'the Nights tab', ko('tabs.nights'), ko('content.audioInEnglish'));
  await act(async () => nights.unmount());


  const { BackToSleep } = require('../src/screens/listen/HushScreen') as typeof import('../src/screens/listen/HushScreen');
  saved = JSON.stringify({ ...base, language: 'ko', journey: 'psalm-nights' });
  testPlayer(track);
  const Ready = () => useSettings().ready ? <PurchasesProvider><BackToSleep track={track} showAll={() => undefined} /></PurchasesProvider> : null;
  let back!: ReactTestRenderer;
  await act(async () => { back = create(<SettingsProvider><Ready /></SettingsProvider>); });
  wholeWords(back, 'back to sleep', ko('hush.play'), ko('hush.showAll'));
  await act(async () => back.unmount());
});

// Settings, More and the Short player draw their words through the shared Text too, so it asks for every line.
test('Settings, More and the Short player in Korean: no line may break inside a word', async () => {
  const ko = (key: string) => i18n.t(key, { locale: 'ko' });
  const who: Settings = { ...base, language: 'ko', journey: 'psalm-nights' };

  const settings = await mount('settings', who);
  await tick(5);
  wholeWords(settings, 'Settings', ko('settings.title'), ko('settings.door'), ko('settings.language'));
  await act(async () => settings.unmount());

  const more = await mount('more', who);
  await tick(5);
  wholeWords(more, 'More', ko('more.settings'), ko('more.journal'));
  await act(async () => more.unmount());

  const items = [0, 1, 2, 3, 4].map(n => ({ id: `short-${n}`, storyId: `story-${n}`, posterId: `short-${n}`, title: `Short ${n}`, lang: 'en' }));
  const Shorts = require('../app/shorts/[id]').default;
  await (globalThis as any).__pbsStorage.setItem('peace-be-still-story-shorts-manifest', JSON.stringify({ at: Date.now(), manifest: { version: 1, items } }));
  const tree = await mount('notFound', { ...who, age: 'adult' }, { id: 'short-4' }, Shorts);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  try {
    const list = host(tree, 'FlatList')[0];
    assert.ok(list, strings(tree));
    let slide!: ReactTestRenderer;
    await act(async () => { slide = create(<SettingsProvider><PurchasesProvider>{list.props.renderItem({ item: list.props.data[4], index: 4 })}</PurchasesProvider></SettingsProvider>); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
    try { wholeWords(slide, 'the Short player, a locked Short', ko('shorts.upgradeCta'), ko('shorts.lockedLabel')); }
    finally { await act(async () => slide.unmount()); }
  } finally { await act(async () => tree.unmount()); }
  await (globalThis as any).__pbsStorage.removeItem('peace-be-still-story-shorts-manifest');
});

test('own voice: the note above Record has a space between its two sentences, except in Chinese', async () => {
  for (const [language, gap] of [['en', ' '], ['es', ' '], ['ko', ' '], ['zh-Hans', ''], ['zh-Hant', '']] as const) {
    ownPlayer();
    clearNights();
    fakeAudio();
    const record = await paidVoice('ownVoiceRecord', { ...mindsetAdult, language });
    await tick();
    const note = i18n.t('ownVoice.onlyYourself', { locale: language }) + gap + i18n.t('ownVoice.stays', { locale: language });
    assert.ok(texts(record).includes(note), `${language}: ${texts(record).join(' | ')}`);
    await act(async () => record.unmount());
  }
});

test('own voice: Record, Stop keeps one file; a lapsed plan can still hear and delete it, and Delete removes the audio', async () => {
  ownPlayer();
  clearNights();
  const audio = fakeAudio();
  const record = await paidVoice('ownVoiceRecord');
  await tick();
  await press(record, en['ownVoice.record']);
  await tick();
  assert.equal(audio.mic.on, true, 'Record starts the microphone');
  await press(record, en['ownVoice.stop']);
  await tick(5);
  assert.ok(strings(record).includes(en['ownVoice.saved']), strings(record));
  assert.equal(declarationFiles().length, 1, [...phoneFiles().keys()].join(', '));
  await act(async () => record.unmount());
  assert.equal(declarationFiles().length, 1, 'leaving the screen keeps a saved take');

  // Her own recording playing back is her voice: the night that plays it never says "AI voice".
  const playing = await paidVoice('ownVoice');
  await tick(5);
  await press(playing, en['ownVoice.start']);
  await tick(5);
  assert.ok(strings(playing).includes(en['ownVoice.playerNote'].replace('%{minutes}', '20')), 'the night is on screen: ' + strings(playing));
  assert.ok(strings(playing).includes(en['ownVoice.title']), strings(playing));
  assert.ok(!texts(playing).some(line => line.includes(en['listen.aiVoice'])), 'her own recording is never labelled an AI voice');
  await act(async () => playing.unmount());

  const card = await freeVoice('nights');
  await tick(5);
  assert.ok(strings(card).includes(en['ownVoice.title']), 'a plan that ended keeps the way back to her recordings');
  await act(async () => card.unmount());

  const lapsed = await freeVoice('ownVoice');
  await tick(5);
  assert.ok(strings(lapsed).includes(en['ownVoice.locked']), strings(lapsed));
  assert.ok(!strings(lapsed).includes(en['ownVoice.start']), 'a night needs a plan');
  await press(lapsed, en['ownNight.playBack']);
  await tick(5);
  assert.deepEqual(audio.played.slice(-1), declarationFiles());
  assert.equal(audio.players.filter(one => one.playing).length, 1, 'her recording is playing');
  await press(lapsed, en['ownVoice.delete']);
  await press(lapsed, en['ownVoice.deleteYes']);
  await tick(5);
  assert.deepEqual(declarationFiles(), []);
  assert.equal(audio.players.filter(one => one.playing).length, 0, 'deleting a recording that is playing stops it');
  assert.ok(strings(lapsed).includes(en['ownVoice.empty']), strings(lapsed));
  await finishUp(lapsed);
});

test('own voice: a take cut off by a call waits for Save instead of saving itself, and is dropped if she leaves', async () => {
  clearNights();
  const audio = fakeAudio();
  const record = await paidVoice('ownVoiceRecord');
  await tick();
  await press(record, en['ownVoice.record']);
  await tick();
  // Another app takes the microphone: the recorder stops without telling the screen.
  audio.mic.on = false;
  await tick(700);
  await tick(5);
  assert.ok(strings(record).includes(en['ownVoice.stopped']), strings(record));
  assert.ok(!strings(record).includes(en['ownVoice.saved']), 'half a saying is never saved by itself: ' + strings(record));
  assert.ok(host(record, 'Pressable').some(n => textOf(n).includes(en['ownVoice.save'])), strings(record));
  assert.equal(declarationFiles().length, 1, [...phoneFiles().keys()].join(', '));
  await act(async () => record.unmount());
  await tick(5);
  assert.deepEqual(declarationFiles(), [], 'a take she never saved goes when she leaves');
  await finishUp(record);
});

test('own voice: a take cut off by leaving the app is kept once she taps Save, and the stopped line goes', async () => {
  clearNights();
  fakeAudio();
  const record = await paidVoice('ownVoiceRecord');
  await tick();
  await press(record, en['ownVoice.record']);
  await tick();
  await act(async () => { for (const fn of [...(globalThis as any).__pbsAppState]) fn('background'); });
  await tick(5);
  assert.ok(!strings(record).includes(en['ownVoice.saved']), strings(record));
  await press(record, en['ownVoice.save']);
  await tick(5);
  assert.ok(strings(record).includes(en['ownVoice.saved']), strings(record));
  assert.ok(!strings(record).includes(en['ownVoice.stopped']), 'no "then save it" beside "Saved": ' + strings(record));
  await act(async () => record.unmount());
  assert.equal(declarationFiles().length, 1, [...phoneFiles().keys()].join(', '));
  await finishUp(record);
});

test('own voice: the web preview stands in for an iPhone only when asked; a store picture run does not ask', async () => {
  const previous = process.env.EXPO_PUBLIC_PBS_PREVIEW;
  const location = Object.getOwnPropertyDescriptor(globalThis, 'location');
  let store: string | null = 'apple';
  process.env.EXPO_PUBLIC_PBS_PREVIEW = '1';
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { origin: 'https://preview.example', search: '' } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => key === 'pbs-preview-store' ? store : null, setItem: () => {}, removeItem: () => {} } });
  (globalThis as any).__pbsPlatform = 'web';
  (globalThis as any).__pbsExpoConfig = {};
  chatRecord = null;
  storePaid = false;
  try {
    const apple = await voiceAt('1.1.0', 'dailyPage', mindsetAdult)();
    assert.ok(strings(apple).includes(en['ownVoice.offer']), strings(apple));
    await act(async () => apple.unmount());
    store = null;
    await none(await voiceAt('1.1.0', 'dailyPage', mindsetAdult)());
  } finally {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_PBS_PREVIEW;
    else process.env.EXPO_PUBLIC_PBS_PREVIEW = previous;
    if (location) Object.defineProperty(globalThis, 'location', location);
    else Reflect.deleteProperty(globalThis, 'location');
    Reflect.deleteProperty(globalThis, 'localStorage');
    (globalThis as any).__pbsExpoConfig = undefined;
  }
});

// Her spoken words (declaration, prayer, morning line) never break a word in two on a 320 or 390 pt phone, at the
// iPhone's largest text size. Widths come from the real serif font; Korean and Chinese letters, which the system
// font draws, count as one em each (an upper bound).
const LARGEST = 3.571;
const SERIF = openFont(readFileSync(join(process.cwd(), 'node_modules/@expo-google-fonts/libre-caslon-text/400Regular/LibreCaslonText_400Regular.ttf'))) as
  { layout: (text: string) => { advanceWidth: number }; unitsPerEm: number };
/** The widest run of the text that no line break may split, in ems: a word, and in Chinese a single character. */
const widestEm = (words: string) => Math.max(...words.split(/\s+|(?<=[-‐–—])|(?=\p{Script=Han})/u).map(unit =>
  /\p{Script=Hangul}|\p{Script=Han}/u.test(unit) ? [...unit].length : SERIF.layout(unit).advanceWidth / SERIF.unitsPerEm));
const ui = require('../src/ui') as typeof import('../src/ui');
const cardRoom = (width: number, padding: number = ui.styles.card.padding, border = 1) =>
  width - 2 * ui.styles.wrap.paddingHorizontal - 2 * padding - 2 * border;

test('spoken words: every line the app can show keeps its longest word whole at the largest text size, 320 and 390 wide, and still grows', () => {
  const catalog = (language: string) => require(`../src/i18n/${language}.json`) as Record<string, string>;
  const sources: [string, string[]][] = [
    ['en written', declarations('en').map(d => d.text)],
    ['es written', declarations('es').map(d => d.text)],
    ...['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'].map((language): [string, string[]] =>
      [`${language} lines`, [...mindsetDeclarations.map(d => catalog(language)[d.line]), catalog(language)['daily.prayer']]]),
    ['dawn', dawnWords().flatMap(word => [word.title, word.prayer])],
  ];
  for (const [source, lines] of sources) {
    assert.ok(lines.length >= 30 && lines.every(Boolean), `${source}: its lines were read (${lines.length})`);
    for (const width of [320, 390]) for (const size of [16, 19, 21]) for (const line of lines) {
      const scale = Math.min(LARGEST, ui.spokenScale(line, size, width));
      assert.ok(widestEm(line) * size * scale <= cardRoom(width), `${source}, ${width} wide, size ${size}: a word of "${line}" breaks in two`);
      assert.ok(scale >= 1.4, `${source}, ${width} wide, size ${size}: "${line}" still grows with her text size (${scale.toFixed(2)}x)`);
    }
  }
});

/** The Text showing exactly these words stops growing before its longest word is wider than the card holding it. */
function fitsItsCard(tree: ReactTestRenderer, shown: string, where: string, limit = Infinity) {
  const node = host(tree, 'Text').find(n => written(n) === shown);
  assert.ok(node, `${where}: "${shown}" is on the screen: ${strings(tree)}`);
  let card = node.parent;
  while (card && flatStyle(card.props.style).borderRadius !== ui.styles.card.borderRadius) card = card.parent;
  assert.ok(card, `${where}: the words are in a card`);
  const look = flatStyle(card.props.style);
  const style = flatStyle(node.props.style);
  assert.equal(style.fontFamily, fonts.serif, where);
  const size = Number(style.fontSize);
  const px = widestEm(shown) * size * Math.min(LARGEST, node.props.maxFontSizeMultiplier || Infinity);
  assert.ok(px <= cardRoom(320, Number(look.paddingHorizontal ?? look.padding), Number(look.borderWidth)), `${where}: a word of "${shown}" is ${Math.round(px)} wide and breaks in two`);
  assert.ok(tree.root.findAll(n => n.type === ui.SpokenWords && n.props.children === shown).length, `${where}: it wears the one spoken-words style`);
  assert.equal(node.props.maxFontSizeMultiplier, Math.min(limit, ui.spokenScale(shown, size, 320)), `${where}: it grows as far as its longest word still fits`);
}

test('spoken words: Today, Morning Word, its topic list, Record, the saved list and the dawn morning all fit a 320 phone at the largest text size', async () => {
  (globalThis as any).__pbsFontScale = LARGEST;
  (globalThis as any).__pbsWidth = 320;
  try {
    ownPlayer();
    clearNights();
    fakeAudio();
    const { declarationFor } = require('../src/screens/daily/Daily') as typeof import('../src/screens/daily/Daily');
    const line = (en as Record<string, string>)[declarationFor(mindsetAdult, 'en', new Date()).key!];

    fitsItsCard(await mount('today', mindsetAdult), line, 'Today', ui.NAME_SCALE);

    const word = await paidVoice('dailyPage');
    fitsItsCard(word, line, 'Morning Word');
    await press(word, en['declaration.topic.work']);
    const topic = mindsetDeclarations.find(d => d.topic === 'work' && en[d.line] !== line)!;
    fitsItsCard(word, (en as Record<string, string>)[topic.line], 'the topic list');
    await act(async () => word.unmount());

    clearNights();
    const record = await paidVoice('ownVoiceRecord');
    await tick();
    const said = written(host(record, 'Text').find(n => flatStyle(n.props.style).fontFamily === fonts.serif && flatStyle(n.props.style).fontSize === 21)!);
    fitsItsCard(record, said, 'Record');
    await press(record, en['ownVoice.record']);
    await tick();
    await press(record, en['ownVoice.stop']);
    await tick();
    await act(async () => record.unmount());
    const list = await paidVoice('ownVoice');
    await tick();
    fitsItsCard(list, said, 'the saved list');
    await act(async () => list.unmount());

    const dawn = await mount('dailyPage', dawnPerson(new Date()), { page: 'declaration' });
    fitsItsCard(dawn, dawnWords()[0].title, 'the dawn morning');
    fitsItsCard(dawn, dawnWords()[0].prayer, 'the dawn prayer');
    await act(async () => dawn.unmount());
  } finally {
    (globalThis as any).__pbsFontScale = undefined;
    (globalThis as any).__pbsWidth = undefined;
  }
});

// Verse text (under a card, in a moment, a story, the player, chat and the reader) never breaks a word in two at
// the same largest size. Widths come from the real fonts; Hangul and Han letters count as one em each.
type Face = { layout: (text: string) => { advanceWidth: number }; unitsPerEm: number };
const face = (path: string) => openFont(readFileSync(join(process.cwd(), 'node_modules/@expo-google-fonts', path))) as Face;
const ITALIC = face('libre-caslon-text/400Regular_Italic/LibreCaslonText_400Regular_Italic.ttf');
const FIGTREE = face('figtree/400Regular/Figtree_400Regular.ttf');
type Run = { text: string; italic: boolean };
const unitWidths = new Map<Face, Map<string, number>>();
function emOf(font: Face, text: string) {
  let known = unitWidths.get(font);
  if (!known) unitWidths.set(font, known = new Map());
  let em = known.get(text);
  if (em === undefined) known.set(text, em = font.layout(text).advanceWidth / font.unitsPerEm);
  return em;
}
/** The widest stretch of these runs that no line break may split: a word, the part up to a hyphen, one Han. */
function widestIn(runs: Run[], upright: Face) {
  let widest = 0, unit: Run[] = [];
  const close = () => {
    if (!unit.length) return;
    const whole = unit.map(part => part.text).join('');
    widest = Math.max(widest, /\p{Script=Hangul}|\p{Script=Han}/u.test(whole) ? [...whole].length
      : unit.reduce((sum, part) => sum + emOf(part.italic && upright === SERIF ? ITALIC : upright, part.text), 0));
    unit = [];
  };
  for (const run of runs) for (const char of run.text) {
    if (/\s/u.test(char)) { close(); continue; }
    if (/\p{Script=Han}/u.test(char)) close();
    const last = unit.at(-1);
    if (last && last.italic === run.italic) last.text += char;
    else unit.push({ text: char, italic: run.italic });
    if (/[-‐–—]/u.test(char)) close();
  }
  close();
  return widest;
}
const plain = (text: string, italic = false): Run[] => [{ text, italic }];

test('verse text: every verse of all five Bibles keeps its longest word whole at the largest text size, under a card and in the reader, and still grows', () => {
  const { displayRuns, splitTitle } = require('../src/bible/core') as typeof import('../src/bible/core');
  const { verseScale, readWords, TITLE_SIZE } = require('../src/ui/scripture') as typeof import('../src/ui/scripture');
  const { declarationScale } = require('../src/screens/daily/DeclarationVerse') as typeof import('../src/screens/daily/DeclarationVerse');
  const readerInset = 3 + 8;
  for (const code of ['kjv', 'rv1909', 'krv', 'cuvs', 'cuvt']) {
    const db = new DatabaseSync(`src/bible/data/${code}.db`, { readOnly: true });
    let rows: Array<{ book: string; chapter: number; verse: number; text: string }>;
    try { rows = db.prepare('SELECT book, chapter, verse, text FROM verses').all() as typeof rows; } finally { db.close(); }
    assert.ok(rows.length > 31000, `${code}: the whole Bible was read (${rows.length})`);
    const broken: string[] = [];
    let thinnest = 1, thinAt = '';
    for (const row of rows) {
      const { title, text } = splitTitle(row.text, row);
      const at = `${row.book} ${row.chapter}:${row.verse}`;
      const verseEm = widestIn(displayRuns(text), SERIF), titleEm = widestIn(plain(readWords(title), true), SERIF);
      const under = widestIn(plain(readWords(text)), FIGTREE);
      for (const width of [320, 390]) {
        // Under a card and in a moment (serif 18), and in the reader's rows.
        for (const [where, inset, room] of [['card', ui.CARD_INSET, cardRoom(width)], ['reader', readerInset, width - 2 * ui.styles.wrap.paddingHorizontal - readerInset]] as const) {
          const scale = Math.min(LARGEST, verseScale({ title, text }, 18, width, inset));
          const used = Math.max(verseEm * 18, titleEm * TITLE_SIZE) * scale / room;
          if (used > 1) broken.push(`${where} ${width} ${at}`);
          // It stops no earlier than it must: the estimate is close to the real font.
          if ((code === 'kjv' || code === 'rv1909') && scale < LARGEST && scale > 1 && used < thinnest) { thinnest = used; thinAt = `${where} ${width} ${at} at ${scale}`; }
        }
        // The paragraph under the daily declaration (Figtree 14).
        const small = Math.min(LARGEST, declarationScale(readWords(text), readWords(title), width));
        if (Math.max(under * 14, titleEm * TITLE_SIZE) * small > cardRoom(width)) broken.push(`declaration ${width} ${at}`);
      }
    }
    assert.deepEqual(broken.slice(0, 5), [], `${code}: ${broken.length} verses break a word`);
    assert.ok(thinnest >= 0.9, `${code}: a verse stops growing with ${Math.round((1 - thinnest) * 100)}% of its line unused (${thinAt})`);
  }
});

/** The width the screen leaves this Text: the phone's column, less every host box around it. */
function roomFor(node: ReactTestInstance, width: number) {
  const chain: ReactTestInstance[] = [];
  for (let n: ReactTestInstance | null = node; n; n = n.parent) if (typeof n.type === 'string') chain.unshift(n);
  let room = Math.min(width, ui.styles.wrap.maxWidth);
  for (const n of chain) for (const raw of [n.props.contentContainerStyle, n.props.style]) {
    const look = flatStyle(typeof raw === 'function' ? raw({ pressed: false }) : raw);
    if (typeof look.maxWidth === 'string') room *= parseFloat(look.maxWidth) / 100;
    for (const side of ['Left', 'Right']) {
      room -= Number(look[`padding${side}`] ?? look.paddingHorizontal ?? look.padding ?? 0);
      room -= Number(look[`margin${side}`] ?? look.marginHorizontal ?? look.margin ?? 0);
      room -= Number(look[`border${side}Width`] ?? look.borderWidth ?? 0);
    }
  }
  return room;
}

/** Every verse on this screen stops growing before its longest word is wider than the room the screen gives it. */
async function versesStayWhole(tree: ReactTestRenderer, width: number, language: string, where: string, isVerse = (n: ReactTestInstance) => n.props.testID === 'scripture-text') {
  const shown = () => host(tree, 'Text').filter(isVerse);
  for (const t0 = Date.now(); Date.now() - t0 < 5000 && !shown().length; ) await act(async () => { await new Promise(r => setTimeout(r, 25)); });
  assert.ok(shown().length, `${where}: a verse is on the screen: ${strings(tree)}`);
  let held = 0;
  for (const verse of shown()) {
    let cap: number | undefined, size: number | undefined, family: string | undefined, strategy: string | undefined;
    for (let n: ReactTestInstance | null = verse; n; n = n.parent) {
      if ((n.type as unknown) !== 'Text') continue;
      cap ??= n.props.maxFontSizeMultiplier ?? undefined;
      strategy ??= n.props.lineBreakStrategyIOS;
      size ??= flatStyle(n.props.style).fontSize as number | undefined;
      family ??= flatStyle(n.props.style).fontFamily as string | undefined;
    }
    const words = written(verse);
    assert.ok(cap !== undefined && Number.isFinite(cap) && cap >= 1, `${where}: the verse has its own limit: ${words.slice(0, 60)}`);
    assert.ok(size && family, `${where}: the verse's size and font were read`);
    const title = verse.findAll(n => (n.type as unknown) === 'Text' && n.props.testID === 'psalm-title').map(written).join('');
    const body = words.slice(title.length);
    const scale = Math.min(LARGEST, cap);
    const px = Math.max(widestIn(plain(body), family.startsWith('Figtree') ? FIGTREE : SERIF) * size, widestIn(plain(title, true), SERIF) * 13) * scale;
    const room = roomFor(verse, width);
    assert.ok(room <= width - 2 * ui.styles.wrap.paddingHorizontal, `${where}: the screen's padding was read (${room})`);
    assert.ok(px <= room, `${where}: a word is ${Math.round(px)} wide in ${Math.round(room)}: ${words.slice(0, 80)}`);
    if (language === 'ko') assert.equal(strategy, 'hangul-word', `${where}: Korean wraps between words`);
    if (scale < LARGEST) held++;
  }
  return held;
}

test('verse text: the declaration verse, a moment, a story, the player, chat and the reader all hold a verse to the room they give it, 320 and 390 wide', async () => {
  (globalThis as any).__pbsFontScale = LARGEST;
  const faith = (language: string): Settings => ({ ...base, language, journey: 'psalm-nights' } as Settings);
  const held = new Map<string, number>();
  const check = async (surface: string, width: number, language: string, render: () => Promise<ReactTestRenderer>, after?: (tree: ReactTestRenderer) => Promise<void>, isVerse?: (n: ReactTestInstance) => boolean) => {
    (globalThis as any).__pbsWidth = width;
    (globalThis as any).__pbsLocale = language;
    clearNights();
    const tree = await asPaid(render);
    try {
      await after?.(tree);
      held.set(surface, (held.get(surface) ?? 0) + await versesStayWhole(tree, width, language, `${surface}, ${language}, ${width} wide`, isVerse));
    } finally { await closePaid(tree); }
  };
  try {
    ownPlayer();
    fakeAudio();
    for (const width of [320, 390]) for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant']) {
      await check('under Morning Word', width, language, () => mount('dailyPage', faith(language), { page: 'declaration' }));
      await check('a moment', width, language, () => mount('moment', faith(language), { id: 'grief' }));
      await check('the reader', width, language, () => mount('biblePage', faith(language), { page: 'chapter', book: 'ISA', chapter: '8', verse: '1' }), async tree => {
        // A highlighted row is indented: highlight the chapter's widest word, which then has the least room.
        const verses = () => host(tree, 'Text').filter(n => n.props.testID === 'scripture-text');
        for (const t0 = Date.now(); Date.now() - t0 < 5000 && !verses().length; ) await act(async () => { await new Promise(r => setTimeout(r, 25)); });
        const widest = verses().reduce((a, b) => widestIn(plain(written(b)), SERIF) > widestIn(plain(written(a)), SERIF) ? b : a);
        const at = verses().indexOf(widest);
        // The verse she arrived at is already open; pressing it again would close it.
        if (!widest.props.accessibilityState.expanded) await act(async () => widest.props.onPress());
        const labels = require(`../src/i18n/${language}.json`) as Record<string, string>;
        const link = () => button(tree, labels['reader.highlight']) ?? button(tree, labels['reader.unhighlight']);
        for (const t0 = Date.now(); Date.now() - t0 < 5000 && !link(); ) await act(async () => { await new Promise(r => setTimeout(r, 25)); });
        // The exact button: in Chinese the word for it is also inside other labels, so a press by words hits the wrong one.
        const mark = button(tree, labels['reader.highlight']);
        if (mark) await act(async () => mark.props.onPress());
        for (const t0 = Date.now(); Date.now() - t0 < 5000 && !button(tree, labels['reader.unhighlight']); ) await act(async () => { await new Promise(r => setTimeout(r, 25)); });
        let indented = 0;
        for (let n: ReactTestInstance | null = verses()[at]; n; n = n.parent) if ((n.type as unknown) === 'View') indented = Math.max(indented, Number(flatStyle(n.props.style).borderLeftWidth ?? 0));
        assert.equal(indented, 3, `the reader, ${language}, ${width} wide: the widest verse is highlighted`);
      });
    }
    for (const width of [320, 390]) for (const language of ['en', 'es']) {
      await check('a story', width, language, () => mount('dailyPage', faith(language), { page: 'story' }));
      // Every track with its own verse, one for each passage: the longest word among them is what the room must hold.
      const tracks = [...new Map(audioTracks.filter(t => t.lang === language && t.scriptureRef).map(t => [t.scriptureRef, t])).values()];
      assert.ok(tracks.length > 0, `${language}: a track with a verse`);
      for (const track of tracks) await check('the player', width, language, () => mount('listen', { ...faith(language), journey: language === 'en' ? 'hush-harbor' : 'mi-refugio' } as Settings, { track: track.sha256 }));
    }
    const fetch = globalThis.fetch;
    local.set('peace-be-still-chat-disclosure-v2', 'yes');
    try {
      for (const width of [320, 390]) for (const [language, code, translation] of [['en', 'kjv', 'KJV'], ['es', 'rv1909', 'RV1909'], ['ko', 'krv', 'KRV']]) {
        const db = new DatabaseSync(`src/bible/data/${code}.db`, { readOnly: true });
        const text = String(db.prepare("SELECT text FROM verses WHERE book = 'ISA' AND chapter = 8 AND verse = 1").get()!.text);
        db.close();
        globalThis.fetch = async url => String(url).endsWith('/chat')
          ? Response.json({ kind: 'answer', ai: true, text: 'An answer.', scripture: [{ ref: 'Isaiah 8:1', text, translation }], remaining: 9, limit: 50, reminder: false })
          : Response.json({ private: false });
        const words = require(`../src/i18n/${language}.json`)['chat.send'] as string;
        // The chat's verse carries no testID: it is the Text whose words are the verse's.
        const said = (require('../src/ui/scripture') as typeof import('../src/ui/scripture')).readWords(text);
        await check('chat', width, language, () => mount('chat', faith(language)), async tree => {
          await type(tree, 'one');
          await press(tree, words);
          await settle();
        }, n => written(n) === said);
      }
    } finally {
      globalThis.fetch = fetch;
      local.delete('peace-be-still-chat-disclosure-v2');
      local.delete('peace-be-still-chat-overflow-day');
    }
    // Each surface was really put under strain: at least one of its verses had to stop short of the largest size.
    for (const surface of ['under Morning Word', 'a moment', 'the reader', 'a story', 'the player', 'chat']) assert.ok((held.get(surface) ?? 0) > 0, `${surface}: ${[...held].join(' ')}`);
  } finally {
    (globalThis as any).__pbsFontScale = undefined;
    (globalThis as any).__pbsWidth = undefined;
    (globalThis as any).__pbsLocale = 'en';
  }
});

// "Hear from your future self" (the story form of Write your own night). Ships switched on. ------------------------
const { futureSelf } = require('../src/ownNight/storySwitch') as typeof import('../src/ownNight/storySwitch');
const offerStory = (t: { after: (done: () => void) => void }) => {
  futureSelf.offered = true;
  local.delete('peace-be-still-own-night-story-consent');
  clearNights();
  sceneRequests.length = 0;
  t.after(() => { clearNights(); sceneAnswer = () => Response.json({ error: 'NOT_SET' }, { status: 500 }); (globalThis as any).__pbsAudio = undefined; });
};
const STORY = 'This is a story about one day you hope for.\n\nI wake before the alarm and the room is grey and calm.\n\nThat was a story. The hope in it is yours.';
const HOPE = 'TEST I got the job and I can breathe';
const answer = (body: object) => { sceneAnswer = () => Response.json(body); };
const storyRoute = () => asPaid(() => mount('ownNight', mindsetAdult, { form: 'story' }));

/** From an empty screen to a written story: her hope, her one-time yes, then the story. */
async function writtenStory() {
  answer({ kind: 'story', story: STORY, remaining: 45 });
  const tree = await storyRoute();
  await typeInto(tree, en['ownNight.story.wish'], HOPE);
  await press(tree, en['ownNight.story.write']);
  await tick();
  await press(tree, en['ownNight.story.consent.agree']);
  await tick();
  assert.equal(inputs(tree)[0].props.value, STORY);
  return tree;
}

test('a future-self story: nothing offers it while its switch is off', async t => {
  assert.equal(futureSelf.offered, true, 'the switch ships on');
  futureSelf.offered = false;
  t.after(() => { futureSelf.offered = true; });
  clearNights();
  fakeAudio();
  const nights = await asPaid(() => mount('nights', mindsetAdult));
  assert.ok(strings(nights).includes(en['ownNight.title']), strings(nights));
  assert.ok(!strings(nights).includes(en['ownNight.story.title']), strings(nights));
  await act(async () => nights.unmount());
  const link = await storyRoute();
  assert.equal(host(link, 'Redirect')[0]?.props.href, '/own-night');
  await act(async () => link.unmount());
  const paid = await mountPaid({ ...readyForPaid, ...mindsetAdult });
  assert.ok(!strings(paid).includes(en['paid.ownNightStory']), strings(paid));
  await act(async () => paid.unmount());
  (globalThis as any).__pbsAudio = undefined;
});

test('a future-self story: only an adult Mindset listener in English or Spanish on a phone that records sees it', async t => {
  offerStory(t);
  fakeAudio();
  const cases: Array<[string, Settings, string, boolean]> = [
    ['adult', mindsetAdult, 'ios', true],
    ['teen', { ...mindsetAdult, age: 'teen' }, 'ios', false],
    ['unknown age', { ...mindsetAdult, age: null } as unknown as Settings, 'ios', false],
    ['faith side', { ...mindsetAdult, door: 'faith', journey: 'psalm-nights' }, 'ios', false],
    ['Korean', { ...mindsetAdult, language: 'ko' }, 'ios', false],
    ['Chinese', { ...mindsetAdult, language: 'zh-Hans' }, 'ios', false],
    ['Android', mindsetAdult, 'android', false],
  ];
  const { showsStory } = require('../src/ownNight/Entry') as typeof import('../src/ownNight/Entry');
  const g = globalThis as any;
  const was = g.__pbsPlatform;
  t.after(() => { g.__pbsPlatform = was; });
  for (const [who, settings, os, shown] of cases) {
    g.__pbsPlatform = os;
    assert.equal(showsStory(settings), shown, who);
  }
  g.__pbsPlatform = was;
  const nights = await asPaid(() => mount('nights', mindsetAdult));
  assert.ok(strings(nights).includes(en['ownNight.story.title']), strings(nights));
  await act(async () => nights.unmount());
  for (const settings of [{ ...mindsetAdult, age: 'teen' } as Settings, { ...mindsetAdult, door: 'faith', journey: 'psalm-nights' } as Settings]) {
    const tree = await mount('ownNight', settings, { form: 'story' });
    assert.ok(host(tree, 'Redirect').length, 'a link to it is sent back');
    await act(async () => tree.unmount());
  }
});

test('a future-self story: nothing is sent before her yes, and a changed story is read again before it is kept', async t => {
  offerStory(t);
  fakeAudio();
  answer({ kind: 'story', story: STORY, remaining: 45 });
  const tree = await storyRoute();
  await typeInto(tree, en['ownNight.story.wish'], HOPE);
  await press(tree, en['ownNight.story.write']);
  await tick();
  assert.ok(strings(tree).includes(en['ownNight.story.consent.title']), strings(tree));
  assert.equal(sceneRequests.length, 0, 'her hope waits for her yes');
  assert.match(en['ownNight.story.consent.body'], /change your story[\s\S]*safety model/, 'the agreement says changed words are sent and read');
  await press(tree, en['ownNight.story.consent.agree']);
  await tick();
  assert.equal(sceneRequests.length, 1);
  assert.equal(sceneRequests[0].body.form, 'story');
  assert.equal(sceneRequests[0].body.wish, HOPE);
  assert.equal(ownNightsSaved().length, 0, 'nothing is kept until she keeps it');

  const edited = STORY + '\n\nTEST my own line.';
  await act(async () => inputs(tree)[0].props.onChangeText(edited));
  sceneAnswer = () => Response.json({}, { status: 500 });
  await press(tree, en['ownNight.story.keep']);
  await tick();
  assert.ok(strings(tree).includes(en['ownNight.story.checkBusy']), strings(tree));
  assert.equal(ownNightsSaved().length, 0, 'words the server has not read are not kept');
  assert.equal(inputs(tree)[0].props.value, edited);

  answer({ kind: 'clear' });
  await press(tree, en['ownNight.story.keep']);
  await tick();
  assert.equal(sceneRequests.at(-1)!.body.text, edited.trim());
  const kept = ownNightsSaved();
  assert.equal(kept.length, 1);
  assert.equal(kept[0].form, 'story');
  assert.equal(kept[0].scene, edited);
  assert.ok(!JSON.stringify(kept).includes(HOPE), 'what she typed she hoped for is not kept');
  await act(async () => tree.unmount());
});

test('a future-self story: a crisis in her changed words shows help and keeps nothing', async t => {
  offerStory(t);
  fakeAudio();
  const tree = await writtenStory();
  await act(async () => inputs(tree)[0].props.onChangeText('TEST words that the server reads as a crisis'));
  answer({ kind: 'crisis', crisis: 'selfharm', text: 'TEST crisis reply. Call or text 988.' });
  await press(tree, en['ownNight.story.keep']);
  await tick();
  assert.ok(strings(tree).includes('TEST crisis reply. Call or text 988.'), strings(tree));
  assert.ok(strings(tree).includes(en['ownNight.crisisNothingSaved']), strings(tree));
  assert.equal(inputs(tree).length, 0, 'no story is left on the screen');
  assert.equal(ownNightsSaved().length, 0);
  await act(async () => tree.unmount());
});

test('a future-self story: a second tap while it is being written sends one request', async t => {
  offerStory(t);
  fakeAudio();
  local.set('peace-be-still-own-night-story-consent', 'yes');
  let release!: () => void;
  sceneAnswer = () => new Promise<Response>(resolve => { release = () => resolve(Response.json({ kind: 'story', story: STORY, remaining: 45 })); });
  const tree = await storyRoute();
  await typeInto(tree, en['ownNight.story.wish'], HOPE);
  const button = host(tree, 'Pressable').find(n => textOf(n).includes(en['ownNight.story.write']))!;
  await act(async () => { button.props.onPress(); button.props.onPress(); });
  await tick();
  assert.equal(sceneRequests.length, 1);
  assert.ok(strings(tree).includes(en['ownNight.story.writing']), strings(tree));
  await act(async () => release());
  await tick();
  await act(async () => tree.unmount());
});

test('a future-self story: recorded tonight, the words are kept first and the recording stays on this phone', async t => {
  offerStory(t);
  const audio = fakeAudio();
  const tree = await writtenStory();
  (globalThis as any).__pbsAwake = false;
  await press(tree, en['ownNight.story.record']);
  await tick();
  assert.equal(ownNightsSaved().length, 1, 'the words are kept before the microphone starts');
  assert.equal(ownNightsSaved()[0].recording, undefined);
  assert.ok((globalThis as any).__pbsAwake, 'the screen stays awake while she reads');
  assert.ok(strings(tree).includes(STORY));
  const delays: number[] = [];
  const realTimeout = globalThis.setTimeout;
  const timers = t.mock.method(globalThis, 'setTimeout', ((fn: () => void, ms?: number) => { delays.push(ms ?? 0); return realTimeout(fn, ms); }) as typeof setTimeout);
  await press(tree, en['ownNight.story.record']);
  await tick();
  timers.mock.restore();
  assert.ok(audio.mic.on);
  assert.ok(delays.includes(600_000) && !delays.includes(60_000), `five minutes of reading is not cut at one: ${delays.join(',')}`);
  assert.ok(strings(tree).includes(en['ownNight.story.recording']), strings(tree));
  await press(tree, en['ownNight.stop']);
  await tick();
  const [row] = ownNightsSaved();
  assert.equal(row.recordingSeconds, 4);
  assert.ok(!JSON.stringify(row).includes(HOPE), 'saving the recording does not write her hope onto the phone');
  assert.ok(String(row.recording).includes('/own-nights/') && phoneFiles().has(String(row.recording)), 'kept in the own-nights folder');
  assert.equal(sceneRequests.length, 1, 'the one request was the writing; the recording is never sent');
  await act(async () => tree.unmount());

  // The saved list opens it on its own screens: never the moment editor, never the phone voice.
  const list = await asPaid(() => mount('ownNight', mindsetAdult));
  await tick();
  assert.ok(strings(list).includes(en['ownNight.story.aiLabel']), strings(list));
  await press(list, en['ownNight.edit']);
  assert.equal(inputs(list).length, 0, 'the moment editor does not open for a story');
  await act(async () => list.unmount());
});

test('a future-self story: words changed after recording are said to differ from the recording, then and when she comes back', async t => {
  offerStory(t);
  fakeAudio();
  const note = en['ownNight.story.oldRecording'];
  const tree = await writtenStory();
  await press(tree, en['ownNight.story.record']);
  await tick();
  await press(tree, en['ownNight.story.record']);
  await tick();
  await press(tree, en['ownNight.stop']);
  await tick();
  await press(tree, en['common.back']);
  assert.ok(!strings(tree).includes(note), 'the recording matches the words it was made from');
  await act(async () => inputs(tree)[0].props.onChangeText(STORY + ' TEST one more line.'));
  assert.ok(strings(tree).includes(note), strings(tree));
  await act(async () => inputs(tree)[0].props.onChangeText(STORY));
  assert.ok(!strings(tree).includes(note), 'put back as recorded, they match again');
  await act(async () => inputs(tree)[0].props.onChangeText(STORY + ' TEST one more line.'));
  answer({ kind: 'clear' });
  await press(tree, en['ownNight.story.keep']);
  await tick();
  const [row] = ownNightsSaved();
  assert.ok(row.recording && row.recordingOld, JSON.stringify(row));
  await act(async () => tree.unmount());
  const again = await asPaid(() => mount('ownNight', mindsetAdult, { form: 'story', id: String(row.id) }));
  await tick();
  assert.ok(strings(again).includes(note), strings(again));
  await act(async () => again.unmount());
});

test('a future-self story: a new recording that cannot be saved leaves the old one marked as saying other words', async t => {
  offerStory(t);
  fakeAudio();
  const note = en['ownNight.story.oldRecording'];
  const tree = await writtenStory();
  const record = async () => {
    await press(tree, en['ownNight.story.record']);
    await tick();
    await press(tree, en['ownNight.story.record']);
    await tick();
  };
  await record();
  await press(tree, en['ownNight.stop']);
  await tick();
  await press(tree, en['common.back']);
  await act(async () => inputs(tree)[0].props.onChangeText(STORY + ' TEST one more line.'));
  answer({ kind: 'clear' });
  await record();
  // The saved list cannot be written (a full phone); the recording's own file still can.
  const files = phoneFiles();
  const set = files.set.bind(files);
  files.set = (uri, data) => { if (!uri.endsWith('.m4a')) throw new Error('QUOTA_EXCEEDED'); return set(uri, data); };
  try {
    await press(tree, en['ownNight.stop']);
    await tick();
  } finally { files.set = set; }
  assert.ok(strings(tree).includes(en['ownNight.story.recordFailed']), strings(tree));
  await press(tree, en['common.back']);
  assert.ok(strings(tree).includes(note), 'the recording still says the old words');
  await act(async () => tree.unmount());
});

test('a future-self story: a day with too many checks says so, and keeps nothing unread', async t => {
  offerStory(t);
  fakeAudio();
  const tree = await writtenStory();
  await act(async () => inputs(tree)[0].props.onChangeText(STORY + ' TEST one more line.'));
  answer({ kind: 'unavailable', reason: 'limit' });
  await press(tree, en['ownNight.story.keep']);
  await tick();
  assert.ok(strings(tree).includes(en['ownNight.story.checkLimit']), strings(tree));
  assert.ok(!strings(tree).includes(en['ownNight.story.limit']), 'not the message about writing a new story');
  assert.equal(ownNightsSaved().length, 0);
  await act(async () => tree.unmount());
});

test('a future-self story: a sample is offered only once its file answers', async t => {
  offerStory(t);
  const audio = fakeAudio();
  const { StorySamples } = require('../src/ownNight/StorySamples') as typeof import('../src/ownNight/StorySamples');
  const mounted = async (there: (url: string) => boolean) => {
    const fetcher = (async (url: string) => new Response(null, { status: there(url) ? 200 : 404 })) as unknown as typeof fetch;
    const Screen = () => <StorySamples lang="en" url={(which, lang) => `https://audio.invalid/sample-${which}-${lang}.mp3`} fetcher={fetcher} />;
    const tree = await mount('today', mindsetAdult, {}, Screen);
    await tick();
    return tree;
  };
  const none = await mounted(() => false);
  assert.equal(strings(none).includes(en['ownNight.story.samples']), false, strings(none));
  await act(async () => none.unmount());
  const one = await mounted(url => url.includes('-job-'));
  assert.ok(strings(one).includes(en['ownNight.story.sample.job']), strings(one));
  assert.ok(!strings(one).includes(en['ownNight.story.sample.home']), strings(one));
  await press(one, en['ownNight.story.sample.job']);
  await tick();
  assert.deepEqual(audio.played, ['https://audio.invalid/sample-job-en.mp3']);
  await act(async () => one.unmount());
});
