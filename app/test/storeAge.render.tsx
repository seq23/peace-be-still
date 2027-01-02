// The store's age range on the real screens: the card before the first question, the notice when the answer changes
// the rules (with how to cancel and who refunds), Google's confirm card, Teens and parents, and the first-run age
// screen. The card, the notices and Google's card keep the crisis line, and a phone that cannot be asked sees none.
import React from 'react';
import { test, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, ReactTestRenderer } from 'react-test-renderer';
import en from '../src/i18n/en.json';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const quiet = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).includes('react-test-renderer is deprecated')) quiet(...args); };
const store = new Map<string, string>();
(globalThis as any).__pbsStorage = {
  getItem: async (k: string) => store.get(k) ?? null,
  setItem: async (k: string, v: string) => { store.set(k, v); },
  removeItem: async (k: string) => { store.delete(k); },
};
const opened: string[] = [];
(globalThis as any).__pbsOpenURL = async (url: string) => { opened.push(url); };
const went: string[] = [];
(globalThis as any).__pbsRouter = { push: (to: string) => went.push(to), replace: (to: string) => went.push(to), navigate() {}, back: () => went.push('back'), canGoBack: () => false };
(globalThis as any).__pbsExpoConfig = { version: '99.0.0', extra: { revenueCatIosKey: 'render-test-key' } };
const info = () => ({ entitlements: { active: {} } });
(globalThis as any).__pbsPurchases = { configure() {}, getAppUserID: async () => 'iid-1', logIn: async () => ({ customerInfo: info() }), getOfferings: async () => ({ current: null }), getCustomerInfo: async () => info(), addCustomerInfoUpdateListener() {}, removeCustomerInfoUpdateListener() {} };
(globalThis as any).__pbsNative = { PBSBackupExclude: { exclude: () => true }, ExpoAgeRange: {} };
(globalThis as any).__pbsFiles = new Map<string, string>();
(globalThis as any).fetch = async () => { throw new TypeError('Network request failed'); };

const { SettingsProvider, useSettings } = require('../src/settings');
const { PurchasesProvider } = require('../src/purchases/provider');
const ChatScreen = require('../src/chat/ChatScreen').default;
const ChatTab = require('../app/(tabs)/chat').default;
const Today = require('../app/(tabs)/today').default;
const Parent = require('../app/parent').default;
const Age = require('../app/(onboarding)/age').default;

const SETTINGS = 'peace-be-still-settings';
const saved = () => JSON.parse(store.get(SETTINGS)!);
const words = en as Record<string, any>;
const say = (key: string, name = 'Apple') => words[key].replaceAll('%{store}', name);
const wait = (ms = 20) => act(async () => { await new Promise(done => setTimeout(done, ms)); });

const range = { adult: { lowerBound: 18, upperBound: null }, teen: { lowerBound: 13, upperBound: 17 }, child: { lowerBound: null, upperBound: 12 } };
let calls: string[] = [];
/** The phone for one test: an iPhone on iOS 26 in the US, answering with this range. */
function phone(answer: () => unknown, more: { os?: 'ios' | 'android'; version?: number; region?: string; access?: string | (() => unknown); eligible?: boolean } = {}) {
  calls = [];
  (globalThis as any).__pbsPlatform = more.os ?? 'ios';
  (globalThis as any).__pbsOSVersion = more.version ?? 26;
  (globalThis as any).__pbsRegion = more.region ?? 'US';
  (globalThis as any).__pbsAge = { answer, calls, access: more.access ?? 'SHARED', eligible: more.eligible };
}
function reset(marks: object = {}) {
  store.clear();
  went.length = 0;
  opened.length = 0;
  (globalThis as any).__pbsParams = {};
  store.set(SETTINGS, JSON.stringify({ door: 'faith', age: 'adult', ageSetAt: 0, voice: 'gentle', language: 'en', journey: 'morning-word', ...marks }));
}
const newcomer = () => reset({ age: undefined, ageSetAt: undefined, journey: undefined });

