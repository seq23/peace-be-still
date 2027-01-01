// The one native store rating ask (expo-store-review): trigger, age/time/cooldown gates, and silent failure paths.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  askForRating,
  COOLDOWN_MS,
  DAY_MS,
  isWhisperedSleepTrack,
  parseRatingRecord,
  ratingState,
  type RatingStore,
} from '../src/ratingPrompt';

function memoryStore(): RatingStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async key => data.get(key) ?? null,
    setItem: async (key, value) => { data.set(key, value); },
  };
}

function fakeSheet(options: { available?: boolean; availableThrows?: boolean; requestThrows?: boolean } = {}) {
  const calls: string[] = [];
  return {
    calls,
    isAvailableAsync: async () => {
      if (options.availableThrows) throw new Error('store unavailable');
      return options.available ?? true;
    },
    requestReview: async () => {
      calls.push('review');
      if (options.requestThrows) throw new Error('sheet broke');
    },
  };
}

const night0 = new Date('2026-12-08T03:00:00Z'); // evening local
const morning1 = new Date('2026-12-08T14:00:00Z'); // next morning
const later = (base: Date, ms: number) => new Date(base.getTime() + ms);

test('never on first launch, and firstOpenedAt is recorded once and never moved', async () => {
  const store = memoryStore();
  const state = ratingState(store);
  const sheet = fakeSheet();

  assert.equal(await askForRating({ state, sheet, age: 'adult' }, night0), 'first-launch');
  assert.deepEqual(sheet.calls, []);
  const first = await state.read();
  assert.equal(first.firstOpenedAt, night0.toISOString());

  await state.recordFirstOpen(later(night0, 5 * DAY_MS));
  assert.equal((await state.read()).firstOpenedAt, night0.toISOString());
});

test('never before a completed whispered sleep session; only whispered sleep tracks count', async () => {
  assert.equal(isWhisperedSleepTrack({ kind: 'psalm-night' }), true);
  assert.equal(isWhisperedSleepTrack({ kind: 'psalm-night', journey: 'grief' }), true);
  assert.equal(isWhisperedSleepTrack({ kind: 'imagination-night' }), true);
  assert.equal(isWhisperedSleepTrack({ kind: 'made-for-you' }), true);
  assert.equal(isWhisperedSleepTrack({ kind: 'psalm-night', journey: 'back-to-sleep' }), false);
  assert.equal(isWhisperedSleepTrack({ kind: 'bible' }), false);
  assert.equal(isWhisperedSleepTrack({ kind: 'psalms' }), false);
  assert.equal(isWhisperedSleepTrack({ kind: 'stories' }), false);

  const store = memoryStore();
  const state = ratingState(store);
  const sheet = fakeSheet();
  await state.recordFirstOpen(night0);

  assert.equal(await askForRating({ state, sheet, age: 'adult' }, morning1), 'no-completed-session');
  assert.deepEqual(sheet.calls, []);
});

test('asks on next calm open after a completed whispered sleep session, then waits 90 days across restarts', async () => {
  const store = memoryStore();
  let state = ratingState(store);
  const sheet = fakeSheet();

  await state.recordFirstOpen(night0);
  await state.recordSleepSessionCompleted(later(night0, 30 * 60_000));

  assert.equal(await askForRating({ state, sheet, age: 'adult', smallHours: false }, morning1), 'asked');
  assert.deepEqual(sheet.calls, ['review']);

  // Simulate app restart reading the same persisted AsyncStorage record.
  state = ratingState(store);
  assert.equal(await askForRating({ state, sheet, age: 'adult' }, later(morning1, COOLDOWN_MS - 1)), 'cooldown');
  assert.deepEqual(sheet.calls, ['review']);

  // After 90 full days, eligible again.
  assert.equal(await askForRating({ state, sheet, age: 'adult' }, later(morning1, COOLDOWN_MS)), 'asked');
  assert.deepEqual(sheet.calls, ['review', 'review']);
});

