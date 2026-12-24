// A message over the Worker's limit: the chat says why it will not go, out loud too, with help under it.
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
(globalThis as any).fetch = async () => new Response('{}', { status: 500 });
const announced: string[] = [];
(globalThis as any).__pbsAnnounced = announced;
const { SettingsProvider, useSettings } = require('../src/settings');
const { PurchasesProvider } = require('../src/purchases/provider');
const Chat = require('../app/(tabs)/chat').default;
const { FREE_CONSENT_KEY } = require('../src/chat/ChatScreen');
const { DISCLOSURE_KEY } = require('../src/chat/api');

const text = (tree: ReactTestRenderer, id: string) => tree.root.findAll(n => (n.type as unknown) === 'Text' && n.props.testID === id)
  .map(n => n.findAll(x => (x.type as unknown) === 'Text').flatMap(x => x.children.filter(c => typeof c === 'string')).join(''));

for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant']) {
  test(`over the limit, ${language}: the count over, said to VoiceOver once, with help under it`, async () => {
    const words = require(`../src/i18n/${language}.json`)['chat.tooLong'] as { one: string; other: string };
    const say = (n: number) => (n === 1 && language !== 'ko' && !language.startsWith('zh') ? words.one : words.other).replace('%{count}', String(n));
    store.set('peace-be-still-settings', JSON.stringify({ door: 'faith', age: 'adult', ageSetAt: 0, voice: 'church', language, journey: 'hush-harbor' }));
    store.set(DISCLOSURE_KEY, 'yes');
    store.set(FREE_CONSENT_KEY, 'yes');
    const Ready = () => (useSettings().ready ? <PurchasesProvider><Chat /></PurchasesProvider> : null);
    let tree!: ReactTestRenderer;
    await act(async () => { tree = create(<SettingsProvider><Ready /></SettingsProvider>); });
    const type = (value: string) => act(async () => tree.root.findByType('TextInput' as any).props.onChangeText(value));
    announced.length = 0;
    await type('a'.repeat(2000));
    assert.deepEqual(text(tree, 'too-long'), [], 'at the limit nothing is said');
    assert.deepEqual(text(tree, 'too-long-help'), []);
    await type('a'.repeat(2001));
    assert.deepEqual(text(tree, 'too-long'), [say(1)]);
    assert.match(text(tree, 'too-long-help')[0], /988|findahelpline/);
    await type('a'.repeat(2350));
    assert.deepEqual(text(tree, 'too-long'), [say(350)]);
    assert.deepEqual(announced, [say(1)], 'VoiceOver hears it once, not on every letter');
    await type('a'.repeat(2000));
    assert.deepEqual(text(tree, 'too-long'), []);
    await act(async () => tree.unmount());
  });
}
