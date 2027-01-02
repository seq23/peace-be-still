// A chat send never waits for good: a server that never answers, a token that never comes and a reply that never
// finishes all end in ChatError('timeout'), and nothing is sent after the app has given up.
import { beforeEach, test } from 'node:test';
import { strict as assert } from 'node:assert';
import Module from 'node:module';
import type { Settings } from '../src/model';

// Plain node cannot read react-native (api.ts reaches it through the device check): stand-ins, before api.ts loads.
const native: Record<string, unknown> = { 'react-native': { Platform: { OS: 'android' } }, 'expo-modules-core': { requireOptionalNativeModule: () => null } };
const loader = Module as unknown as { _load: (name: string, ...rest: unknown[]) => unknown };
const load = loader._load;
loader._load = function (this: unknown, name: string, ...rest: unknown[]) { return name in native ? native[name] : load.call(this, name, ...rest); };
const AsyncStorage = (require('@react-native-async-storage/async-storage') as typeof import('@react-native-async-storage/async-storage')).default;
const { ageSettled, authorizedPost, CHAT_WAIT_MS, ChatError, deletePending, forgetOldNotes, readChatMemory, sendChat, sendErrorKey, STILL_WRITING_MS, TOKEN_WAIT_MS } = require('../src/chat/api') as typeof import('../src/chat/api');

const settings = { door: 'faith', age: 'adult', ageSetAt: 0, voice: 'church', language: 'en', journey: 'hush-harbor' } as Settings;
const store = new Map<string, string>();
// How long the phone takes to read or write, so two writers can overlap as they do on a real one.
let diskMs = 0;
const disk = async () => { if (diskMs) await new Promise(done => setTimeout(done, diskMs)); };
Object.assign(AsyncStorage, {
  getItem: async (k: string) => { const value = store.get(k) ?? null; await disk(); return value; },
  setItem: async (k: string, v: string) => { await disk(); store.set(k, v); },
  removeItem: async (k: string) => { await disk(); store.delete(k); },
});
beforeEach(async () => { diskMs = 0; await ageSettled(null); }); // each test starts as a fresh app: no age known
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
  const flush = async () => { for (let i = 0; i < 100; i++) await Promise.resolve(); };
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
  for (let i = 0; i < 100; i++) await Promise.resolve();
  t.mock.timers.tick(55_000);
  assert.equal((await sending).text, 'Here.');
});

test('a token that never comes is given up on at 45 seconds, well before the answer limit', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  store.clear();
  let ended: unknown = 'waiting';
  const sending = send((async () => new Promise<Response>(() => undefined)) as unknown as typeof fetch)
    .then(() => { ended = 'answered'; }, error => { ended = error; });
  const flush = async () => { for (let i = 0; i < 100; i++) await Promise.resolve(); };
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
  const flush = async () => { for (let i = 0; i < 100; i++) await Promise.resolve(); };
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
  await new Promise(done => setTimeout(done, 60));
  assert.deepEqual(new Set(deletes), new Set(['Bearer aaaaaaaaaaaa.bbbbbbbbbbbb']));
  const tries = deletes.length;
  assert.ok(tries >= 2);
  await say();
  await new Promise(done => setTimeout(done, 20));
  assert.equal(deletes.length, tries, 'confirmed once, never asked again');
});

const TOKEN = 'peace-be-still-chat-token';
const FORGET = 'peace-be-still-chat-forget';
const waiting = () => JSON.parse(store.get(FORGET) ?? '[]') as string[];
const soon = () => new Promise(done => setTimeout(done, 20));
const gone = () => new Response(JSON.stringify({ deleted: true }));

/** Every call the app makes, as "METHOD /path token". */
function server(answer: (call: string) => Response | Promise<Response>) {
  const calls: string[] = [];
  const fetcher = (async (url: string, init?: RequestInit) => {
    const bearer = (init?.headers as Record<string, string> | undefined)?.authorization?.replace('Bearer ', '') ?? '';
    const call = `${init?.method ?? 'GET'} ${url.replace(/^.*\/api/, '')} ${bearer}`.trim();
    calls.push(call);
    return answer(call);
  }) as typeof fetch;
  return { calls, fetcher };
}
/** An answer that comes only when the test says so. */
function held() {
  let release!: (res: Response) => void;
  const answer = new Promise<Response>(done => { release = done; });
  return { answer, release };
}