test('never asks for under-18 (teen), under-13 (child), or unknown age', async () => {
  const store = memoryStore();
  const state = ratingState(store);
  const sheet = fakeSheet();
  await state.recordFirstOpen(night0);
  await state.recordSleepSessionCompleted(later(night0, 30 * 60_000));

  for (const age of ['child', 'teen', null] as const) {
    assert.equal(await askForRating({ state, sheet, age }, morning1), 'restricted-age');
  }
  assert.deepEqual(sheet.calls, []);
  assert.equal((await state.read()).lastAskedAt, undefined);
});

test('never asks during the small hours (3 AM)', async () => {
  const store = memoryStore();
  const state = ratingState(store);
  const sheet = fakeSheet();
  await state.recordFirstOpen(night0);
  await state.recordSleepSessionCompleted(later(night0, 30 * 60_000));

  assert.equal(await askForRating({ state, sheet, age: 'adult', smallHours: true }, morning1), 'small-hours');
  assert.deepEqual(sheet.calls, []);
  assert.equal((await state.read()).lastAskedAt, undefined);
});

test('fails silently when StoreReview.isAvailableAsync is false or throws, without burning the 90-day cooldown', async () => {
  const store = memoryStore();
  const state = ratingState(store);
  await state.recordFirstOpen(night0);
  await state.recordSleepSessionCompleted(later(night0, 30 * 60_000));

  const unavailable = fakeSheet({ available: false });
  assert.equal(await askForRating({ state, sheet: unavailable, age: 'adult' }, morning1), 'unavailable');
  assert.deepEqual(unavailable.calls, []);
  assert.equal((await state.read()).lastAskedAt, undefined);

  const throwing = fakeSheet({ availableThrows: true });
  assert.equal(await askForRating({ state, sheet: throwing, age: 'adult' }, morning1), 'failed');
  assert.deepEqual(throwing.calls, []);
  assert.equal((await state.read()).lastAskedAt, undefined);
});

test('a throwing requestReview or broken storage never throws, and a mid-sheet failure still respects the 90-day cooldown', async () => {
  const store = memoryStore();
  const state = ratingState(store);
  await state.recordFirstOpen(night0);
  await state.recordSleepSessionCompleted(later(night0, 30 * 60_000));

  const brokenSheet = fakeSheet({ requestThrows: true });
  assert.equal(await askForRating({ state, sheet: brokenSheet, age: 'adult' }, morning1), 'failed');
  assert.equal(await askForRating({ state, sheet: brokenSheet, age: 'adult' }, later(morning1, DAY_MS)), 'cooldown');
  assert.deepEqual(brokenSheet.calls, ['review']);

  const brokenStore: RatingStore = {
    getItem: async () => { throw new Error('disk full'); },
    setItem: async () => { throw new Error('disk full'); },
  };
  assert.equal(
    await askForRating({ state: ratingState(brokenStore), sheet: fakeSheet(), age: 'adult' }, morning1),
    'failed',
  );
});

test('parseRatingRecord recovers safely from null, corrupt JSON, or invalid fields', () => {
  assert.deepEqual(parseRatingRecord(null), { completedSleepSessions: 0 });
  assert.deepEqual(parseRatingRecord('{not json'), { completedSleepSessions: 0 });
  assert.deepEqual(
    parseRatingRecord(JSON.stringify({ completedSleepSessions: -3, firstOpenedAt: 'not-a-date', lastAskedAt: 123 })),
    { completedSleepSessions: 0 },
  );
});

test('wired to player completion and native tab open only, with no review-gating wording anywhere', () => {
  const playerHook = readFileSync(new URL('../src/player/usePlayer.ts', import.meta.url), 'utf8');
  assert.match(playerHook, /onFinish:\s*\(track\)\s*=>.*noteTrackFinished\(track\)/);

  const tabsLayout = readFileSync(new URL('../app/(tabs)/_layout.tsx', import.meta.url), 'utf8');
  assert.match(tabsLayout, /Platform\.OS === 'web'/);
  assert.match(tabsLayout, /askForRatingOnOpen\(rulesAge\(settings\)\)/);

  const wiredFiles = ['src/ratingPrompt.ts', 'src/askForRating.ts', 'app/(tabs)/_layout.tsx']
    .map(f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'))
    .join('\n');
  assert.doesNotMatch(wiredFiles, /enjoy(ing)? (the )?app|are you happy|rate us 5|5 stars/i);
});
