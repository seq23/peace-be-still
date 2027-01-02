// The "AI chat" switch and a parent's age stop the calls themselves, not only the buttons: every call that makes AI
// write reads the saved settings at the moment it is made, whatever a screen still holds. A read that fails refuses.
import { beforeEach, test } from 'node:test';
import { strict as assert } from 'node:assert';
import Module from 'node:module';
import type { Settings } from '../src/model';

// Plain node cannot read react-native (api.ts reaches it through the device check): stand-ins, before it loads.
(globalThis as { __DEV__?: boolean }).__DEV__ = false;
// Any other Expo package is a dummy that answers anything: none of them takes part in deciding whether a call is made.
const dummy: any = new Proxy(function () {}, { get: (_, key) => key === '__esModule' || key === 'then' ? undefined : key === Symbol.toPrimitive ? () => '' : dummy, apply: () => dummy, construct: () => dummy });
const native: Record<string, unknown> = { 'react-native': { Platform: { OS: 'android' } }, 'expo-modules-core': { requireOptionalNativeModule: () => null } };
const loader = Module as unknown as { _load: (name: string, ...rest: unknown[]) => unknown };
const load = loader._load;
loader._load = function (this: unknown, name: string, ...rest: unknown[]) { return name in native ? native[name] : /^expo($|[-/])/.test(name) ? dummy : load.call(this, name, ...rest); };
const AsyncStorage = (require('@react-native-async-storage/async-storage') as typeof import('@react-native-async-storage/async-storage')).default;
const { askFirstPrivate, ChatError, sendChat } = require('../src/chat/api') as typeof import('../src/chat/api');
const { buildChatRequest } = require('../src/chat/contract') as typeof import('../src/chat/contract');
const { writeScene } = require('../src/ownNight/api') as typeof import('../src/ownNight/api');
const { checkStory, writeStory } = require('../src/ownNight/storyApi') as typeof import('../src/ownNight/storyApi');
const { madeForYouApi } = require('../src/madeForYou/api') as typeof import('../src/madeForYou/api');
const { SETTINGS_KEY } = require('../src/model') as typeof import('../src/model');

const open = { door: 'mindset', age: 'adult', ageSetAt: 0, voice: 'church', language: 'en' } as Settings;
const store = new Map<string, string>();
let broken = false;
Object.assign(AsyncStorage, {
  getItem: async (k: string) => { if (broken && k === SETTINGS_KEY) throw new Error('disk'); return store.get(k) ?? null; },
  setItem: async (k: string, v: string) => { store.set(k, v); },
  removeItem: async (k: string) => { store.delete(k); },
});

const calls: { url: string; body: Record<string, unknown> }[] = [];
const fetcher = (async (url: string, init?: RequestInit) => {
  calls.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : {} });
  return new Response(JSON.stringify({ kind: 'answer', ai: true, text: 'Here.', scripture: [], status: 'preview' }), { status: 200 });
}) as typeof fetch;
globalThis.fetch = fetcher;

const save = (over: Partial<Settings>) => store.set(SETTINGS_KEY, JSON.stringify({ ...open, ...over }));
beforeEach(() => {
  store.clear();
  calls.length = 0;
  broken = false;
  store.set('peace-be-still-chat-token', JSON.stringify({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', age: 'adult', installId: 'iid-1' }));
});

// The screen's copy of the settings is the old, open one in every case below: only what is saved says no.
const send = () => sendChat(open, 'c1', [{ role: 'user', text: 'hello' }], fetcher);
const scene = () => writeScene('adult', { wish: 'a calm evening', lang: 'en' }, fetcher);
const story = () => writeStory('adult', { wish: 'a calm evening', lang: 'en' }, fetcher);
const check = () => checkStory('adult', { text: 'A calm evening.', lang: 'en' }, fetcher);
const submit = () => madeForYouApi.submit({ age: 'adult', door: 'mindset', lang: 'en', kind: 'imagination' }, 'a hard day');
const locked = { kind: 'unavailable', reason: 'locked' };

for (const [name, over] of [['AI chat is off', { aiOff: true }], ['a parent set under 13', { parentAge: 'child' }]] as const) {
  test(`${name}: nothing that makes AI write leaves the phone`, async () => {
    save(over);
    await assert.rejects(send, ChatError);
    assert.equal(await askFirstPrivate(open, 'c1', fetcher), false);
    assert.deepEqual(await scene(), locked);
    assert.deepEqual(await story(), locked);
    assert.deepEqual(await check(), locked);
    await assert.rejects(submit, { name: 'SessionError', code: 'NOT_AVAILABLE' });
    assert.equal(calls.length, 0);
  });
}

test('a settings read that fails refuses every one of them', async () => {
  broken = true;
  await assert.rejects(send, /disk/);
  assert.equal(await askFirstPrivate(open, 'c1', fetcher), false);
  assert.notEqual((await scene()).kind, 'scene');
  assert.notEqual((await story()).kind, 'story');
  assert.notEqual((await check()).kind, 'clear');
  await assert.rejects(submit, /disk/);
  assert.equal(calls.length, 0);
});

test('nothing closed: the calls do go out, so the refusals above are the switch and not a dead test', async () => {
  save({});
  await send();
  await scene();
  await story();
  await check();
  await submit();
  assert.equal(calls.length, 5);
  assert.equal(calls.some(call => 'age' in call.body), false);
});

test('a parent set 13 to 17: no AI writing for adults only, and chat and Made for you tell the server to use teen rules', async () => {
  save({ parentAge: 'teen' });
  assert.deepEqual(await scene(), locked);
  assert.deepEqual(await story(), locked);
  assert.equal(calls.length, 0);
  await sendChat({ ...open, parentAge: 'teen' }, 'c1', [{ role: 'user', text: 'hello' }], fetcher);
  await submit();
  assert.deepEqual(calls.map(call => call.body.age), ['teen', 'teen']);
  assert.equal(calls[0].body.voice, 'teen');
});

test('the request is not even built while chat is off or closed by a parent', () => {
  const built = (over: Partial<Settings>) => buildChatRequest({ ...open, ...over }, 'c1', [{ role: 'user', text: 'hello' }]);
  assert.equal(built({ aiOff: true }), null);
  assert.equal(built({ parentAge: 'child' }), null);
  assert.equal(built({})?.age, undefined);
});
