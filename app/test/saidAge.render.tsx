// An age said in chat (under 18, under 13) decides what each screen offers, whatever age was typed; only support undoes it.
import React from 'react';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, ReactTestRenderer } from 'react-test-renderer';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const quiet = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).includes('react-test-renderer is deprecated')) quiet(...args); };
const store = new Map<string, string>();
(globalThis as any).__pbsStorage = { getItem: async (k: string) => store.get(k) ?? null, setItem: async (k: string, v: string) => { store.set(k, v); }, removeItem: async (k: string) => { store.delete(k); } };
const opened: string[] = [];
(globalThis as any).__pbsOpenURL = async (url: string) => { opened.push(url); };
(globalThis as any).__pbsRouter = { push() {}, replace() {}, navigate() {}, back() {}, canGoBack: () => false };
(globalThis as any).__pbsExpoConfig = { version: '99.0.0', extra: { revenueCatIosKey: 'render-test-key' } };
const info = () => ({ entitlements: { active: {} } });
(globalThis as any).__pbsPurchases = { configure() {}, getAppUserID: async () => 'iid-1', logIn: async () => ({ customerInfo: info() }), getOfferings: async () => ({ current: null }), getCustomerInfo: async () => info(), addCustomerInfoUpdateListener() {}, removeCustomerInfoUpdateListener() {} };
(globalThis as any).__pbsPlatform = 'ios';

let cleared: 'down' | boolean = false;
const replies: object[] = [];
(globalThis as any).fetch = async (url: string) => {
  if (url.endsWith('/token') || url.endsWith('/token/renew')) return new Response(JSON.stringify({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb' }));
  if (url.endsWith('/chat/first')) return new Response(JSON.stringify({ private: false }));
  if (url.endsWith('/age-mark')) {
    if (cleared === 'down') throw new TypeError('Network request failed');
    return new Response(JSON.stringify({ cleared }));
  }
  if (url.endsWith('/chat') && replies.length) return new Response(JSON.stringify(replies.shift()));
  throw new TypeError('Network request failed');
};
const { SettingsProvider, useSettings } = require('../src/settings');
const { PurchasesProvider } = require('../src/purchases/provider');
const { FREE_CONSENT_KEY } = require('../src/chat/ChatScreen');
const { DISCLOSURE_KEY } = require('../src/chat/api');
const ChatTab = require('../app/(tabs)/chat').default;
const Tabs = require('../app/(tabs)/_layout').default;
const Paid = require('../app/paid').default;
const Memory = require('../app/chat-memory').default;
const Settings = require('../app/settings').default;
const Record = require('../app/own-voice/record').default;
const { PaidCard } = require('../src/purchases/PaidOffer');

const saved = () => JSON.parse(store.get('peace-be-still-settings')!);
async function mount(Screen: React.ComponentType, language: string, marks: object) {
  store.set('peace-be-still-settings', JSON.stringify({ door: 'faith', age: 'adult', ageSetAt: 0, voice: 'plain', language, journey: 'morning-word', ...marks }));
  const Ready = () => (useSettings().ready ? <PurchasesProvider><Screen /></PurchasesProvider> : null);
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><Ready /></SettingsProvider>); });
  await act(async () => { await new Promise(done => setTimeout(done, 20)); });
  return tree;
}
const texts = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.children.filter(x => typeof x === 'string').join('')).join(' | ');
const redirect = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Redirect').map(n => n.props.href)[0];
const chatTab = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Tabs.Screen' && n.props.name === 'chat')[0].props.options.href;