const mounted: ReactTestRenderer[] = [];
afterEach(async () => { for (const tree of mounted.splice(0)) await act(async () => tree.unmount()); });
async function mount(Screen: React.ComponentType) {
  const Ready = () => (useSettings().ready ? <PurchasesProvider><Screen /></PurchasesProvider> : null);
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><Ready /></SettingsProvider>); });
  mounted.push(tree);
  await wait();
  return tree;
}
const all = (tree: ReactTestRenderer, id: string) => tree.root.findAll(n => typeof n.type === 'string' && n.props.testID === id);
const texts = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.children.filter(x => typeof x === 'string').join('')).join(' | ');
const button = (tree: ReactTestRenderer, name: string) => tree.root.findAll(n => (n.type as unknown) === 'Pressable' && (n.props['aria-label'] === name || n.props.accessibilityLabel === name || n.props['aria-label']?.startsWith(`${name}. `)))[0];
async function press(tree: ReactTestRenderer, name: string) {
  const found = button(tree, name);
  assert.ok(found, `no button "${name}" in: ${texts(tree)}`);
  await act(async () => { found.props.onPress(); });
  await wait();
}
const shows = (tree: ReactTestRenderer, key: string, name = 'Apple') => texts(tree).includes(say(key, name));
const chatting = (tree: ReactTestRenderer) => tree.root.findAllByType(ChatScreen).length === 1;
/** Coming back to the screens that are open, as a tab does. */
async function visit() {
  await act(async () => { for (const focus of [...(globalThis as any).__pbsFocus]) focus(); });
  await wait();
}
const yearBox = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'TextInput')[0];
async function typeYear(tree: ReactTestRenderer, year: string) {
  await act(async () => { yearBox(tree).props.onChangeText(year); });
  await press(tree, words['age.continue']);
}
const redirects = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Redirect').map(n => n.props.href);

test('before the first question: a card, nothing asked until she taps, and the crisis line on it', async () => {
  reset();
  phone(() => range.adult);
  const tree = await mount(ChatTab);
  assert.ok(shows(tree, 'store.card.title'), texts(tree));
  assert.ok(shows(tree, 'store.card.body'));
  assert.equal(all(tree, 'store-help').length, 1);
  assert.ok(!chatting(tree));
  assert.deepEqual(calls, []);
  await press(tree, words['store.card.continue']);
  assert.ok(chatting(tree), texts(tree));
  assert.equal(saved().storeAsk, 'answered');
  assert.equal(saved().storeAge, undefined);
});

test('the store says 13 to 17: the notice says how to cancel and who refunds, then chat opens on teen rules', async () => {
  reset();
  phone(() => range.teen);
  const tree = await mount(ChatTab);
  await press(tree, words['store.card.continue']);
  for (const key of ['store.teen.title', 'store.teen.body', 'store.plan']) assert.ok(shows(tree, key), `${key}: ${texts(tree)}`);
  assert.ok(!chatting(tree));
  assert.equal(all(tree, 'store-help').length, 1);
  await press(tree, say('store.refund'));
  await press(tree, words['parent.manage']);
  await press(tree, say('store.fix'));
  assert.deepEqual(opened, ['https://reportaproblem.apple.com', 'https://apps.apple.com/account/subscriptions', 'https://support.apple.com/102473']);
  await press(tree, words['store.ok']);
  assert.ok(chatting(tree));
  assert.equal(saved().storeAge, 'teen');
  assert.equal(saved().storeNotice, undefined);
});

test('the store says under 13: the notice first, and after it chat is closed', async () => {
  reset();
  phone(() => range.child);
  const tree = await mount(ChatTab);
  await press(tree, words['store.card.continue']);
  assert.ok(shows(tree, 'store.child.title'), texts(tree));
  assert.ok(shows(tree, 'store.plan'));
  assert.ok(button(tree, say('store.refund')));
  assert.equal(all(tree, 'store-help').length, 1);
  await press(tree, words['store.ok']);
  assert.deepEqual(redirects(tree), ['/today']);
  assert.ok(!chatting(tree));
});

test('under 13 and not on Chat when the store answered: Today says it, with cancel and refund', async () => {
  reset({ storeAge: 'child', storeNotice: 'child', storeAsk: 'answered' });
  phone(() => range.child);
  const tree = await mount(Today);
  assert.ok(shows(tree, 'store.child.title'), texts(tree));
  assert.ok(shows(tree, 'store.plan'));
  assert.ok(button(tree, say('store.refund')));
  await press(tree, words['store.ok']);
  assert.ok(!shows(tree, 'store.child.title'), texts(tree));
  assert.equal(saved().storeNotice, undefined);
});

test('a teen notice waits on Chat, whose tab is still there: Today stays Today', async () => {
  reset({ storeAge: 'teen', storeNotice: 'teen', storeAsk: 'answered' });
  phone(() => range.teen);
  const tree = await mount(Today);
  assert.ok(!shows(tree, 'store.teen.title'), texts(tree));
  assert.ok(all(tree, 'today-item').length > 0, texts(tree));
  assert.equal(saved().storeNotice, 'teen');
});

