// The free-chat card offers a teen the same plan an adult gets (owner ruling), and offers nothing before an age is known; an old "couldn't reach us" note goes once an answer comes.
import React from 'react';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, ReactTestRenderer } from 'react-test-renderer';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const quiet = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).includes('react-test-renderer is deprecated')) quiet(...args); };
const store = new Map<string, string>();
(globalThis as any).__pbsStorage = { getItem: async (k: string) => store.get(k) ?? null, setItem: async (k: string, v: string) => { store.set(k, v); }, removeItem: async (k: string) => { store.delete(k); } };
(globalThis as any).__pbsRouter = { push() {}, replace() {}, navigate() {}, back() {}, canGoBack: () => false };
(globalThis as any).__pbsExpoConfig = { extra: { revenueCatIosKey: 'render-test-key' } };
const info = () => ({ entitlements: { active: {} } });
(globalThis as any).__pbsPurchases = { configure() {}, getAppUserID: async () => 'iid-1', logIn: async () => ({ customerInfo: info() }), getOfferings: async () => ({ current: null }), getCustomerInfo: async () => info(), addCustomerInfoUpdateListener() {}, removeCustomerInfoUpdateListener() {} };
(globalThis as any).__pbsPlatform = 'ios';

const replies: Array<'offline' | object> = [];
(globalThis as any).fetch = async (url: string) => {
  if (url.endsWith('/token') || url.endsWith('/token/renew')) return new Response(JSON.stringify({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb' }));
  if (url.endsWith('/chat/first')) return new Response(JSON.stringify({ private: false }));
  const next = replies.shift() ?? 'offline';
  if (next === 'offline') throw new TypeError('Network request failed');
  return new Response(JSON.stringify(next));
};
const { SettingsProvider, useSettings } = require('../src/settings');
const { PurchasesProvider } = require('../src/purchases/provider');
const Chat = require('../src/chat/ChatScreen').default;
const { FREE_CONSENT_KEY, FIRST_HAD_KEY } = require('../src/chat/ChatScreen');
const { DISCLOSURE_KEY } = require('../src/chat/api');

async function mount(age: string | null, language: string) {
  store.set('peace-be-still-settings', JSON.stringify({ door: 'faith', age, ageSetAt: 0, voice: 'church', language, journey: 'hush-harbor' }));
  const Ready = () => (useSettings().ready ? <PurchasesProvider><Chat /></PurchasesProvider> : null);
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(<SettingsProvider><Ready /></SettingsProvider>); });
  return tree;
}
const texts = (tree: ReactTestRenderer) => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.children.filter(x => typeof x === 'string').join('')).join(' | ');
const has = (tree: ReactTestRenderer, id: string) => tree.root.findAll(n => n.props.testID === id).length > 0;

for (const language of ['en', 'es']) {
  const words = require(`../src/i18n/${language}.json`) as Record<string, string>;
  const planStart = words['chat.free.private'].split('%{count}')[0];
  for (const age of ['adult', 'teen', null]) {
    test(`free-chat card, ${language}, age ${age ?? 'unknown'}: a plan is offered to an adult and a teen, never before an age is known`, async () => {
      for (const hadFirst of [false, true]) {
        store.clear();
        if (hadFirst) store.set(FIRST_HAD_KEY, 'yes');
        const tree = await mount(age, language);
        assert.ok(has(tree, 'free-consent'), 'the card is on screen');
        assert.ok(texts(tree).includes(words['chat.free.body']), 'what free chat does with her words still shows');
        const offered = age === 'adult' || age === 'teen';
        assert.equal(has(tree, 'free-private'), offered, 'the button to paid plans');
        assert.equal(texts(tree).includes(words['chat.free.makePrivate']), offered);
        if (hadFirst) assert.equal(has(tree, 'free-had-private'), offered, 'the paragraph after a private first chat');
        else assert.equal(texts(tree).includes(planStart), offered, 'the paid-plan paragraph');
        await act(async () => tree.unmount());
      }
    });
  }
}

test('a message that did not send, sent again and answered: the "couldn\'t reach us" note is gone', async () => {
  store.clear();
  store.set(DISCLOSURE_KEY, 'yes');
  store.set(FREE_CONSENT_KEY, 'yes');
  const tree = await mount('adult', 'en');
  const say = async (value: string) => {
    await act(async () => tree.root.findByType('TextInput' as any).props.onChangeText(value));
    await act(async () => tree.root.findByProps({ accessibilityLabel: 'Send' }).props.onPress());
  };
  replies.push('offline');
  await say('I cannot sleep');
  assert.match(texts(tree), /couldn't reach us/);
  replies.push({ kind: 'answer', ai: true, text: 'You are not carrying this by yourself.', scripture: [], remaining: 3, limit: 5, reminder: false });
  await say('I cannot sleep');
  assert.match(texts(tree), /You are not carrying this by yourself\./);
  assert.doesNotMatch(texts(tree), /couldn't reach us/);
  assert.equal(has(tree, 'chat-note'), false);
  await act(async () => tree.unmount());
});
