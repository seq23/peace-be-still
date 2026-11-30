// A store-shot chat retry must be able to get an answer: a free install has ONE conversation a day
// (worker/migrations/0001_chat_limits.sql), so a retry that opens "+ New chat" on the same install is walled.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asNewInstall, TOKEN_KEY } from '../store-shots/chatRetry.mjs';

// The worker's admission rule for a free install, as the trigger writes it.
function worker() {
  const day = new Map(); let ids = 0;
  return {
    token: () => `install-${++ids}`,
    chat(install, conversation) {
      const had = day.get(install);
      if (had && had !== conversation) return { kind: 'limit', remaining: 0 };
      day.set(install, conversation);
      return { kind: 'answer' };
    },
  };
}
// The web app as the shot drives it: the token lives in localStorage under TOKEN_KEY; "+ New chat" makes a new conversation.
function app(w) {
  const storage = new Map(); let conversation = 1, reloads = 0;
  const localStorage = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) };
  storage.set('seeded-setting', 'kept');
  return {
    storage, get reloads() { return reloads; },
    newChat() { conversation++; },
    send() {
      if (!storage.has(TOKEN_KEY)) storage.set(TOKEN_KEY, JSON.stringify({ installId: w.token() }));
      return w.chat(JSON.parse(storage.get(TOKEN_KEY)).installId, conversation);
    },
    page: {
      evaluate: async (fn, arg) => { const g = globalThis.localStorage; globalThis.localStorage = localStorage; try { return fn(arg); } finally { globalThis.localStorage = g; } },
      reload: async () => { reloads++; },
    },
  };
}

test('TOKEN_KEY is the key the app saves its chat install under', () => {
  const api = readFileSync(new URL('../../app/src/chat/api.ts', import.meta.url), 'utf8');
  assert.match(api, new RegExp(`const TOKEN_KEY = '${TOKEN_KEY}'`));
  assert.match(api, /AsyncStorage\.setItem\(TOKEN_KEY,/);
});

test('a retry in a new conversation on the SAME install is walled (why the old retry failed)', () => {
  const a = app(worker());
  a.send();
  a.newChat();
  assert.equal(a.send().kind, 'limit');
});

test('asNewInstall: the retry is a new install, so its new conversation is answered; seeds stay', async () => {
  const a = app(worker());
  const first = JSON.parse((a.send(), a.storage.get(TOKEN_KEY))).installId;
  await asNewInstall(a.page);
  assert.equal(a.reloads, 1);
  assert.equal(a.storage.get('seeded-setting'), 'kept');
  a.newChat();
  assert.equal(a.send().kind, 'answer');
  assert.notEqual(JSON.parse(a.storage.get(TOKEN_KEY)).installId, first);
});

test('shots.mjs retries through asNewInstall, never a bare "+ New chat" on the walled install', () => {
  const src = readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8');
  const retry = src.slice(src.indexOf('if (attempt) {'), src.indexOf("getByLabel(t['chat.input'])"));
  assert.ok(retry.length > 0, 'retry block not found');
  assert.ok(retry.indexOf('asNewInstall(page)') >= 0 && retry.indexOf('asNewInstall(page)') < retry.indexOf("t['chat.new']"));
});

test('busy retries wait out a full per-minute rate-limit window', async () => {
  const { CHAT_ATTEMPTS, retryWaitMs } = await import('../store-shots/chatRetry.mjs');
  let waited = 0;
  for (let attempt = 1; attempt < CHAT_ATTEMPTS; attempt++) waited += retryWaitMs(attempt);
  assert.ok(waited > 60000, `retries wait ${waited} ms in all, not past one minute`);
  const shots = readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8');
  assert.match(shots, /attempt < CHAT_ATTEMPTS/);
  assert.match(shots, /waitForTimeout\(retryWaitMs\(attempt\)\)/);
});