test('an age corrected to under 13: the old note is deleted with the old token and nothing else is asked for', async () => {
  store.clear();
  signedIn();
  const { calls, fetcher } = server(gone);
  await ageSettled('child', fetcher);
  assert.deepEqual(calls, ['DELETE /memory aaaaaaaaaaaa.bbbbbbbbbbbb']);
  assert.equal(store.has(TOKEN), false);
  assert.deepEqual(waiting(), []);
});

test('the delete missed while offline: the next start of a child\'s app sends it again', async () => {
  store.clear();
  signedIn();
  await ageSettled('child', server(() => { throw new TypeError('Network request failed'); }).fetcher);
  assert.equal(store.has(TOKEN), false);
  assert.deepEqual(waiting(), ['aaaaaaaaaaaa.bbbbbbbbbbbb']);
  await ageSettled(null); // the app was closed
  const { calls, fetcher } = server(gone);
  await ageSettled('child', fetcher);
  assert.deepEqual(calls, ['DELETE /memory aaaaaaaaaaaa.bbbbbbbbbbbb']);
  assert.deepEqual(waiting(), []);
});

test('the same age keeps her token and deletes nothing; an age not yet known sends nothing', async () => {
  store.clear();
  signedIn();
  const { calls, fetcher } = server(gone);
  await ageSettled('adult', fetcher);
  assert.equal(store.has(TOKEN), true);
  store.set(FORGET, JSON.stringify(['old']));
  await ageSettled(null, fetcher);
  assert.deepEqual(calls, []);
});

test('a delete refused for good (401) comes off the list; a dropped line or an answer that deleted nothing stays', async () => {
  store.clear();
  store.set(FORGET, JSON.stringify(['refused', 'offline', 'not-deleted', 'broken']));
  const { fetcher } = server(call => {
    if (call.endsWith(' refused')) return new Response('', { status: 401 });
    if (call.endsWith(' offline')) throw new TypeError('Network request failed');
    if (call.endsWith(' not-deleted')) return new Response(JSON.stringify({ deleted: false }));
    return new Response('', { status: 500 });
  });
  await forgetOldNotes(fetcher);
  assert.deepEqual(waiting(), ['offline', 'not-deleted', 'broken']);
});

test('a delete list that reads but does not parse keeps the delete that was waiting', async () => {
  store.clear();
  signedIn();
  store.set(FORGET, '["earlier-token.earlier-signature","cut');
  const { calls, fetcher } = server(() => { throw new TypeError('Network request failed'); });
  await ageSettled('child', fetcher);
  assert.deepEqual(waiting(), ['earlier-token.earlier-signature', 'aaaaaaaaaaaa.bbbbbbbbbbbb'], 'written over, but nothing lost');
  assert.ok(calls.includes('DELETE /memory earlier-token.earlier-signature'));
});

test('a delete list the phone cannot read is never taken for an empty one', async () => {
  store.clear();
  signedIn();
  store.set(FORGET, JSON.stringify(['earlier']));
  const working = AsyncStorage.getItem;
  AsyncStorage.getItem = async k => { if (k === FORGET) throw new Error('storage unreadable'); return working(k); };
  try {
    const { calls, fetcher } = server(gone);
    await ageSettled('child', fetcher);
    await assert.rejects(deletePending(), 'unknown, never "nothing waiting"');
    assert.deepEqual(calls, []);
  } finally {
    AsyncStorage.getItem = working;
  }
  assert.deepEqual(waiting(), ['earlier'], 'the list is not written over');
  await ageSettled(null); // the next start reads it again
  const { calls, fetcher } = server(gone);
  await ageSettled('child', fetcher);
  assert.deepEqual(calls, ['DELETE /memory earlier', 'DELETE /memory aaaaaaaaaaaa.bbbbbbbbbbbb']);
  assert.deepEqual(waiting(), []);
});

