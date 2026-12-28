// A chat send never waits for good: a server that never answers, a token that never comes and a reply that never
// finishes all end in ChatError('timeout'), and nothing is sent after the app has given up.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import Module from 'node:module';
import type { Settings } from '../src/model';

// Plain node cannot read react-native (api.ts reaches it through the device check): stand-ins, before api.ts loads.
const native: Record<string, unknown> = { 'react-native': { Platform: { OS: 'android' } }, 'expo-modules-core': { requireOptionalNativeModule: () => null } };
const loader = Module as unknown as { _load: (name: string, ...rest: unknown[]) => unknown };
const load = loader._load;
loader._load = function (this: unknown, name: string, ...rest: unknown[]) { return name in native ? native[name] : load.call(this, name, ...rest); };
const AsyncStorage = (require('@react-native-async-storage/async-storage') as typeof import('@react-native-async-storage/async-storage')).default;
const { authorizedPost, CHAT_WAIT_MS, ChatError, sendChat, sendErrorKey, STILL_WRITING_MS, TOKEN_WAIT_MS } = require('../src/chat/api') as typeof import('../src/chat/api');

const settings = { door: 'faith', age: 'adult', ageSetAt: 0, voice: 'church', language: 'en', journey: 'hush-harbor' } as Settings;
const store = new Map<string, string>();
Object.assign(AsyncStorage, {
  getItem: async (k: string) => store.get(k) ?? null,
  setItem: async (k: string, v: string) => { store.set(k, v); },
});
const signedIn = () => store.set('peace-be-still-chat-token', JSON.stringify({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', age: 'adult', installId: 'iid-1' }));
const reply = { kind: 'answer', ai: true, text: 'Here.', scripture: [], remaining: null, limit: null, reminder: false };

/** A request no one answers: it ends only when the app aborts it, as a real fetch does. */
const silence = (signal?: AbortSignal | null) => new Promise<Response>((_, fail) => {
  if (signal?.aborted) fail(new Error('aborted'));
  signal?.addEventListener('abort', () => fail(new Error('aborted')));
});
const send = (fetcher: typeof fetch, waitMs?: number) => sendChat(settings, 'c1', [{ role: 'user', text: 'hello' }], fetcher, true, 'US', false, waitMs);
const timedOut = (error: unknown) => error instanceof ChatError && error.message === 'timeout';

test('a server that never answers: the send gives up at 90 seconds, not before, and stops the request', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  signedIn();
  let stopped: AbortSignal | null | undefined;
  let ended: unknown = 'waiting';
  const sending = send((async (_url: string, init: RequestInit) => { stopped = init.signal; return silence(init.signal); }) as typeof fetch)
    .then(() => { ended = 'answered'; }, error => { ended = error; });
  const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  await flush();
  t.mock.timers.tick(CHAT_WAIT_MS - 1); await flush();
  assert.equal(ended, 'waiting');
  t.mock.timers.tick(1); await flush();
  assert.ok(timedOut(ended), String(ended));
  assert.equal(stopped?.aborted, true);
  assert.equal(CHAT_WAIT_MS, 90_000);
  await sending;
});

test('a good answer at 55 seconds still reaches her', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  signedIn();
  const slow = ((_url: string, init: RequestInit) => new Promise<Response>((done, fail) => {
    init.signal?.addEventListener('abort', () => fail(new Error('aborted')));
    setTimeout(() => done(new Response(JSON.stringify(reply))), 55_000);
  })) as typeof fetch;
  const sending = send(slow);
  sending.catch(() => undefined);
  for (let i = 0; i < 20; i++) await Promise.resolve();
  t.mock.timers.tick(55_000);
  assert.equal((await sending).text, 'Here.');
});

test('a token that never comes is given up on at 45 seconds, well before the answer limit', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  store.clear();
  let ended: unknown = 'waiting';
  const sending = send((async () => new Promise<Response>(() => undefined)) as unknown as typeof fetch)
    .then(() => { ended = 'answered'; }, error => { ended = error; });
  const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  await flush();
  t.mock.timers.tick(TOKEN_WAIT_MS - 1); await flush();
  assert.equal(ended, 'waiting');
  t.mock.timers.tick(1); await flush();
  assert.ok(timedOut(ended), String(ended));
  assert.equal(TOKEN_WAIT_MS, 45_000);
  await sending;
});