test('a phone that cannot be asked sees no card and is not asked', async () => {
  for (const more of [{ version: 18 }, { version: 17 }, { region: 'GB' }]) {
    reset();
    phone(() => range.teen, more);
    const tree = await mount(ChatTab);
    assert.ok(chatting(tree), `${JSON.stringify(more)}: ${texts(tree)}`);
    assert.deepEqual(calls.filter(c => c !== 'eligible'), [], JSON.stringify(more));
  }
});

test('outside the US the card comes only where the store says sharing is required', async () => {
  reset();
  phone(() => range.adult, { region: 'GB', eligible: true });
  const tree = await mount(ChatTab);
  assert.ok(shows(tree, 'store.card.title'), texts(tree));
});

test('declined, failed or empty changes no rule and shows no notice', async () => {
  const declined = () => { throw Object.assign(new Error('no'), { code: 'ERR_AGE_RANGE_USER_DECLINED' }); };
  for (const answer of [declined, () => { throw new Error('store down'); }, () => ({})]) {
    reset({ age: 'teen' });
    phone(answer);
    const tree = await mount(ChatTab);
    await press(tree, words['store.card.continue']);
    assert.ok(chatting(tree), texts(tree));
    assert.equal(saved().age, 'teen');
    assert.equal(saved().storeAge, undefined);
    assert.equal(saved().storeNotice, undefined);
  }
});

test("no four-second limit while she reads the store's sheet; a store that never answers is given up on, and a late answer still applies", async t => {
  reset();
  let answer!: (value: unknown) => void;
  phone(() => new Promise(done => { answer = done; }));
  const tree = await mount(ChatTab);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await act(async () => { button(tree, words['store.card.continue']).props.onPress(); });
  await act(async () => { t.mock.timers.tick(60_000); });
  assert.ok(shows(tree, 'age.checking'), texts(tree));
  assert.ok(!chatting(tree), texts(tree));
  await act(async () => { t.mock.timers.tick(60_000); });
  t.mock.timers.reset();
  assert.ok(chatting(tree), texts(tree));
  await act(async () => { answer(range.teen); });
  await wait();
  assert.ok(shows(tree, 'store.teen.title'), texts(tree));
  assert.equal(saved().storeAge, 'teen');
});

test('Google asks for her age to be confirmed: one card, with Google Play and Not now', async () => {
  reset();
  phone(() => range.adult, { os: 'android', access: 'VERIFICATION_REQUIRED' });
  const tree = await mount(ChatTab);
  await press(tree, words['store.card.continue']);
  assert.ok(shows(tree, 'store.verify'), texts(tree));
  assert.equal(all(tree, 'store-help').length, 1);
  await press(tree, words['store.verify.open']);
  assert.deepEqual(opened, ['https://play.google.com/store']);
  await press(tree, words['store.verify.later']);
  assert.ok(chatting(tree), texts(tree));
  assert.equal(saved().storeNotice, undefined);
});

test("Google's later check shows nothing and asks for no access; a teen answer then says so", async () => {
  reset({ storeAsk: 'answered', storeChecked: '2020-1-1' });
  phone(() => range.teen, { os: 'android' });
  const tree = await mount(ChatTab);
  assert.deepEqual(calls.filter(c => c !== 'eligible'), ['range']);
  assert.ok(shows(tree, 'store.teen.title', 'Google'), texts(tree));
  assert.ok(button(tree, say('store.refund', 'Google')));
  await press(tree, say('store.refund', 'Google'));
  assert.deepEqual(opened, ['https://support.google.com/googleplay/answer/2479637']);
});

test('Teens and parents says what the store shares, with cancel and refund, and Check again lifts it', async () => {
  reset({ storeAsk: 'answered', storeAge: 'teen', storeChecked: '2020-1-1' });
  phone(() => range.adult);
  const tree = await mount(Parent);
  assert.equal(all(tree, 'store-shows').length, 1);
  assert.ok(shows(tree, 'store.shows.teen'), texts(tree));
  assert.ok(button(tree, say('store.refund')));
  await press(tree, words['store.again']);
  assert.equal(all(tree, 'store-shows').length, 0);
  assert.equal(saved().storeAge, undefined);
  assert.equal(all(tree, 'store-checked').length, 1);
  assert.ok(shows(tree, 'store.checked.adult'), texts(tree));
});

