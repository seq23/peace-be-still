// The free-chat card offers a teen the same plan an adult gets (owner ruling), and offers nothing before an age is known; an old "couldn't reach us" note goes once an answer comes.
import React from 'react';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, ReactTestRenderer } from 'react-test-renderer';
import products from '../src/config/products.json';
import { PAID_CHAT_MESSAGES } from '../src/gates';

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
  for (const age of ['adult', 'teen', null]) {
    test(`free-chat card, ${language}, age ${age ?? 'unknown'}: a plan is offered to an adult and a teen, never before an age is known`, async () => {
      for (const hadFirst of [false, true]) {
        store.clear();
        if (hadFirst) store.set(FIRST_HAD_KEY, 'yes');
        const tree = await mount(age, language);
        assert.ok(has(tree, 'free-consent'), 'the card is on screen');
        // A teen's words are never training data on any route, so her card never says a service may use them.
        const teen = age === 'teen';
        assert.ok(texts(tree).includes(words[teen ? 'chat.free.bodyTeen' : 'chat.free.body']), 'what free chat does with her words still shows');
        assert.ok(!texts(tree).includes(words[teen ? 'chat.free.body' : 'chat.free.bodyTeen']), 'and not the other age\'s words');
        if (teen) assert.doesNotMatch(texts(tree), /may (keep|use)|free AI services may|puede[n]? (guardar|usar)/);
        // An adult's plan line is the fair-use line, word for word.
        const planStart = teen ? words['chat.teen.planNoPrice'].split('%{count}')[0]
          : words['chat.free.private'].replace('%{line}', words['paid.fairUse'].replace('%{count}', String(PAID_CHAT_MESSAGES)));
        if (teen && hadFirst) assert.ok(texts(tree).includes(planStart), 'after a private first chat too');
        const offered = age === 'adult' || age === 'teen';
        assert.equal(has(tree, 'free-private'), offered, 'the button to paid plans');
        assert.equal(texts(tree).includes(words['chat.free.makePrivate']), offered);
        if (hadFirst) assert.equal(has(tree, 'free-had-private'), offered, 'the paragraph after a private first chat');
        else assert.equal(texts(tree).includes(planStart), offered, 'the paid-plan paragraph');
        await act(async () => tree.unmount());
      }
    });
  }
  test(`the answers-are-AI card, ${language}: a teen is told no service trains on her words; an adult the free-chat words`, async () => {
    for (const age of ['teen', 'adult']) {
      store.clear();
      store.set(FREE_CONSENT_KEY, 'yes');
      const tree = await mount(age, language);
      assert.ok(texts(tree).includes(words['chat.disclosure.label']), 'the card is on screen');
      assert.ok(texts(tree).includes(words[age === 'teen' ? 'chat.teen.noTraining' : 'chat.free.body']), age);
      await act(async () => tree.unmount());
    }
  });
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

for (const language of ['en', 'es']) {
  const words = require(`../src/i18n/${language}.json`) as Record<string, string>;
  test(`after a private first chat, ${language}, the store price is in: a teen hears the price without any word about training`, async () => {
    const store_ = (globalThis as any).__pbsPurchases;
    const offerings = store_.getOfferings;
    const plan = (id: 'monthly' | 'yearly') => ({ identifier: id === 'yearly' ? '$rc_annual' : '$rc_monthly', product: { identifier: products.products[id].id, subscriptionPeriod: id === 'yearly' ? 'P1Y' : 'P1M', priceString: id === 'yearly' ? '$39.99' : '$6.99', introPrice: null } });
    store_.getOfferings = async () => ({ current: { identifier: products.offering, availablePackages: [plan('monthly'), plan('yearly')] } });
    try {
      for (const age of ['teen', 'adult']) {
        store.clear();
        store.set(FIRST_HAD_KEY, 'yes');
        const tree = await mount(age, language);
        const line = words[age === 'teen' ? 'chat.teen.plan' : 'chat.limit.firstPrivate'].split('%{count}')[0];
        assert.ok(texts(tree).includes('$6.99'), 'the store price is on screen');
        assert.ok(texts(tree).includes(line), age);
        if (age === 'teen') assert.ok(!texts(tree).includes(words['chat.limit.firstPrivate'].split('%{count}')[0]));
        await act(async () => tree.unmount());
      }
    } finally { store_.getOfferings = offerings; }
  });
}
