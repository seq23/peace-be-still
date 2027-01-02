// The app store's age range: a phone that cannot be asked is never adult, every failure changes nothing, and the
// answer only ever closes things. The library is a fake that answers "18 or older", as the real one does on iPhones
// before iOS 26 and on the web, so a missing system check shows up here as an adult.
import { beforeEach, test } from 'node:test';
import { strict as assert } from 'node:assert';

const Module = require('node:module');
const platform: { OS: string; Version: string | number } = { OS: 'ios', Version: '26.4' };
const calls: string[] = [];
const phone = { native: true, region: 'US', range: {} as unknown, access: 'SHARED' as string | null, eligible: null as boolean | null, fails: null as unknown };
const fail = () => { if (phone.fails) throw phone.fails; };
const stubs: Record<string, unknown> = {
  'react-native': { Platform: platform },
  'expo-modules-core': { requireOptionalNativeModule: () => (phone.native ? {} : null) },
  '../chat/HelpLine': { phoneRegion: () => phone.region },
  'expo-age-range': {
    requestAgeRangeAsync: async (options: { threshold1: number; threshold2: number }) => { calls.push(`range ${options.threshold1} ${options.threshold2}`); fail(); return phone.range; },
    requestAgeSignalsAccessAsync: async () => { calls.push('access'); fail(); return phone.access; },
    isEligibleForAgeFeaturesAsync: async () => { calls.push('eligible'); fail(); return phone.eligible; },
  },
};
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  if (request in stubs) return stubs[request];
  return load.call(this, request, ...rest);
};

const { askStore, bandOf, cardDue, mayAsk, quietCheckDue, storeName, withStoreAnswer } = require('../src/parent/storeAge') as typeof import('../src/parent/storeAge');
const { aiOpen, migrateSettings, rulesAge, initial } = require('../src/model') as typeof import('../src/model');

const NOW = new Date(2027, 0, 2, 20, 0);
const LATER = new Date(2027, 0, 3, 0, 5);
const adult = { ...initial, door: 'faith' as const, age: 'adult' as const };

beforeEach(() => {
  Object.assign(platform, { OS: 'ios', Version: '26.4' });
  Object.assign(phone, { native: true, region: 'US', range: { lowerBound: 18, upperBound: null }, access: 'SHARED', eligible: null, fails: null });
  calls.length = 0;
});

test('a range reads as the younger band it allows, and anything else is unknown', () => {
  const rows: [object | null, string][] = [
    [{ lowerBound: 18, upperBound: null }, 'adult'], [{ lowerBound: 25 }, 'adult'],
    [{ lowerBound: 16, upperBound: 17 }, 'teen'], [{ lowerBound: 13, upperBound: 15 }, 'teen'], [{ upperBound: 18 }, 'teen'],
    [{ lowerBound: 0, upperBound: 12 }, 'child'], [{ lowerBound: null, upperBound: 13 }, 'child'], [{ upperBound: 12 }, 'child'],
    [{}, 'unknown'], [{ lowerBound: null, upperBound: null }, 'unknown'], [null, 'unknown'], [{ upperBound: 99 }, 'unknown'],
  ];
  for (const [range, band] of rows) assert.equal(bandOf(range), band, JSON.stringify(range));
});

test('iOS 17 and 18, the web and a build without the library are unknown, and the library is never called', async () => {
  for (const [OS, Version, native] of [['ios', '17.5', true], ['ios', '18.6', true], ['web', 0, true], ['ios', '26.4', false], ['android', 35, false]] as const) {
    Object.assign(platform, { OS, Version });
    phone.native = native;
    assert.equal(await askStore(true), 'unknown', `${OS} ${Version} ${native}`);
    assert.equal(await mayAsk(), false);
    assert.equal(storeName(), null);
  }
  assert.deepEqual(calls, []);
});

test('an iPhone on iOS 26 asks for 13 and 18 and never for Google access', async () => {
  assert.equal(await askStore(true), 'adult');
  assert.deepEqual(calls, ['range 13 18']);
  assert.equal(storeName(), 'Apple');
});

test('only a refusal reads as declined; every other failure is unknown', async () => {
  phone.fails = Object.assign(new Error('no'), { code: 'ERR_AGE_RANGE_USER_DECLINED' });
  assert.equal(await askStore(false), 'declined');
  for (const code of ['ERR_AGE_RANGE_NOT_AVAILABLE', 'ERR_AGE_RANGE_TASK_CANCELLED', undefined]) {
    phone.fails = Object.assign(new Error('down'), { code });
    assert.equal(await askStore(false), 'unknown', code);
  }
});

