// The parent PIN and today's chat time: the try is saved before it is compared, a lock that cannot be read stays
// locked, a clock moved either way gives nothing it should not, and midnight starts a clean count.
import { beforeEach, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createHash, randomBytes } from 'node:crypto';

const Module = require('node:module');
const disk = new Map<string, string>();
const web = new Map<string, string>();
const fail = { read: false, write: false, digest: false, exclude: false };
let onDigest = () => {};

class Directory {
  uri: string;
  constructor(base: string, name: string) { this.uri = `${base}/${name}`; }
  get exists() { return true; }
  create() {}
}
class File {
  uri: string;
  constructor(dir: Directory, name: string) { this.uri = `${dir.uri}/${name}`; }
  get exists() { return disk.has(this.uri); }
  textSync() { if (fail.read) throw new Error('read'); return disk.get(this.uri)!; }
  writeSync(text: string) { if (fail.write) throw new Error('full'); disk.set(this.uri, text); }
  delete() { disk.delete(this.uri); }
  moveSync(to: File) { disk.set(to.uri, disk.get(this.uri)!); disk.delete(this.uri); }
}
const platform = { OS: 'ios' };
const storage = {
  getItem: async (k: string) => { if (fail.read) throw new Error('read'); return web.get(k) ?? null; },
  setItem: async (k: string, v: string) => { if (fail.write) throw new Error('full'); web.set(k, v); },
  removeItem: async (k: string) => { web.delete(k); },
};
const native: Record<string, unknown> = {
  'expo-file-system': { Directory, File, Paths: { document: 'file:///doc' } },
  'expo-modules-core': { requireOptionalNativeModule: () => ({ exclude: () => !fail.exclude }) },
  'react-native': { Platform: platform, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
  '@react-native-async-storage/async-storage': { __esModule: true, default: storage },
  'expo-crypto': {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    getRandomBytes: (n: number) => randomBytes(n),
    digestStringAsync: async (_: string, text: string) => {
      onDigest();
      if (fail.digest) throw new Error('digest');
      return createHash('sha256').update(text).digest('hex');
    },
  },
};
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  if (request in native) return native[request];
  return load.call(this, request, ...rest);
};

const { LOCK_KEY, readLockState, removeLock, setPin, tryPin } = require('../src/parent/lock') as typeof import('../src/parent/lock');
const { onDay, timeUsedUp } = require('../src/parent/chatTime') as typeof import('../src/parent/chatTime');

const MAIN = 'file:///doc/own-nights/parent-lock.json';
const COPY = `${MAIN}.tmp`;
const T = Date.parse('2027-01-01T21:00:00Z');
const MIN = 60000;
const kept = () => JSON.parse(disk.get(MAIN)!);
const wrong = async (times: number, now: number) => { let last; for (let i = 0; i < times; i++) last = await tryPin('0000', now); return last; };

beforeEach(() => {
  disk.clear();
  web.clear();
  Object.assign(fail, { read: false, write: false, digest: false, exclude: false });
  onDigest = () => {};
  platform.OS = 'ios';
});

test('no lock: nothing to pass', async () => {
  assert.equal(await readLockState(), 'none');
  assert.deepEqual(await tryPin('0000', T), { kind: 'ok' });
});

test('four digits only, kept as a salted hash, and never written over', async () => {
  for (const bad of ['', '123', '12345', '12a4']) await assert.rejects(setPin(bad), /BAD_PIN/);
  await setPin('4821');
  assert.equal(await readLockState(), 'locked');
  assert.ok(!disk.get(MAIN)!.includes('4821'));
  assert.equal(kept().hash, createHash('sha256').update(`${kept().salt}:4821`).digest('hex'));
  await assert.rejects(setPin('0000'), /ALREADY_LOCKED/);
  assert.deepEqual(await tryPin('4821', T), { kind: 'ok' });
  assert.deepEqual(await tryPin('0000', T), { kind: 'wrong' });
});

test('five wrong tries wait 5 minutes, then 15, then 60, and the right PIN waits too', async () => {
  await setPin('4821');
  assert.deepEqual(await wrong(4, T), { kind: 'wrong' });
  assert.deepEqual(await wrong(1, T), { kind: 'wait', minutes: 5 });
  assert.deepEqual(await tryPin('4821', T + 4 * MIN), { kind: 'wait', minutes: 1 });
  assert.deepEqual(await wrong(4, T + 5 * MIN), { kind: 'wrong' });
  assert.deepEqual(await wrong(1, T + 5 * MIN), { kind: 'wait', minutes: 15 });
  assert.deepEqual(await wrong(4, T + 20 * MIN), { kind: 'wrong' });
  assert.deepEqual(await wrong(1, T + 20 * MIN), { kind: 'wait', minutes: 60 });
  assert.deepEqual(await wrong(4, T + 80 * MIN), { kind: 'wrong' });
  assert.deepEqual(await wrong(1, T + 80 * MIN), { kind: 'wait', minutes: 60 });
  assert.deepEqual(await tryPin('4821', T + 140 * MIN), { kind: 'ok' });
  assert.equal(kept().tries, 0);
});