test('Check again always says something when nothing changed: same answer, declined, failed or empty', async () => {
  const declined = () => { throw Object.assign(new Error('no'), { code: 'ERR_AGE_RANGE_USER_DECLINED' }); };
  for (const answer of [() => range.teen, declined, () => { throw new Error('store down'); }, () => ({})]) {
    for (const Screen of [Parent, ChatTab]) {
      reset({ storeAsk: 'answered', storeAge: 'teen', storeNotice: 'teen' });
      phone(answer);
      const tree = await mount(Screen);
      assert.equal(all(tree, 'store-checked').length, 0);
      await press(tree, words['store.again']);
      assert.equal(all(tree, 'store-checked').length, 1, texts(tree));
      assert.ok(shows(tree, 'store.checked.same'), texts(tree));
      assert.ok(shows(tree, 'store.checked.apple'), texts(tree));
      assert.equal(saved().storeAge, 'teen');
    }
  }
});

test('Check again with Google: no iPhone line, and an age still to confirm is said', async () => {
  reset({ storeAsk: 'answered', storeAge: 'teen' });
  phone(() => range.teen, { os: 'android' });
  const same = await mount(Parent);
  await press(same, words['store.again']);
  assert.ok(shows(same, 'store.checked.same', 'Google'), texts(same));
  assert.ok(!shows(same, 'store.checked.apple'), texts(same));
  reset({ storeAsk: 'answered', storeAge: 'teen' });
  phone(() => range.adult, { os: 'android', access: 'VERIFICATION_REQUIRED' });
  const verify = await mount(Parent);
  await press(verify, words['store.again']);
  assert.ok(shows(verify, 'store.verify', 'Google'), texts(verify));
  assert.equal(saved().storeAge, 'teen');
});

test("closing Google's sheet is her no: asked once, not every day", async () => {
  reset();
  phone(() => range.teen, { os: 'android', access: () => { throw Object.assign(new Error('closed'), { code: 'ERR_AGE_RANGE_TASK_CANCELLED' }); } });
  const tree = await mount(ChatTab);
  await press(tree, words['store.card.continue']);
  assert.equal(saved().storeAsk, 'declined');
  assert.equal(saved().storeAge, undefined);
  assert.ok(chatting(tree), texts(tree));
});

test('a first ask that failed is asked again the next day, on the next visit to a Chat still in memory', async () => {
  reset();
  phone(() => { throw new Error('store down'); });
  let change!: (to: (now: any) => any) => void;
  const Held = () => { change = useSettings().update; return <ChatTab />; };
  const tree = await mount(Held);
  await press(tree, words['store.card.continue']);
  await visit();
  assert.ok(chatting(tree), `the same day: ${texts(tree)}`);
  await act(async () => { change(now => ({ ...now, storeChecked: '2020-1-1' })); });
  await visit();
  assert.ok(shows(tree, 'store.card.title'), texts(tree));
});

