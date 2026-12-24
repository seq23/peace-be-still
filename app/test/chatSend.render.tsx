// A chat send that does not get through, on the real Chat screen: help while it waits, a plain line, her words
// back in the box, never sent twice. Kept apart from chat.render.tsx (encrypted, so a pull request cannot run it):
// nothing here is prompt or crisis-list text, so these run on every pull request.
import React from 'react';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, ReactTestRenderer } from 'react-test-renderer';
import type { ChatResponse } from '../src/chat/contract';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const quiet = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).includes('react-test-renderer is deprecated')) quiet(...args); };
const store = new Map<string, string>();
(globalThis as any).__pbsStorage = { getItem: async (k: string) => store.get(k) ?? null, setItem: async (k: string, v: string) => { store.set(k, v); }, removeItem: async (k: string) => { store.delete(k); } };
(globalThis as any).__pbsOpenURL = (url: string) => (globalThis as any).__pbsOpened?.push(url);
(globalThis as any).__pbsRouter = { push() {}, replace() {}, navigate() {}, back() {}, canGoBack: () => false };
let storePaid = false;
const info = () => ({ entitlements: { active: storePaid ? { paid: { isActive: true } } : {} } });
(globalThis as any).__pbsExpoConfig = { extra: { revenueCatIosKey: 'render-test-key' } };
(globalThis as any).__pbsPurchases = { configure() {}, getAppUserID: async () => 'iid-1', logIn: async () => ({ customerInfo: info() }), getOfferings: async () => ({ current: null }), getCustomerInfo: async () => info(), addCustomerInfoUpdateListener() {}, removeCustomerInfoUpdateListener() {} };
(globalThis as any).__pbsPlatform = 'ios';
const { SettingsProvider, useSettings } = require('../src/settings');
const { PurchasesProvider } = require('../src/purchases/provider');
const Chat = require('../app/(tabs)/chat').default;
const { FREE_CONSENT_KEY } = require('../src/chat/ChatScreen');
const { DISCLOSURE_KEY } = require('../src/chat/api');

const replies: Array<ChatResponse | 'offline' | 'never' | 'drops-late' | 500> = [];
const sent: any[] = [];
(globalThis as any).fetch = async (url: string, init: any) => {
  if (url.endsWith('/token')) return new Response(JSON.stringify({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', installId: 'iid-1' }));
  if (url.endsWith('/chat/first')) return new Response(JSON.stringify({ private: false }));
  sent.push(JSON.parse(init.body));
  const next = replies.shift()!;
  // A server that never answers: the request ends only when the app stops it, as a real fetch does.
  if (next === 'never') return new Promise((_, fail) => init.signal?.addEventListener('abort', () => fail(new Error('aborted'))));
  // Airplane mode, as React Native's fetch reports it.
  if (next === 'offline') throw new TypeError('Network request failed');
  if (next === 500) return new Response('{}', { status: 500 });
  // A connection that was open for a while and then fell.
  if (next === 'drops-late') return new Promise((_, fail) => setTimeout(() => fail(new TypeError('Network request failed')), 20_000));
  return new Response(JSON.stringify(next));
};

const adult = { door: 'faith', age: 'adult', ageSetAt: 0, voice: 'church', language: 'en', journey: 'hush-harbor' } as const;
async function mount() {
  store.set('peace-be-still-settings', JSON.stringify(adult));
  const Ready = () => (useSettings().ready ? <PurchasesProvider><Chat /></PurchasesProvider> : null);
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><Ready /></SettingsProvider>); });
  return tree;
}
const fresh = (paid = false) => { store.clear(); storePaid = paid; store.set(DISCLOSURE_KEY, 'yes'); if (!paid) store.set(FREE_CONSENT_KEY, 'yes'); };
const reply = (over: Partial<ChatResponse> = {}): ChatResponse => ({ kind: 'answer', ai: true, text: 'A made-up reply.', scripture: [], remaining: 9, limit: 10, reminder: false, ...over });
const bare = (kind: ChatResponse['kind'], text = ''): ChatResponse => ({ kind, ai: false, text, scripture: [], remaining: null, limit: null, reminder: false });
const boxOf = (tree: ReactTestRenderer) => tree.root.findByType('TextInput' as any);
const sendButton = (tree: ReactTestRenderer) => tree.root.findByProps({ accessibilityLabel: 'Send' });
const type = (tree: ReactTestRenderer, text: string) => act(async () => boxOf(tree).props.onChangeText(text));
const press = (tree: ReactTestRenderer) => act(async () => sendButton(tree).props.onPress());
async function say(tree: ReactTestRenderer, text: string) { await type(tree, text); await press(tree); }
const texts = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.children.filter(x => typeof x === 'string').join('')).join(' | ');
const whole = (n: any): string => n.children.map((x: any) => typeof x === 'string' ? x : whole(x)).join('');
const helpLines = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Text' && n.props.testID === 'note-help').map(whole);
const pending = (tree: ReactTestRenderer) => tree.root.findAllByProps({ testID: 'chat-pending' }).length > 0;
const stillWriting = (tree: ReactTestRenderer) => tree.root.findAllByProps({ testID: 'chat-still-writing' }).length > 0;
const userWords = () => sent.at(-1).messages.filter((m: { role: string }) => m.role === 'user').map((m: { text: string }) => m.text);
const HELP = "If you're in danger, call or text 988.";