test('a reply that starts and never finishes is given up on too', { timeout: 2000 }, async () => {
  signedIn();
  const half = (async () => ({ ok: true, status: 200, json: () => new Promise(() => undefined) })) as unknown as typeof fetch;
  await assert.rejects(send(half, 20), timedOut);
});

test('a token that never comes: the send gives up, nothing is posted, and the next send asks afresh', { timeout: 2000 }, async () => {
  store.clear();
  const asked: string[] = [];
  let answers = false;
  const fetcher = (async (url: string) => {
    asked.push(url.split('/').at(-1) ?? '');
    if (url.endsWith('/token')) return answers ? new Response(JSON.stringify({ token: 'cccccccccccc.dddddddddddd', installId: 'iid-2' })) : new Promise<Response>(() => undefined);
    return new Response(JSON.stringify(reply));
  }) as typeof fetch;
  await assert.rejects(send(fetcher, 20), timedOut);
  assert.deepEqual(asked, ['token']);
  answers = true;
  assert.equal((await send(fetcher, 500)).text, 'Here.');
  assert.deepEqual(asked, ['token', 'token', 'chat']);
});

test('a token that never comes does not hold the other signed calls (own night) for good', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  store.clear();
  let ended: unknown = 'waiting';
  authorizedPost('adult', '/own', {}, (() => new Promise<Response>(() => undefined)) as typeof fetch)
    .catch(error => { ended = error; });
  const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  await flush();
  t.mock.timers.tick(CHAT_WAIT_MS); await flush();
  assert.ok(timedOut(ended), String(ended));
});

test('an answer in time still comes through', async () => {
  signedIn();
  assert.equal((await send((async () => new Response(JSON.stringify(reply))) as typeof fetch)).text, 'Here.');
});

test('airplane mode fails at once, without waiting for the limit', { timeout: 2000 }, async () => {
  signedIn();
  await assert.rejects(send((async () => { throw new TypeError('Network request failed'); }) as typeof fetch), /Network request failed/);
});

test('the note says "couldn\'t reach us" only for a request that failed at once', () => {
  const net = new TypeError('Network request failed');
  assert.equal(STILL_WRITING_MS, 15_000);
  assert.equal(sendErrorKey(net, 0), 'chat.error.offline');
  assert.equal(sendErrorKey(net, STILL_WRITING_MS - 1), 'chat.error.offline');
  assert.equal(sendErrorKey(net, STILL_WRITING_MS), 'chat.error.noAnswer');
  assert.equal(sendErrorKey(new SyntaxError('Unexpected token <'), 100), 'chat.error.noAnswer');
  assert.equal(sendErrorKey(new ChatError('timeout'), 90_000), 'chat.error.noAnswer');
  assert.equal(sendErrorKey(new ChatError('error'), 100), 'chat.error.noAnswer');
  assert.equal(sendErrorKey(new ChatError('slow'), 100), 'chat.error.slow');
  assert.equal(sendErrorKey(new ChatError('network'), 100), 'chat.error.network');
});

test('correcting the age deletes the old note with the old token, no message waits for it, and a miss is tried again', { timeout: 2000 }, async () => {
  store.clear();
  signedIn(); // an adult token
  const deletes: string[] = [];
  let up = false;
  const fetcher = (async (url: string, init?: RequestInit) => {
    if (init?.method === 'DELETE') {
      deletes.push((init.headers as Record<string, string>).authorization);
      if (!up) return new Promise<Response>(done => setTimeout(() => done(new Response('', { status: 500 })), 30));
      return new Response(JSON.stringify({ deleted: true }));
    }
    if (url.endsWith('/token')) return new Response(JSON.stringify({ token: 'cccccccccccc.dddddddddddd', installId: 'iid-2' }));
    return new Response(JSON.stringify(reply));
  }) as typeof fetch;
  const teen = { ...settings, age: 'teen', voice: 'teen' } as Settings;
  const say = () => sendChat(teen, 'conversation-1', [{ role: 'user', text: 'hello' }], fetcher);
  assert.equal((await say()).text, 'Here.');
  up = true;
  assert.equal((await say()).text, 'Here.');
  await new Promise(done => setTimeout(done, 20));
  assert.deepEqual(new Set(deletes), new Set(['Bearer aaaaaaaaaaaa.bbbbbbbbbbbb']));
  const tries = deletes.length;
  assert.ok(tries >= 2);
  await say();
  await new Promise(done => setTimeout(done, 20));
  assert.equal(deletes.length, tries, 'confirmed once, never asked again');
});