// A conversation she has open is never taken off the screen by the store's ask.
const box = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'TextInput' && n.props.accessibilityLabel === words['chat.input'])[0];
const typed = (tree: ReactTestRenderer) => box(tree).props.value;
const type = (tree: ReactTestRenderer, text: string) => act(async () => { box(tree).props.onChangeText(text); });
const dayNow = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
let change!: (to: (now: any) => any) => void;
const Changing = () => { change = useSettings().update; return <ChatTab />; };
/** A day passes, and she leaves Chat and comes back. */
async function nextDay() {
  await act(async () => { change(now => ({ ...now, storeChecked: '2020-1-1' })); });
  await wait();
  await visit();
}
/** Past the consent cards, as someone who has chatted before. */
function beenHere(marks: object = {}) {
  reset(marks);
  store.set(require('../src/chat/ChatScreen').FREE_CONSENT_KEY, 'yes');
  store.set(require('../src/chat/api').DISCLOSURE_KEY, 'yes');
}
async function send(tree: ReactTestRenderer, text: string) {
  const offline = (globalThis as any).fetch;
  (globalThis as any).fetch = async (url: string) => new Response(JSON.stringify(url.endsWith('/token') ? { token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', installId: 'iid-1' }
    : url.endsWith('/chat/first') ? { private: false }
      : { kind: 'answer', ai: true, text: 'A made-up reply.', scripture: [], remaining: 9, limit: 10, reminder: false }));
  await type(tree, text);
  await press(tree, words['chat.send']);
  await wait(50);
  (globalThis as any).fetch = offline;
}

test('the ask never replaces an open conversation: typed words and the reply survive leaving and coming back', async () => {
  beenHere();
  phone(() => { throw new Error('store down'); });
  const tree = await mount(Changing);
  await press(tree, words['store.card.continue']);
  await type(tree, 'half a thought');
  await nextDay();
  assert.ok(!shows(tree, 'store.card.title'), texts(tree));
  assert.equal(typed(tree), 'half a thought');
  await send(tree, 'a first question');
  assert.equal(typed(tree), '');
  await nextDay();
  assert.ok(!shows(tree, 'store.card.title'), texts(tree));
  assert.ok(texts(tree).includes('A made-up reply.'), texts(tree));
  // A new, empty chat holds nothing: the ask is tried again.
  await act(async () => { all(tree, 'chat-new')[0].props.onPress(); });
  await visit();
  assert.ok(shows(tree, 'store.card.title'), texts(tree));
  assert.equal(all(tree, 'store-help').length, 1);
});

test('a slow check for whether the phone can be asked does not replace what she started typing meanwhile', async () => {
  beenHere();
  phone(() => range.adult, { region: 'FR', eligible: false });
  const tree = await mount(ChatTab);
  let answer!: (yes: boolean) => void;
  phone(() => range.adult, { region: 'FR', eligible: new Promise<boolean>(done => { answer = done; }) as unknown as boolean });
  await visit();
  await type(tree, 'half a thought');
  await act(async () => { answer(true); });
  await wait();
  assert.ok(!shows(tree, 'store.card.title'), texts(tree));
  assert.equal(typed(tree), 'half a thought');
});

/** An Android phone whose daily check runs while Chat is open, with half a thought in the box. */
async function midway(answer: () => unknown, more: Parameters<typeof phone>[1] = {}, marks: object = {}, also = () => {}) {
  beenHere({ storeAsk: 'answered', storeChecked: dayNow(), ...marks });
  also();
  phone(answer, { os: 'android', ...more });
  const tree = await mount(Changing);
  await type(tree, 'half a thought');
  await act(async () => { change(now => ({ ...now, storeChecked: '2020-1-1' })); });
  await wait();
  await visit();
  return tree;
}

test("Google's confirm card waits for an empty chat: it never replaces a conversation", async () => {
  // The daily check never asks for access, so this card arrives mid-chat from "Check again" under Teens and parents:
  // written here as that screen writes it.
  const tree = await midway(() => range.adult);
  const { withStoreAnswer } = require('../src/parent/storeAge');
  await act(async () => { change(now => withStoreAnswer(now, 'verify')); });
  await visit();
  assert.equal(saved().storeNotice, 'verify');
  assert.ok(!shows(tree, 'store.verify'), texts(tree));
  assert.equal(typed(tree), 'half a thought');
  await type(tree, '');
  await visit();
  assert.ok(shows(tree, 'store.verify'), texts(tree));
  assert.equal(all(tree, 'store-help').length, 1);
});

test('a teen answer is said at once, and the words she was typing are still there after it', async () => {
  (globalThis as any).__pbsKeyboardDismissed = 0;
  const tree = await midway(() => range.teen);
  assert.ok(shows(tree, 'store.teen.title', 'Google'), texts(tree));
  assert.equal((globalThis as any).__pbsKeyboardDismissed, 1, 'the keyboard is put away, so OK is not under it');
  assert.equal(all(tree, 'store-help').length, 1);
  await press(tree, words['store.ok']);
  assert.equal(typed(tree), 'half a thought');
});

test('the day’s chat time is not counted while a notice covers the chat', async t => {
  const { CHAT_TIME_KEY, TICK_MS } = require('../src/parent/chatTime');
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.now() });
  const day = require('../src/model').dayKey(new Date());
  const tree = await midway(() => range.teen, {}, { chatMinutes: 15 }, () => store.set(CHAT_TIME_KEY, JSON.stringify({ day, seconds: 890 })));
  assert.ok(shows(tree, 'store.teen.title', 'Google'), texts(tree));
  for (let n = 0; n < 4; n++) await act(async () => { t.mock.timers.tick(TICK_MS); });
  await press(tree, words['store.ok']);
  assert.equal(typed(tree), 'half a thought');
});

test('an under-13 answer closes chat even mid-conversation, and says so plainly', async () => {
  const tree = await midway(() => range.child);
  assert.ok(shows(tree, 'store.child.title', 'Google'), texts(tree));
  assert.equal(all(tree, 'store-help').length, 1);
  assert.ok(!chatting(tree), 'chat is closed under the notice');
  await press(tree, words['store.ok']);
  assert.ok(!chatting(tree));
  assert.deepEqual(tree.root.findAll(n => (n.type as unknown) === 'Redirect').map(n => n.props.href), ['/today']);
});