test('a note put on the delete list while another comes off it is not lost', async () => {
  for (const ms of [1, 3, 7]) {
    store.clear();
    await ageSettled(null);
    signedIn();
    store.set(FORGET, JSON.stringify(['earlier']));
    diskMs = ms;
    const first = held();
    const { fetcher } = server(call => call.endsWith(' earlier') ? first.answer : new Response('', { status: 500 }));
    const running = forgetOldNotes(fetcher);
    await new Promise(done => setTimeout(done, ms * 3));
    first.release(gone());
    await new Promise(done => setImmediate(done));
    await ageSettled('teen', fetcher);
    await running;
    assert.deepEqual(waiting(), ['aaaaaaaaaaaa.bbbbbbbbbbbb'], `disk ${ms} ms`);
    diskMs = 0;
  }
});

test('a token asked for before the age changed is never saved or used, however many times it changed', { timeout: 2000 }, async () => {
  for (const changes of [['child'], ['child', 'adult']] as const) {
    store.clear();
    await ageSettled(null);
    await ageSettled('adult', server(gone).fetcher);
    const token = held();
    const { calls, fetcher } = server(call => call.startsWith('POST /token') ? token.answer : new Response(JSON.stringify(reply)));
    const sending = sendChat(settings, 'c1', [{ role: 'user', text: 'hello' }], fetcher);
    const refused = assert.rejects(sending, /chat closed/);
    await soon();
    for (const age of changes) await ageSettled(age, fetcher);
    token.release(new Response(JSON.stringify({ token: 'late', installId: 'iid-late' })));
    await refused;
    assert.equal(store.has(TOKEN), false, changes.join());
    assert.deepEqual(calls, ['POST /token'], changes.join());
  }
});

test('a send left over from before the correction asks for nothing', async () => {
  store.clear();
  const { calls, fetcher } = server(gone);
  await ageSettled('child', fetcher);
  await assert.rejects(send(fetcher), /chat closed/);
  assert.deepEqual(calls, []);
  assert.equal(store.has(TOKEN), false);
});

test('a renewal on the memory screen that lands after the age changed is not saved', { timeout: 2000 }, async () => {
  store.clear();
  signedIn();
  await ageSettled('adult', server(gone).fetcher);
  const renewal = held();
  const { fetcher } = server(call => {
    if (call.startsWith('GET /memory')) return new Response('', { status: 401 });
    return call.startsWith('POST /token/renew') ? renewal.answer : gone();
  });
  const refused = assert.rejects(readChatMemory(fetcher), /chat closed/);
  await soon();
  await ageSettled('child', fetcher);
  renewal.release(new Response(JSON.stringify({ token: 'late', installId: 'iid-1' })));
  await refused;
  assert.equal(store.has(TOKEN), false);
});

test('a message does not wait for the delete', { timeout: 2000 }, async () => {
  store.clear();
  signedIn();
  store.set(FORGET, JSON.stringify(['earlier']));
  const slow = held();
  const { calls, fetcher } = server(call => call.startsWith('DELETE') ? slow.answer : new Response(JSON.stringify(reply)));
  assert.equal((await send(fetcher)).text, 'Here.');
  assert.ok(calls.includes('DELETE /memory earlier'));
  assert.deepEqual(waiting(), ['earlier']);
  slow.release(gone());
  await soon();
  assert.deepEqual(waiting(), []);
});

test('the memory screen is told a delete is still waiting, with or without a token of her own', async () => {
  store.clear();
  store.set(FORGET, JSON.stringify(['earlier']));
  const { fetcher } = server(() => new Response(JSON.stringify({ summary: null })));
  assert.deepEqual(await readChatMemory(fetcher), { summary: null, deleting: true });
  signedIn();
  assert.deepEqual(await readChatMemory(fetcher), { summary: null, deleting: true });
  store.delete(FORGET);
  assert.deepEqual(await readChatMemory(fetcher), { summary: null, deleting: false });
});
