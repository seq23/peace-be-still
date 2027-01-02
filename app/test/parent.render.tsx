// Teens and parents, by real presses: stricter is free, every loosening asks for the PIN, a lock that cannot be read
// stays locked, today's chat time and the AI switch hold on the chat, and an older birth year needs the PIN too.
import React from 'react';
import { test, afterEach } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, ReactTestRenderer } from 'react-test-renderer';
import en from '../src/i18n/en.json';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const quiet = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).includes('react-test-renderer is deprecated')) quiet(...args); };
const store = new Map<string, string>();
let readFails = '';
(globalThis as any).__pbsStorage = {
  getItem: async (k: string) => { if (k === readFails) throw new Error('read'); return store.get(k) ?? null; },
  setItem: async (k: string, v: string) => { store.set(k, v); },
  removeItem: async (k: string) => { store.delete(k); },
};
const opened: string[] = [];
(globalThis as any).__pbsOpenURL = async (url: string) => { opened.push(url); };
const went: string[] = [];
(globalThis as any).__pbsRouter = { push: (to: string) => went.push(to), replace: (to: string) => went.push(to), navigate() {}, back: () => went.push('back'), canGoBack: () => false };
(globalThis as any).__pbsExpoConfig = { version: '99.0.0', extra: { revenueCatIosKey: 'render-test-key' } };
let entitled = false;
const info = () => ({ entitlements: { active: entitled ? { paid: { isActive: true } } : {} } });
(globalThis as any).__pbsPurchases = { configure() {}, getAppUserID: async () => 'iid-1', logIn: async () => ({ customerInfo: info() }), getOfferings: async () => ({ current: null }), getCustomerInfo: async () => info(), addCustomerInfoUpdateListener() {}, removeCustomerInfoUpdateListener() {} };
(globalThis as any).__pbsPlatform = 'ios';
(globalThis as any).__pbsNative = { PBSBackupExclude: { exclude: () => true } };
const files = new Map<string, string>();
(globalThis as any).__pbsFiles = files;
// Our server's clock and the chat-note delete: set per test; with neither, the phone is offline.
let serverDate: string | null = null;
const clockAsks: unknown[] = [];
let noteDeletes: string[] | null = null;
(globalThis as any).fetch = async (url: string, init?: RequestInit) => {
  if (url.endsWith('/review')) {
    clockAsks.push({ url, headers: init?.headers, body: init?.body });
    if (serverDate) return new Response('{}', { headers: { date: serverDate } });
  }
  if (url.endsWith('/memory') && noteDeletes) {
    noteDeletes.push(new Headers(init!.headers).get('authorization')!);
    return new Response(JSON.stringify({ deleted: true }));
  }
  if (url.endsWith('/token') || url.endsWith('/token/renew')) return new Response(JSON.stringify({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb' }));
  if (url.endsWith('/chat/first')) return new Response(JSON.stringify({ private: false }));
  throw new TypeError('Network request failed');
};

const { SettingsProvider, useSettings } = require('../src/settings');
const { PurchasesProvider } = require('../src/purchases/provider');
const { FREE_CONSENT_KEY } = require('../src/chat/ChatScreen');
const { DISCLOSURE_KEY } = require('../src/chat/api');
const { CHAT_TIME_KEY, TICK_MS } = require('../src/parent/chatTime');
const { setPin } = require('../src/parent/lock');
const Parent = require('../app/parent').default;
const ChatTab = require('../app/(tabs)/chat').default;
const Tabs = require('../app/(tabs)/_layout').default;
const Age = require('../app/(onboarding)/age').default;
const Paid = require('../app/paid').default;
const { PaidButton, PaidCard } = require('../src/purchases/PaidOffer');
const { Root } = require('../app/_layout');

const SETTINGS = 'peace-be-still-settings';
const saved = () => JSON.parse(store.get(SETTINGS)!);
const words = en as Record<string, any>;
const wait = (ms = 20) => act(async () => { await new Promise(done => setTimeout(done, ms)); });
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function reset(marks: object = {}) {
  store.clear();
  files.clear();
  went.length = 0;
  readFails = '';
  entitled = false;
  serverDate = null;
  noteDeletes = null;
  clockAsks.length = 0;
  (globalThis as any).__pbsParams = {};
  (globalThis as any).__pbsPathname = '/';
  store.set(SETTINGS, JSON.stringify({ door: 'faith', age: 'teen', ageSetAt: 0, voice: 'teen', language: 'en', journey: 'morning-word', ...marks }));
}
// Every screen is taken down after its test: a chat with a time limit keeps a clock running, and the run never ended.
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
async function pin(tree: ReactTestRenderer, digits: string) {
  const [box] = all(tree, 'parent-pin');
  assert.ok(box, `no PIN box in: ${texts(tree)}`);
  await act(async () => { box.props.onChangeText(digits); });
  await wait();
}
const asks = (tree: ReactTestRenderer) => all(tree, 'parent-pin').length > 0;

test('with no PIN the AI goes off and on with one press, and time limits are free', async () => {
  reset();
  const tree = await mount(Parent);
  await press(tree, words['parent.ai']);
  assert.equal(saved().aiOff, true);
  await press(tree, words['parent.ai']);
  assert.equal(saved().aiOff, undefined);
  await press(tree, words['parent.time.15']);
  assert.equal(saved().chatMinutes, 15);
  assert.ok(!asks(tree));
});

test('a parent age needs a PIN, typed twice; two that differ set nothing', async () => {
  reset({ age: 'adult' });
  const tree = await mount(Parent);
  await press(tree, words['parent.who.teen']);
  assert.ok(asks(tree));
  await pin(tree, '1234');
  await pin(tree, '1235');
  assert.ok(texts(tree).includes(words['parent.pin.mismatch']));
  assert.equal(saved().parentAge, undefined);
  assert.equal(files.size, 0);
  await pin(tree, '1234');
  await pin(tree, '1234');
  assert.equal(saved().parentAge, 'teen');
  assert.ok([...files.keys()].some(k => k.endsWith('parent-lock.json')));
  assert.ok(![...files.values(), ...store.values()].some(v => v.includes('1234')), 'the PIN is kept nowhere');
  // Taking the parent's mark away loosens: it asks.
  await press(tree, words['parent.who.asIs']);
  assert.ok(asks(tree));
  assert.equal(saved().parentAge, 'teen');
  await pin(tree, '1234');
  assert.equal(saved().parentAge, undefined);
});

test('locked: stricter is free, every loosening asks again, a wrong PIN changes nothing', async () => {
  reset({ chatMinutes: 30 });
  await setPin('2468');
  const tree = await mount(Parent);
  await press(tree, words['parent.time.15']);
  assert.equal(saved().chatMinutes, 15);
  await press(tree, words['parent.ai']);
  assert.equal(saved().aiOff, true);
  assert.ok(!asks(tree));

  await press(tree, words['parent.ai']);
  assert.ok(asks(tree));
  await pin(tree, '0000');
  assert.ok(texts(tree).includes(words['parent.pin.wrong']));
  assert.equal(saved().aiOff, true);
  await pin(tree, '2468');
  assert.equal(saved().aiOff, undefined);

  // The right PIN opened one change, not the screen.
  for (const label of [words['parent.time.60'], words['parent.time.none']]) {
    await press(tree, label);
    assert.ok(asks(tree), label);
    assert.equal(saved().chatMinutes, 15);
    await press(tree, words['common.back']);
    assert.ok(!asks(tree));
  }
});

test('removing the PIN needs it, and keeps the settings', async () => {
  reset({ aiOff: true, chatMinutes: 15 });
  await setPin('2468');
  const tree = await mount(Parent);
  await press(tree, words['parent.pin.remove']);
  await pin(tree, '1111');
  assert.ok([...files.keys()].some(k => k.endsWith('parent-lock.json')));
  await pin(tree, '2468');
  assert.equal(files.size, 0);
  assert.equal(saved().aiOff, true);
  assert.equal(saved().chatMinutes, 15);
  assert.ok(button(tree, words['parent.lock']));
});

test('a lock that cannot be read stays locked', async () => {
  reset({ aiOff: true });
  files.set('file:///doc/own-nights/parent-lock.json', 'not a lock');
  const tree = await mount(Parent);
  assert.ok(texts(tree).includes(words['parent.locked']));
  await press(tree, words['parent.ai']);
  assert.ok(asks(tree));
  await pin(tree, '1234');
  assert.ok(texts(tree).includes(words['reader.storageError']), texts(tree));
  assert.equal(saved().aiOff, true);
  assert.equal(files.get('file:///doc/own-nights/parent-lock.json'), 'not a lock');
});

test('the memory row is not for a child, and a plan can always be cancelled from here', async () => {
  reset({ age: 'adult' });
  let tree = await mount(Parent);
  assert.ok(button(tree, words['memory.title']));
  assert.ok(!texts(tree).includes(words['parent.plan']), 'no plan, no note');
  reset({ age: 'adult', parentAge: 'child' });
  tree = await mount(Parent);
  assert.ok(!button(tree, words['memory.title']) && !button(tree, words['memory.teen.title']));
  const promise = texts(tree).indexOf(words['parent.private']);
  assert.ok(promise >= 0 && promise < texts(tree).indexOf(words['parent.ai']), 'the chat promise sits with the intro, away from the saved-note row');
  await press(tree, words['parent.manage']);
  assert.match(opened.at(-1)!, /apps\.apple\.com\/account\/subscriptions/);
  reset({ age: 'teen' });
  entitled = true;
  tree = await mount(Parent);
  assert.ok(texts(tree).includes(words['parent.plan']));
});

test('AI off: the chat says so, keeps the help line, and shows no box to write in', async () => {
  reset({ aiOff: true });
  store.set(FREE_CONSENT_KEY, 'yes');
  store.set(DISCLOSURE_KEY, 'yes');
  const tree = await mount(ChatTab);
  assert.ok(texts(tree).includes(words['parent.chatOff.title']), texts(tree));
  assert.equal(all(tree, 'chat-off-help').length, 1);
  assert.equal(all(tree, 'composer').length, 0);
});

test('AI off: a link to chat is not bounced away by the tabs, and there is no chat tab anywhere else', async () => {
  reset({ aiOff: true });
  const chat = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Tabs.Screen' && n.props.name === 'chat')[0].props.options.href;
  assert.equal(chat(await mount(Tabs)), null);
  (globalThis as any).__pbsPathname = '/chat';
  assert.equal(chat(await mount(Tabs)), undefined);
});

test('no limit set: nothing is counted or kept', async () => {
  reset();
  store.set(FREE_CONSENT_KEY, 'yes');
  store.set(DISCLOSURE_KEY, 'yes');
  const tree = await mount(ChatTab);
  assert.equal(all(tree, 'composer').length, 1);
  assert.equal(all(tree, 'chat-time-used').length, 0);
  assert.equal(store.get(CHAT_TIME_KEY), undefined);
});

test('time used up: no box to write in, no yes asked for, and the help line stays', async () => {
  for (const consented of [true, false]) {
    reset({ chatMinutes: 15 });
    if (consented) { store.set(FREE_CONSENT_KEY, 'yes'); store.set(DISCLOSURE_KEY, 'yes'); }
    store.set(CHAT_TIME_KEY, JSON.stringify({ day: today(), seconds: 900 }));
    const tree = await mount(ChatTab);
    assert.equal(all(tree, 'chat-time-used').length, 1, texts(tree));
    assert.equal(all(tree, 'composer').length, 0);
    assert.equal(all(tree, 'free-consent').length, 0);
    assert.ok(texts(tree).includes(words['parent.timeUsed']));
    assert.match(texts(tree), /988/);
  }
});

test('a count that cannot be read is used up, not free', async () => {
  reset({ chatMinutes: 60 });
  store.set(FREE_CONSENT_KEY, 'yes');
  store.set(DISCLOSURE_KEY, 'yes');
  readFails = CHAT_TIME_KEY;
  const tree = await mount(ChatTab);
  assert.equal(all(tree, 'chat-time-used').length, 1, texts(tree));
  assert.equal(all(tree, 'composer').length, 0);
  await act(async () => tree.unmount());
  // The same for a count that reads but says nothing usable: spoiled text, or less than none.
  for (const spoiled of ['{not json', JSON.stringify({ day: today(), seconds: -1 })]) {
    reset({ chatMinutes: 60 });
    store.set(FREE_CONSENT_KEY, 'yes');
    store.set(DISCLOSURE_KEY, 'yes');
    store.set(CHAT_TIME_KEY, spoiled);
    const again = await mount(ChatTab);
    assert.equal(all(again, 'chat-time-used').length, 1, `${spoiled}: ${texts(again)}`);
    assert.equal(all(again, 'composer').length, 0, spoiled);
    await act(async () => again.unmount());
  }
});

test('open chat counts down to the limit; a chat behind another screen or app does not', async t => {
  reset({ chatMinutes: 15 });
  store.set(FREE_CONSENT_KEY, 'yes');
  store.set(DISCLOSURE_KEY, 'yes');
  store.set(CHAT_TIME_KEY, JSON.stringify({ day: today(), seconds: 890 }));
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.now() });
  const tick = async () => { await act(async () => { t.mock.timers.tick(TICK_MS); }); };

  (globalThis as any).__pbsFocused = false;
  let tree = await mount(ChatTab);
  await tick(); await tick(); await tick();
  assert.equal(all(tree, 'composer').length, 1, 'not on screen: not counted');
  await act(async () => tree.unmount());

  (globalThis as any).__pbsFocused = true;
  tree = await mount(ChatTab);
  const toBackground = () => act(async () => { for (const fn of [...(globalThis as any).__pbsAppState]) fn('background'); });
  await toBackground();
  await tick(); await tick(); await tick();
  assert.equal(all(tree, 'composer').length, 1, 'app in the background: not counted');

  await act(async () => { for (const fn of [...(globalThis as any).__pbsAppState]) fn('active'); });
  await tick(); await tick();
  assert.equal(all(tree, 'chat-time-used').length, 1, texts(tree));
  assert.equal(all(tree, 'composer').length, 0);
  assert.equal(JSON.parse(store.get(CHAT_TIME_KEY)!).seconds, 900);
});

test('AI off: the plans screen offers no chat', async () => {
  reset({ age: 'adult' });
  let tree = await mount(Paid);
  assert.ok(texts(tree).includes(words['paid.chat']) && texts(tree).includes(words['paid.chatHeadline']), texts(tree));
  reset({ age: 'adult', aiOff: true });
  tree = await mount(Paid);
  assert.ok(texts(tree).includes(words['paid.intro']));
  assert.ok(!texts(tree).includes(words['paid.chat']), texts(tree));
  assert.ok(!texts(tree).includes(words['paid.chatHeadline']));
});

test('AI off: neither the Settings button nor the card sells chat; a payer keeps "Your plan"', async () => {
  const Offers = () => <><PaidButton /><PaidCard /></>;
  reset({ age: 'teen' });
  let tree = await mount(Offers);
  assert.equal(all(tree, 'paid-button').length, 1, texts(tree));
  assert.equal(all(tree, 'paid-card').length, 1, texts(tree));
  reset({ age: 'teen', aiOff: true });
  tree = await mount(Offers);
  assert.equal(all(tree, 'paid-button').length, 0, texts(tree));
  assert.equal(all(tree, 'paid-card').length, 0, texts(tree));
  reset({ age: 'teen', aiOff: true });
  entitled = true;
  tree = await mount(Offers);
  assert.ok(texts(tree).includes(words['paid.yours']), texts(tree));
});

async function typeYear(tree: ReactTestRenderer, year: string) {
  const [box] = tree.root.findAll(n => (n.type as unknown) === 'TextInput' && n.props.accessibilityLabel === words['age.year']);
  await act(async () => { box.props.onChangeText(year); });
  const [next] = tree.root.findAll(n => typeof n.type !== 'string' && n.props.children === words['age.continue'] && n.props.onPress);
  await act(async () => { next.props.onPress(); });
  await wait();
}

test('with a PIN, an older birth year waits for it; without one it saves at once', async () => {
  reset();
  (globalThis as any).__pbsParams = { correct: '1' };
  await setPin('2468');
  let tree = await mount(Age);
  await typeYear(tree, '1980');
  assert.ok(asks(tree), texts(tree));
  assert.equal(saved().age, 'teen');
  await pin(tree, '0000');
  assert.equal(saved().age, 'teen');
  await pin(tree, '2468');
  assert.equal(saved().age, 'adult');

  reset();
  (globalThis as any).__pbsParams = { correct: '1' };
  tree = await mount(Age);
  await typeYear(tree, '1980');
  assert.equal(saved().age, 'adult');
});

test('the first-run age screen is no way round the PIN, and a younger year never needs it', async () => {
  reset();
  await setPin('2468');
  let tree = await mount(Age);
  await typeYear(tree, '1980');
  assert.ok(asks(tree));
  assert.equal(saved().age, 'teen');

  reset({ age: 'adult' });
  await setPin('2468');
  (globalThis as any).__pbsParams = { correct: '1' };
  tree = await mount(Age);
  await typeYear(tree, String(new Date().getFullYear() - 15));
  assert.ok(!asks(tree));
  assert.equal(saved().age, 'teen');
});

// The server stamps its answers with its own clock; `daysAgo` of 0 is the phone's own today.
const stamp = (daysAgo = 0) => new Date(Date.now() - daysAgo * 86_400_000).toUTCString();
const dayBefore = (n: number) => { const d = new Date(Date.now() - n * 86_400_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const usedOn = (day: string) => {
  reset({ chatMinutes: 15 });
  store.set(FREE_CONSENT_KEY, 'yes');
  store.set(DISCLOSURE_KEY, 'yes');
  store.set(CHAT_TIME_KEY, JSON.stringify({ day, seconds: 900 }));
};

test('a phone date set forward gives no new chat time; a real midnight does', async () => {
  // The count is from yesterday by the phone. No connection: it stays used, and nothing of hers is sent to ask.
  usedOn(dayBefore(1));
  let tree = await mount(ChatTab);
  assert.equal(all(tree, 'chat-time-used').length, 1, texts(tree));
  assert.equal(all(tree, 'composer').length, 0);
  assert.equal(all(tree, 'chat-new').length, 0, 'no New chat: nothing to start again today');
  assert.ok(clockAsks.length > 0);
  assert.deepEqual(clockAsks[0], { url: 'https://peacebestillapp.com/api/review', headers: undefined, body: undefined });

  // The server says it is still that day: the phone was set forward.
  usedOn(dayBefore(1));
  serverDate = stamp(1);
  tree = await mount(ChatTab);
  assert.equal(all(tree, 'chat-time-used').length, 1, texts(tree));

  // The server says today: a new day, and the box is back.
  usedOn(dayBefore(1));
  serverDate = stamp();
  tree = await mount(ChatTab);
  assert.equal(all(tree, 'composer').length, 1, texts(tree));
  assert.equal(all(tree, 'chat-new').length, 1, 'New chat is back with the box');
  assert.deepEqual(JSON.parse(store.get(CHAT_TIME_KEY)!), { day: today(), seconds: 0 });
});

test('a chat left open past a real midnight reopens once the server answers, and asks only so often', async t => {
  usedOn(dayBefore(1));
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.now() });
  const tick = async (times = 1) => { for (let i = 0; i < times; i++) await act(async () => { t.mock.timers.tick(TICK_MS); }); };
  const tree = await mount(ChatTab);
  assert.equal(all(tree, 'chat-time-used').length, 1, texts(tree));
  const asked = clockAsks.length;
  await tick(3);
  assert.equal(clockAsks.length, asked, 'not asked again inside a minute');
  serverDate = stamp();
  await tick(12);
  await wait();
  await tick();
  assert.equal(all(tree, 'composer').length, 1, texts(tree));
});

const NOTE_TOKEN = 'peace-be-still-chat-token';
const NOTE_FORGET = 'peace-be-still-chat-forget';
const note = (age: string) => JSON.stringify({ age, token: 'aaaaaaaaaaaa.bbbbbbbbbbbb' });
const App = () => <><Root fontsLoaded /><Parent /></>;

test('picking "Under 13" deletes the saved chat note: kept on the list offline, sent when the line is back', async () => {
  reset({ age: 'adult' });
  store.set(NOTE_TOKEN, note('adult'));
  let tree = await mount(App);
  await press(tree, words['parent.who.child']);
  await pin(tree, '1234');
  await pin(tree, '1234');
  assert.equal(saved().parentAge, 'child');
  assert.deepEqual(JSON.parse(store.get(NOTE_FORGET)!), ['aaaaaaaaaaaa.bbbbbbbbbbbb'], 'offline: waiting');
  assert.equal(store.get(NOTE_TOKEN), note('adult'), 'the install id her plan is tied to stays');
  await act(async () => tree.unmount());

  noteDeletes = [];
  tree = await mount(App);
  assert.deepEqual(noteDeletes, ['Bearer aaaaaaaaaaaa.bbbbbbbbbbbb']);
  assert.deepEqual(JSON.parse(store.get(NOTE_FORGET)!), []);
});

test('a parent mark deletes the chat note only when it makes her younger than the typed age', async () => {
  for (const [age, parentAge, deleted] of [
    ['teen', 'child', 1], ['adult', 'child', 1], ['adult', 'teen', 1],
    ['teen', 'teen', 0], ['adult', undefined, 0], ['teen', undefined, 0],
  ] as const) {
    reset({ age, parentAge });
    store.set(NOTE_TOKEN, note(age));
    noteDeletes = [];
    const tree = await mount(App);
    assert.equal(noteDeletes.length, deleted, `typed ${age}, parent ${parentAge}`);
    await act(async () => tree.unmount());
  }
});

test("the store's age range deletes the chat note the same way: only when it makes her younger", async () => {
  for (const [age, storeAge, deleted] of [
    ['teen', 'child', 1], ['adult', 'child', 1], ['adult', 'teen', 1], ['teen', 'teen', 0], ['adult', undefined, 0],
  ] as const) {
    reset({ age, storeAge });
    store.set(NOTE_TOKEN, note(age));
    noteDeletes = [];
    const tree = await mount(App);
    assert.equal(noteDeletes.length, deleted, `typed ${age}, store ${storeAge}`);
    await act(async () => tree.unmount());
  }
});

test('with chat closed Today carries the crisis line; with chat open it does not', async () => {
  const Today = require('../app/(tabs)/today').default;
  for (const [marks, shown] of [
    [{ age: 'teen' }, 0], [{ age: 'teen', aiOff: true }, 1], [{ age: 'teen', door: 'mindset', aiOff: true }, 1],
    [{ age: 'adult', parentAge: 'child' }, 1], [{ age: 'adult' }, 0],
  ] as const) {
    reset(marks);
    const tree = await mount(Today);
    assert.equal(all(tree, 'today-help').length, shown, JSON.stringify(marks));
    if (shown) assert.match(texts(tree), /988/);
    await act(async () => tree.unmount());
  }
});