test('a server that never answers: help while she waits, then a plain line, her words back, sent once', async t => {
  fresh();
  const tree = await mount();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const before = sent.length;
  replies.push('never');
  await say(tree, 'first words, waiting');
  assert.equal(sent.length, before + 1);
  assert.ok(pending(tree));
  assert.deepEqual(helpLines(tree), [HELP]); // before anything has failed
  (globalThis as any).__pbsOpened = [];
  for (const l of tree.root.findAll(n => n.props.accessibilityRole === 'link' && (n.type as unknown) === 'Text')) await act(async () => l.props.onPress());
  assert.deepEqual((globalThis as any).__pbsOpened, ['tel:988', 'sms:988']);
  // What she types while waiting stays, and nothing else goes out.
  await type(tree, 'second words');
  assert.equal(sendButton(tree).props.disabled, true);
  await press(tree);
  assert.equal(sent.length, before + 1);
  assert.ok(!stillWriting(tree));
  await act(async () => t.mock.timers.tick(14_999));
  assert.ok(!stillWriting(tree));
  await act(async () => t.mock.timers.tick(1));
  assert.ok(stillWriting(tree));
  assert.match(texts(tree), /Still writing/);
  await act(async () => t.mock.timers.tick(74_999));
  assert.ok(pending(tree));
  assert.doesNotMatch(texts(tree), /No answer came back/);
  await act(async () => t.mock.timers.tick(1));
  assert.ok(!pending(tree));
  assert.ok(!stillWriting(tree));
  assert.match(texts(tree), /No answer came back/);
  assert.doesNotMatch(texts(tree), /couldn't reach us|connection/);
  assert.deepEqual(helpLines(tree), [HELP]); // still there after it failed
  assert.equal(boxOf(tree).props.value, 'first words, waiting\nsecond words');
  assert.doesNotMatch(texts(tree), /first words/); // no longer shown as sent
  assert.equal(sent.length, before + 1); // never re-sent for her
  replies.push(reply());
  await press(tree);
  assert.deepEqual(userWords(), ['first words, waiting\nsecond words']);
  assert.equal(boxOf(tree).props.value, '');
});

test('a server error or a connection that drops late is not blamed on her connection', async t => {
  fresh();
  const tree = await mount();
  replies.push(500);
  await say(tree, 'hello');
  assert.match(texts(tree), /No answer came back/);
  assert.doesNotMatch(texts(tree), /couldn't reach us|connection/);
  assert.equal(boxOf(tree).props.value, 'hello');
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  replies.push('drops-late');
  await press(tree);
  await act(async () => t.mock.timers.tick(20_000));
  assert.ok(!pending(tree));
  assert.doesNotMatch(texts(tree), /couldn't reach us|connection/);
  assert.equal(boxOf(tree).props.value, 'hello');
});

test('airplane mode: the help line, her words back, and the next send carries them once', async () => {
  fresh();
  const tree = await mount();
  replies.push(reply(), 'offline', reply());
  await say(tree, 'hello');
  await say(tree, 'Are you still there?');
  assert.match(texts(tree), /couldn't reach us/);
  assert.deepEqual(helpLines(tree), [HELP]);
  assert.equal(boxOf(tree).props.value, 'Are you still there?');
  assert.match(texts(tree), /hello/); // the message that went through stays
  assert.doesNotMatch(texts(tree), /Are you still there/);
  await press(tree);
  assert.deepEqual(userWords(), ['hello', 'Are you still there?']);
});

test('asked for consent again: after her yes the words are back in the box, unsent', async () => {
  fresh();
  const tree = await mount();
  replies.push(bare('consent'));
  const before = sent.length;
  await say(tree, 'hello');
  await act(async () => tree.root.findAllByProps({ testID: 'free-continue' })[0].props.onPress());
  assert.equal(boxOf(tree).props.value, 'hello');
  assert.equal(sent.length, before + 1);
});

test('"Keep chatting" that does not get through gives her words back, and they go once on the lane she picked', async () => {
  fresh(true);
  replies.push(bare('overflow_consent', 'Choose.'), 'offline', reply({ notPrivate: true, remaining: null, limit: null }));
  const tree = await mount();
  await say(tree, 'words for the other lane');
  await act(async () => tree.root.findAllByProps({ testID: 'overflow-continue' })[0].props.onPress());
  assert.equal(boxOf(tree).props.value, 'words for the other lane');
  await press(tree);
  assert.equal(sent.at(-1).overflowConsent, true);
  assert.deepEqual(userWords(), ['words for the other lane']);
});

test('words given back beside new ones are never cut: over 2,000 they wait for her to shorten them', async t => {
  fresh();
  const tree = await mount();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  replies.push('never');
  await say(tree, 'a'.repeat(1999));
  await type(tree, 'bb');
  await act(async () => t.mock.timers.tick(90_000));
  assert.equal(boxOf(tree).props.value.length, 2002);
  assert.equal(boxOf(tree).props.maxLength, undefined);
  assert.equal(sendButton(tree).props.disabled, true);
  const before = sent.length;
  await press(tree);
  assert.equal(sent.length, before);
  await type(tree, 'a'.repeat(2000));
  assert.equal(sendButton(tree).props.disabled, false);
});

// Every help line on the screen, whichever part of the chat put it there.
const allHelp = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Text' && ['note-help', 'too-long-help'].includes(n.props.testID)).map(whole);

test('a long paste is kept whole: the count over at once, send off until it fits, no limit on the box', async () => {
  fresh();
  const tree = await mount();
  assert.equal(boxOf(tree).props.maxLength, undefined, 'a limit on the box cuts a paste without a word');
  await type(tree, 'a'.repeat(2350));
  assert.equal(boxOf(tree).props.value.length, 2350);
  assert.match(texts(tree), /350/);
  assert.equal(sendButton(tree).props.disabled, true);
  assert.ok([boxOf(tree).props.style].flat().some((x: any) => x?.maxHeight), 'the box scrolls instead of pushing the line off the screen');
});

test('help once, send failed only: under the note', async () => {
  fresh();
  const tree = await mount();
  replies.push(500);
  await say(tree, 'short words');
  assert.deepEqual(allHelp(tree), [HELP]);
});

test('help once, too long only: under the too-long line', async () => {
  fresh();
  const tree = await mount();
  await type(tree, 'a'.repeat(2001));
  assert.deepEqual(allHelp(tree), [HELP]);
});

test('help once, send failed and too long together, and while a reply is on its way', async t => {
  fresh();
  const tree = await mount();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  replies.push('never');
  await say(tree, 'a'.repeat(1999));
  await type(tree, 'b'.repeat(2001));
  assert.deepEqual(allHelp(tree), [HELP], 'on its way, and too long in the box');
  await act(async () => t.mock.timers.tick(90_000));
  assert.ok(boxOf(tree).props.value.length > 2000);
  assert.match(texts(tree), /No answer came back/);
  assert.deepEqual(allHelp(tree), [HELP], 'the note and the too-long line');
});

test('help once after failing again: the old note goes when she sends', async () => {
  fresh();
  const tree = await mount();
  replies.push(500, 500);
  await say(tree, 'short words');
  await press(tree);
  assert.deepEqual(allHelp(tree), [HELP]);
  assert.equal(tree.root.findAll(n => (n.type as unknown) === 'View' && n.props.testID === 'chat-note').length, 1);
});