test('Google: her tap asks for access first; a later check only reads', async () => {
  Object.assign(platform, { OS: 'android', Version: 35 });
  phone.range = { lowerBound: 13, upperBound: 15 };
  assert.equal(await askStore(true), 'teen');
  assert.deepEqual(calls.splice(0), ['access', 'range 13 18']);
  assert.equal(await askStore(false), 'teen');
  assert.deepEqual(calls.splice(0), ['range 13 18']);
  phone.access = 'NOT_SHARED';
  assert.equal(await askStore(true), 'declined');
  phone.access = 'VERIFICATION_REQUIRED';
  assert.equal(await askStore(true), 'verify');
  assert.deepEqual(calls, ['access', 'access']);
  assert.equal(storeName(), 'Google');
});

test('it asks US phones and phones where the store says it must, and no others', async () => {
  assert.equal(await mayAsk(), true);
  phone.region = 'KR';
  for (const [eligible, may] of [[null, false], [false, false], [true, true]] as const) {
    phone.eligible = eligible;
    assert.equal(await mayAsk(), may, String(eligible));
  }
  phone.fails = new Error('down');
  assert.equal(await mayAsk(), false);
});

test('a teen answer beats a typed adult year, says so once, and an adult answer later lifts it', () => {
  const teen = withStoreAnswer(adult, 'teen', NOW);
  assert.equal(rulesAge(teen), 'teen');
  assert.equal(teen.age, 'adult');
  assert.equal(teen.storeNotice, 'teen');
  const closed = { ...teen, storeNotice: undefined };
  assert.equal(withStoreAnswer(closed, 'teen', LATER).storeNotice, undefined);
  const grown = withStoreAnswer(teen, 'adult', LATER);
  assert.equal(rulesAge(grown), 'adult');
  assert.equal(grown.storeAge, undefined);
  assert.equal(grown.storeNotice, undefined);
});

test('an under 13 answer closes chat, and declined or unknown never lift it', () => {
  const child = withStoreAnswer(adult, 'child', NOW);
  assert.equal(aiOpen(child), false);
  assert.equal(child.storeNotice, 'child');
  for (const answer of ['declined', 'unknown', 'verify'] as const) assert.equal(rulesAge(withStoreAnswer(child, answer, LATER)), 'child', answer);
});

test('a store adult erases nothing she said and nothing a parent set, and raises no typed year', () => {
  assert.equal(rulesAge(withStoreAnswer({ ...adult, saidTeen: true }, 'adult', NOW)), 'teen');
  assert.equal(rulesAge(withStoreAnswer({ ...adult, saidChild: true }, 'adult', NOW)), 'child');
  assert.equal(rulesAge(withStoreAnswer({ ...adult, parentAge: 'child' }, 'adult', NOW)), 'child');
  assert.equal(rulesAge(withStoreAnswer({ ...initial, age: 'child' }, 'adult', NOW)), 'child');
});

test('the card is for someone who has not answered, once a day, and Google alone is checked again unprompted', () => {
  assert.equal(cardDue(adult, NOW), true);
  assert.equal(cardDue(initial, NOW), false, 'no birth year yet: the first run asks');
  const failed = withStoreAnswer(adult, 'unknown', NOW);
  assert.equal(cardDue(failed, NOW), false);
  assert.equal(cardDue(failed, LATER), true, 'after midnight it may be asked again');
  for (const answer of ['adult', 'teen', 'child', 'declined', 'verify'] as const) {
    const answered = withStoreAnswer(adult, answer, NOW);
    assert.equal(cardDue(answered, LATER), false, answer);
    assert.equal(quietCheckDue(answered, LATER), false, 'iPhone: never unprompted');
    platform.OS = 'android';
    assert.equal(quietCheckDue(answered, NOW), false);
    assert.equal(quietCheckDue(answered, LATER), true, answer);
    platform.OS = 'ios';
  }
});

test('Google verification shows its card once', () => {
  const first = withStoreAnswer(adult, 'verify', NOW);
  assert.equal(first.storeNotice, 'verify');
  assert.equal(withStoreAnswer({ ...first, storeNotice: undefined }, 'verify', LATER).storeNotice, undefined);
});

test('the saved record keeps the store fields, and drops anything else in them', () => {
  const saved = withStoreAnswer(adult, 'teen', NOW);
  const read = migrateSettings(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual([read.storeAge, read.storeAsk, read.storeChecked, read.storeNotice], ['teen', 'answered', saved.storeChecked, 'teen']);
  const junk = migrateSettings({ ...adult, storeAge: 'adult', storeAsk: 'yes', storeChecked: 5, storeNotice: 'x' });
  assert.deepEqual([junk.storeAge, junk.storeAsk, junk.storeChecked, junk.storeNotice], [undefined, undefined, undefined, undefined]);
});