test('under a store under-13 mark, Teens and parents shows AI chat off and it cannot be switched', async () => {
  for (const [marks, off] of [[{ storeAge: 'child' }, true], [{ parentAge: 'child' }, true], [{ storeAge: 'teen' }, false]] as const) {
    reset({ storeAsk: 'answered', ...marks });
    phone(() => range.adult);
    const tree = await mount(Parent);
    const row = button(tree, words['parent.ai']);
    assert.equal(row.props['aria-checked'], !off, JSON.stringify(marks));
    assert.equal(!!row.props.disabled, off, JSON.stringify(marks));
    assert.equal(!row.props.onPress, off, JSON.stringify(marks));
    assert.equal(row.props.accessibilityHint, words[off ? 'store.child.title' : 'parent.ai.on'], JSON.stringify(marks));
  }
});

test('first run: a shared 18 or over skips the birth year', async () => {
  newcomer();
  phone(() => range.adult);
  await mount(Age);
  assert.equal(saved().age, 'adult');
  assert.deepEqual(went, ['/journeys']);
});

test('first run: a shared under-18 keeps the question, and an older year typed does not lift it', async () => {
  newcomer();
  phone(() => range.teen);
  const tree = await mount(Age);
  assert.deepEqual(went, []);
  assert.equal(saved().storeAge, 'teen');
  assert.equal(saved().age, null);
  const [box] = tree.root.findAll(n => (n.type as unknown) === 'TextInput');
  await act(async () => { box.props.onChangeText('1980'); });
  await press(tree, words['age.continue']);
  assert.equal(saved().age, 'adult');
  assert.equal(saved().storeAge, 'teen');
  assert.equal(saved().storeNotice, 'teen');
});

test('first run: an under-13 range over a year typed 1980 says why and how to fix it; a year that agrees says nothing', async () => {
  newcomer();
  phone(() => range.child);
  await typeYear(await mount(Age), '1980');
  assert.equal(saved().storeNotice, 'child');
  store.set(SETTINGS, JSON.stringify({ ...saved(), door: 'faith', journey: 'morning-word' }));
  const today = await mount(Today);
  assert.ok(shows(today, 'store.child.body'), texts(today));
  assert.ok(button(today, say('store.fix')), texts(today));
  newcomer();
  phone(() => range.teen);
  await typeYear(await mount(Age), String(new Date().getFullYear() - 15));
  assert.equal(saved().age, 'teen');
  assert.equal(saved().storeNotice, undefined);
});

test('a store answer that lands while the year is being saved is not wiped', async () => {
  reset({ age: 'teen' });
  phone(() => range.adult, { version: 18 });
  (globalThis as any).__pbsParams = { correct: '1' };
  let change!: (to: (now: any) => any) => void;
  const Held = () => { change = useSettings().update; return <Age />; };
  const tree = await mount(Held);
  await act(async () => { yearBox(tree).props.onChangeText('1980'); });
  await act(async () => {
    button(tree, words['age.continue']).props.onPress();
    change(now => ({ ...now, storeAge: 'teen', storeAsk: 'answered' }));
  });
  await wait();
  assert.equal(saved().age, 'adult');
  assert.equal(saved().storeAge, 'teen');
  assert.equal(saved().storeNotice, 'teen');
});

test('first run: an adult answer that arrives while she is typing moves nothing', async () => {
  newcomer();
  let answer!: (value: unknown) => void;
  phone(() => new Promise(done => { answer = done; }));
  const tree = await mount(Age);
  assert.ok(shows(tree, 'age.checking'), texts(tree));
  const [box] = tree.root.findAll(n => (n.type as unknown) === 'TextInput');
  await act(async () => { box.props.onChangeText('20'); });
  await act(async () => { answer(range.adult); });
  await wait();
  assert.deepEqual(went, []);
  assert.equal(saved().age, null);
});

test('first run on a phone that cannot be asked: the year box alone, as before', async () => {
  newcomer();
  phone(() => range.adult, { version: 18 });
  const tree = await mount(Age);
  assert.ok(!shows(tree, 'age.checking'), texts(tree));
  assert.deepEqual(calls, []);
  assert.deepEqual(went, []);
  assert.equal(saved().age, null);
});
