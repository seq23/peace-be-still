// No call the app makes waits for good: each one ends in an error (or her saved copy) after its limit, and the
// request is aborted, never left running behind the screen.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import Module from 'node:module';

// Plain node cannot read react-native: stand-ins, before the api files load.
(globalThis as { __DEV__?: boolean }).__DEV__ = false;
const native: Record<string, unknown> = { 'react-native': { Platform: { OS: 'android' } }, 'expo-modules-core': { requireOptionalNativeModule: () => null }, 'expo-audio': {}, 'expo-brightness': {}, 'expo-file-system': { File: class {}, Directory: class {}, Paths: {} }, 'expo-constants': { __esModule: true, default: { expoConfig: null } }, 'expo-localization': { getLocales: () => [] } };
const loader = Module as unknown as { _load: (name: string, ...rest: unknown[]) => unknown };
const load = loader._load;
loader._load = function (this: unknown, name: string, ...rest: unknown[]) { return name in native ? native[name] : load.call(this, name, ...rest); };
const AsyncStorage = (require('@react-native-async-storage/async-storage') as typeof import('@react-native-async-storage/async-storage')).default;
const { CALL_WAIT_MS, CHAT_WAIT_MS } = require('../src/net') as typeof import('../src/net');
const chat = require('../src/chat/api') as typeof import('../src/chat/api');
const own = require('../src/ownNight/api') as typeof import('../src/ownNight/api');
const made = require('../src/madeForYou/api') as typeof import('../src/madeForYou/api');
const shorts = require('../src/shorts/catalog') as typeof import('../src/shorts/catalog');
const art = require('../src/story/art') as typeof import('../src/story/art');

const store = new Map<string, string>();
Object.assign(AsyncStorage, {
  getItem: async (k: string) => store.get(k) ?? null,
  setItem: async (k: string, v: string) => { store.set(k, v); },
});
const signedIn = () => { store.clear(); store.set('peace-be-still-chat-token', JSON.stringify({ token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', age: 'adult', installId: 'iid-1' })); };

/** A server that never answers: a request ends only if the app aborts it. `aborted` says it did. */
const silent = () => {
  const seen = { aborted: false };
  const fetcher = ((_: unknown, init?: RequestInit) => new Promise<Response>((_ok, fail) => {
    init?.signal?.addEventListener('abort', () => { seen.aborted = true; fail(new Error('aborted')); });
  })) as typeof fetch;
  return { fetcher, seen };
};
/** A server that answers with headers and never finishes the body. */
const stalled = () => (async () => ({ ok: true, status: 200, json: () => new Promise(() => undefined), text: () => new Promise(() => undefined) })) as unknown as typeof fetch;

const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
type Context = { mock: { timers: { enable: (o: { apis: ['setTimeout'] }) => void; tick: (ms: number) => void } } };
/** Still waiting one tick before the limit, ended at it. */
async function endsAt(t: Context, waitMs: number, run: () => Promise<unknown>): Promise<{ value?: unknown; error?: unknown }> {
  let ended: { value?: unknown; error?: unknown } | null = null;
  run().then(value => { ended = { value }; }, error => { ended = { error }; });
  await flush();
  t.mock.timers.tick(waitMs - 1); await flush();
  assert.equal(ended, null, `ended before its ${waitMs} ms limit`);
  t.mock.timers.tick(1); await flush();
  assert.ok(ended, `still waiting after ${waitMs} ms`);
  return ended;
}
const timedOut = (ended: { error?: unknown }) => assert.match(String(ended.error), /timeout/);

const calls: [string, (fetcher: typeof fetch) => Promise<unknown>][] = [
  ['report an answer', f => chat.reportAnswer('An answer.', 'wrong', f)],
  ['read what the chat remembers', f => chat.readChatMemory(f)],
  ['delete what the chat remembers', f => chat.deleteChatMemory(f)],
];
for (const [name, call] of calls) {
  test(`${name}: a server that never answers is given up on`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    signedIn();
    const { fetcher, seen } = silent();
    timedOut(await endsAt(t, CALL_WAIT_MS, () => call(fetcher)));
    assert.ok(seen.aborted, 'the request was left running');
  });
}

test('a written night: a server that never answers ends as not reached, after the long limit', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  signedIn();
  const { fetcher, seen } = silent();
  const ended = await endsAt(t, CHAT_WAIT_MS, () => own.writeScene('adult', { wish: 'A quiet home.', lang: 'en' }, fetcher));
  assert.deepEqual(ended.value, { kind: 'unavailable', reason: 'offline' });
  assert.ok(seen.aborted);
});

test('a written night: a reply that never finishes ends the same way', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  signedIn();
  const ended = await endsAt(t, CHAT_WAIT_MS, () => own.writeScene('adult', { wish: 'A quiet home.', lang: 'en' }, stalled()));
  assert.deepEqual(ended.value, { kind: 'unavailable', reason: 'offline' });
});

test('reporting a written night gives up after the short limit and says it did not send', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  signedIn();
  const ended = await endsAt(t, CALL_WAIT_MS, () => own.reportMoment('adult', 'wrong', silent().fetcher));
  assert.equal(ended.value, false);
});

const context = { age: 'adult', door: 'faith', lang: 'en', kind: 'psalm' } as const;
const withFetch = async (fetcher: typeof fetch, run: () => Promise<void>) => {
  const real = globalThis.fetch;
  globalThis.fetch = fetcher;
  try { await run(); } finally { globalThis.fetch = real; }
};

test('Made for you: the shelf is given up on after the short limit, a note after the long one', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  signedIn();
  const { fetcher, seen } = silent();
  await withFetch(fetcher, async () => {
    timedOut(await endsAt(t, CALL_WAIT_MS, () => made.madeForYouApi.list(context)));
    assert.ok(seen.aborted);
    timedOut(await endsAt(t, CHAT_WAIT_MS, () => made.madeForYouApi.submit(context, 'A note.')));
  });
});

test('Made for you: leaving the screen still stops its request', async () => {
  signedIn();
  const { fetcher, seen } = silent();
  await withFetch(fetcher, async () => {
    const left = new AbortController();
    const ended = made.madeForYouApi.list(context, left.signal).then(() => 'answered', () => 'stopped');
    await flush();
    left.abort();
    assert.equal(await ended, 'stopped');
    assert.ok(seen.aborted);
  });
});

test('story shorts and story pictures: a silent server ends with what she already has (nothing, on a first open)', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  store.clear();
  const first = await endsAt(t, CALL_WAIT_MS, () => shorts.storyShortsManifest(silent().fetcher));
  assert.deepEqual((first.value as { items: unknown[] }).items, []);
  const pictures = await endsAt(t, CALL_WAIT_MS, () => art.storyArtManifest(silent().fetcher));
  assert.equal(pictures.value, null);
});