for (const language of ['en', 'es']) {
  const words = require(`../src/i18n/${language}.json`) as Record<string, string>;

  test(`an adult who said she is a teen is never promised chat memory, ${language}`, async () => {
    const adult = await mount(Paid, language, {});
    assert.ok(texts(adult).includes(words['paid.chat']), 'the unmarked adult is offered it');
    const teen = await mount(Paid, language, { saidTeen: true });
    assert.ok(!texts(teen).includes(words['paid.chat']), texts(teen));
    for (const [Screen, marks, title] of [[Memory, {}, 'memory.title'], [Memory, { saidTeen: true }, 'memory.teen.title'], [Settings, {}, 'memory.title'], [Settings, { saidTeen: true }, 'memory.teen.title']] as const) {
      const tree = await mount(Screen, language, marks);
      assert.ok(texts(tree).split(' | ').includes(words[title]), `${title}: ${texts(tree)}`);
    }
  });

  test(`someone who said they are under 13 is shown no plans card, ${language}`, async () => {
    store.delete('pbs-paid-offer-hidden-until');
    assert.ok((await mount(PaidCard, language, {})).toJSON(), 'the unmarked adult sees the card');
    assert.equal((await mount(PaidCard, language, { saidTeen: true, saidChild: true })).toJSON(), null);
  });

  test(`an adult who said she is a teen is not offered own-voice recording, ${language}`, async () => {
    // An iPhone build that can record: without these nobody is offered it, and the check below would prove nothing.
    (globalThis as any).__pbsNative = { ExpoSpeech: {}, PBSBackupExclude: { exclude: () => true } };
    try {
      assert.notEqual(redirect(await mount(Record, language, {})), '/nights', 'the unmarked adult is offered it');
      assert.equal(redirect(await mount(Record, language, { saidTeen: true })), '/nights');
    } finally {
      delete (globalThis as any).__pbsNative;
    }
  });

  test(`under 13 said in chat closes chat as a typed age does; the reply and its help lines stay, ${language}`, async () => {
    store.clear();
    store.set(FREE_CONSENT_KEY, 'yes');
    store.set(DISCLOSURE_KEY, 'yes');
    replies.push({ kind: 'answer', ai: false, fixed: true, helpLines: true, chatClosed: true, text: 'CLOSED-REPLY 988', scripture: [], remaining: null, limit: null, reminder: false });
    const tree = await mount(ChatTab, language, {});
    assert.ok(tree.root.findAll(n => n.props.testID === 'chat-new').length > 0, 'New chat is there while chat is open');
    await act(async () => { tree.root.find(n => (n.type as unknown) === 'TextInput').props.onChangeText('i am 11'); });
    await act(async () => { tree.root.findAll(n => n.props.accessibilityLabel === words['chat.send'])[0].props.onPress(); await new Promise(done => setTimeout(done, 30)); });
    assert.deepEqual([saved().saidTeen, saved().saidChild], [true, true], 'the mark is kept on the phone');
    assert.equal(redirect(tree), undefined, 'the reply is not yanked away');
    assert.ok(texts(tree).includes('CLOSED-REPLY 988'), texts(tree));
    assert.equal(tree.root.findAll(n => n.props.testID === 'chat-new').length, 0, 'no New chat to clear the reply with');
    assert.equal(tree.root.findAll(n => (n.type as unknown) === 'TextInput').length, 0, 'no message box after it closed');
    // Next time: no chat, no plan, no memory.
    const marks = { saidTeen: true, saidChild: true };
    assert.equal(redirect(await mount(ChatTab, language, marks)), '/today');
    assert.equal(chatTab(await mount(Tabs, language, marks)), null);
    assert.equal(redirect(await mount(Paid, language, marks)), '/settings');
    assert.equal(redirect(await mount(Memory, language, marks)), '/settings');
  });

  test(`under 13 said in chat is turned away from Made for you, and can still delete what was made, ${language}`, async () => {
    const Route = require('../app/made-for-you/index').default;
    const { MadeForYouSettings } = require('../src/madeForYou/Settings');
    const copy = require('../src/madeForYou/copy').madeForYouCopy(language);
    let listed = 0;
    const api = { list: async () => { listed++; return { ready: [{}] }; }, remove: async () => ({ deleted: 1 }) };
    const Section = () => <MadeForYouSettings api={api} />;
    const marks = { saidTeen: true, saidChild: true };
    assert.equal(redirect(await mount(Route, language, marks)), '/nights');
    const adult = texts(await mount(Section, language, {}));
    assert.ok(adult.includes(copy('shelf')) && listed === 1, `the unmarked adult is shown her shelf: ${adult}`);
    const child = texts(await mount(Section, language, marks));
    assert.equal(listed, 1, 'the shelf is not asked for');
    assert.ok(!child.includes(copy('shelf')), child);
    assert.ok(child.includes(copy('settingsDelete')), child);
  });

  test(`a marked phone has one line to email us, and no button that undoes it, ${language}`, async () => {
    assert.ok(!texts(await mount(Settings, language, {})).includes(words['settings.ageMark']));
    for (const marks of [{ saidTeen: true }, { saidTeen: true, saidChild: true }]) {
      // A marked phone has chatted, so it holds a token and its install id.
      store.set('peace-be-still-chat-token', JSON.stringify({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', age: 'adult', installId: 'marked-install-id' }));
      const tree = await mount(Settings, language, marks);
      const line = tree.root.findAll(n => typeof n.props.onPress === 'function' && n.findAll(t => t.children.includes(words['settings.ageMark'])).length > 0);
      assert.ok(line.length, texts(tree));
      opened.length = 0;
      await act(async () => { line[line.length - 1].props.onPress(); await new Promise(done => setTimeout(done, 30)); });
      assert.match(opened[0] ?? '', /^mailto:info@peacebestillapp\.com\?subject=.+&body=marked-install-id$/);
      assert.deepEqual([saved().saidTeen, saved().saidChild], [marks.saidTeen, (marks as { saidChild?: boolean }).saidChild], 'asking changes nothing');
    }
  });
}

test('the marks are dropped only when the server says support cleared them', async () => {
  for (const answer of ['down', false, true] as const) {
    cleared = answer;
    await mount(Tabs, 'en', { saidTeen: true, saidChild: true });
    assert.deepEqual([saved().saidTeen, saved().saidChild], answer === true ? [undefined, undefined] : [true, true], String(answer));
  }
});

// A parent's setting on a phone whose birth year says adult: the same rules as that age, and no adult promise left.
test('a parent setting of 13 to 17 gives teen rules: chat stays, chat memory is never promised', async () => {
  const words = require('../src/i18n/en.json') as Record<string, string>;
  const marks = { parentAge: 'teen' };
  assert.notEqual(chatTab(await mount(Tabs, 'en', marks)), null);
  assert.ok(!texts(await mount(Paid, 'en', marks)).includes(words['paid.chat']));
  assert.ok(texts(await mount(Settings, 'en', marks)).split(' | ').includes(words['memory.teen.title']));
});

test('a parent setting of under 13 closes chat, plans and the purchase SDK; the switch closes chat', async () => {
  const Route = require('../app/made-for-you/index').default;
  const purchases = (globalThis as any).__pbsPurchases;
  const real = purchases.getAppUserID;
  let asked = 0;
  purchases.getAppUserID = async () => { asked++; return 'iid-1'; };
  try {
    store.delete('pbs-paid-offer-hidden-until');
    // The provider only asks the SDK who this is once the phone holds an install id.
    store.set('peace-be-still-chat-token', JSON.stringify({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', age: 'adult', installId: 'marked-install-id' }));
    await mount(PaidCard, 'en', {});
    assert.ok(asked > 0, 'the unmarked adult reaches the purchase SDK');
    asked = 0;
    const marks = { parentAge: 'child' };
    assert.equal(chatTab(await mount(Tabs, 'en', marks)), null);
    assert.equal(redirect(await mount(ChatTab, 'en', marks)), '/today');
    assert.equal((await mount(PaidCard, 'en', marks)).toJSON(), null);
    assert.equal(redirect(await mount(Paid, 'en', marks)), '/settings');
    assert.equal(redirect(await mount(Route, 'en', marks)), '/nights');
    assert.equal(asked, 0, 'the purchase SDK is never asked who this is');
    assert.equal(chatTab(await mount(Tabs, 'en', { aiOff: true })), null);
    assert.equal(redirect(await mount(Route, 'en', { aiOff: true })), '/nights');
  } finally {
    purchases.getAppUserID = real;
  }
});