test('a clock moved back gives no time away and adds none', async () => {
  await setPin('4821');
  await wrong(5, T);
  assert.deepEqual(await tryPin('4821', T + 2 * MIN), { kind: 'wait', minutes: 3 });
  assert.deepEqual(await tryPin('4821', T - 24 * 60 * MIN), { kind: 'wait', minutes: 3 });
  assert.deepEqual(await tryPin('4821', T - 24 * 60 * MIN + 3 * MIN), { kind: 'ok' });
});

test('the try is saved before it is compared', async () => {
  await setPin('4821');
  let triesWhenCompared = -1;
  onDigest = () => { triesWhenCompared = kept().tries; };
  await tryPin('0000', T);
  assert.equal(triesWhenCompared, 1);
});

test('a lock that cannot be read, kept or compared stays locked', async () => {
  await setPin('4821');
  fail.digest = true;
  assert.deepEqual(await tryPin('4821', T), { kind: 'unreadable' });
  fail.digest = false;
  fail.write = true;
  assert.deepEqual(await tryPin('4821', T), { kind: 'unreadable' });
  fail.write = false;
  fail.read = true;
  assert.equal(await readLockState(), 'unreadable');
  assert.deepEqual(await tryPin('4821', T), { kind: 'unreadable' });
  fail.read = false;
  for (const spoiled of ['', '{', '{}', '{"salt":"a","hash":"b","tries":-1,"wait":null}', '{"salt":"a","hash":"b","tries":0,"wait":{}}']) {
    disk.set(MAIN, spoiled);
    assert.equal(await readLockState(), 'unreadable', spoiled);
    await assert.rejects(setPin('0000'), /ALREADY_LOCKED/);
    assert.equal(disk.get(MAIN), spoiled);
  }
});

test('a PIN that cannot be left out of backups is not kept', async () => {
  fail.exclude = true;
  await assert.rejects(setPin('4821'), /BACKUP_EXCLUDE_FAILED/);
  assert.equal(disk.size, 0);
});

test('the finished copy alone is still the lock, and removing takes both', async () => {
  await setPin('4821');
  disk.set(COPY, disk.get(MAIN)!);
  disk.delete(MAIN);
  assert.equal(await readLockState(), 'locked');
  disk.set(MAIN, disk.get(COPY)!);
  await removeLock();
  assert.equal(await readLockState(), 'none');
  assert.equal(disk.size, 0);
});

test('two tries at once both count', async () => {
  await setPin('4821');
  await Promise.all([tryPin('0000', T), tryPin('1111', T), tryPin('2222', T)]);
  assert.equal(kept().tries, 3);
});

test('the web preview keeps it in the browser, by the same rules', async () => {
  platform.OS = 'web';
  await setPin('4821');
  assert.ok(web.has(LOCK_KEY) && disk.size === 0);
  assert.equal(await readLockState(), 'locked');
  assert.deepEqual(await tryPin('4821', T), { kind: 'ok' });
  fail.read = true;
  assert.equal(await readLockState(), 'unreadable');
  fail.read = false;
  await removeLock();
  assert.equal(await readLockState(), 'none');
});

test('only the server\'s day starts a new count: a phone set forward or back gives none', () => {
  const used = { day: '2027-01-01', seconds: 900 };
  assert.deepEqual(onDay(null, '2027-01-01', null), { day: '2027-01-01', seconds: 0 });
  assert.deepEqual(onDay(used, '2027-01-02', null), used, 'no connection: the count stays');
  assert.deepEqual(onDay(used, '2027-03-01', '2027-01-01'), used, 'set forward: the server says it is still that day');
  assert.deepEqual(onDay(used, '2027-01-02', '2027-01-02'), { day: '2027-01-02', seconds: 0 }, 'a real midnight');
  // A saved day up to two days past the server's keeps its count (she flew west); further past is brought back.
  assert.deepEqual(onDay(used, '2026-12-31', '2026-12-31'), used);
  assert.deepEqual(onDay(used, '2026-12-30', '2026-12-30'), used);
  assert.deepEqual(onDay(used, '2026-12-29', '2026-12-29'), { day: '2026-12-29', seconds: 900 });
  assert.ok(!timeUsedUp({ day: 'd', seconds: 899 }, 15));
  assert.ok(timeUsedUp({ day: 'd', seconds: 900 }, 15));
});
