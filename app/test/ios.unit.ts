// The App Store build workflow: what it may do with the signing and App Store Connect keys, and what it never does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { iosStoreKeyStop } from '../app.config';

const yml = readFileSync(new URL('../../.github/workflows/ios-store-build.yml', import.meta.url), 'utf8');
const steps = yml.split(/\n      - /).slice(1);
const name = (st: string) => st.match(/name: (.+)/)?.[1] ?? st.split('\n')[0];
const using = (secret: string) => steps.filter(st => st.includes(`secrets.${secret}`)).map(name);

test('the iOS workflow is manual only, one at a time, time-boxed, never uploads the .ipa, and always deletes the key file', () => {
  assert.match(yml, /^on:\n  workflow_dispatch:\n\n/m);
  assert.doesNotMatch(yml, /^\s+(?:push|pull_request|schedule):/m);
  assert.match(yml, /^concurrency:\n  #[^\n]*\n  group: ios-store-build\n  cancel-in-progress: false/m);
  assert.match(yml, /timeout-minutes: \d+/);
  assert.doesNotMatch(yml, /upload-artifact|actions\/cache@/);
  assert.match(yml, /if: always\(\)\n\s+working-directory: \.\n\s+run: rm -rf app\/asc-key\.p8 /);
  const jobEnv = yml.split(/\n    steps:\n/)[0].split(/\n    env:\n/)[1] ?? '';
  assert.doesNotMatch(jobEnv, /secrets\./);
});

test('each secret reaches only the steps that need it, and the App Store Connect key only after the build and check', () => {
  assert.deepEqual(using('EXPO_TOKEN'), ['Secrets present', 'Build the .ipa (eas build --local)', 'Upload to App Store Connect (eas submit; TestFlight only, no review)']);
  assert.deepEqual(using('ASC_API_KEY_P8'), ['Secrets present', 'App Store Connect key file']);
  assert.deepEqual(using('REVENUECAT_PBS_IOS_PUBLIC_KEY'), ['Secrets present', 'Release gate (RevenueCat App Store key, updater channel)', 'Build the .ipa (eas build --local)']);
  const order = steps.map(name);
  assert.equal(order.indexOf('App Store Connect key file'), order.indexOf('Upload to App Store Connect (eas submit; TestFlight only, no review)') - 1);
  assert.ok(order.indexOf('App Store Connect key file') > order.indexOf('Check the .ipa (bundle id, version, signed for the App Store)'));
  assert.ok(order.indexOf('Release gate (RevenueCat App Store key, updater channel)') < order.indexOf('Build the .ipa (eas build --local)'));
});

test('the iOS workflow uploads to TestFlight only: it never creates a store version or asks for App Review', () => {
  assert.match(yml, /--profile production --local --non-interactive/);
  assert.match(yml, /submit --platform ios --profile production --path /);
  assert.doesNotMatch(yml, /appStoreVersionSubmissions|reviewSubmissions|appStoreVersions|--auto-submit|submit-for-review/i);
  assert.match(yml, /NAMED STOP REVENUECAT_PBS_IOS_KEY_MISSING/);
  assert.match(yml, /NAMED STOP IPA_VERSION/);
});

const IOS_KEY = 'appl_AbCdEfGh12345678';
const iosBuild = (over: Record<string, string | undefined>) => ({ EAS_BUILD_PLATFORM: 'ios', EAS_BUILD_PROFILE: 'production', REVENUECAT_PBS_IOS_PUBLIC_KEY: IOS_KEY, ...over });

test('an App Store build stops without RevenueCat\'s App Store key, with a wrong key, or on the test store; passes with an appl_ key', () => {
  for (const profile of ['production', 'internal']) {
    assert.equal(iosStoreKeyStop(iosBuild({ EAS_BUILD_PROFILE: profile })), null, profile);
    assert.match(iosStoreKeyStop(iosBuild({ EAS_BUILD_PROFILE: profile, REVENUECAT_PBS_IOS_PUBLIC_KEY: undefined }))!, /^REVENUECAT_PBS_IOS_KEY_MISSING/);
    for (const wrong of ['', 'goog_AbCdEfGh12345678', 'test_AbCdEfGh12345678', 'appl_', 'sk_AbCdEfGh12345678'])
      assert.match(iosStoreKeyStop(iosBuild({ EAS_BUILD_PROFILE: profile, REVENUECAT_PBS_IOS_PUBLIC_KEY: wrong }))!, /^REVENUECAT_PBS_IOS_KEY_MISSING/, wrong);
    // The test store is refused even with a good App Store key beside it (the test key would be the one embedded).
    assert.match(iosStoreKeyStop(iosBuild({ EAS_BUILD_PROFILE: profile, REVENUECAT_PBS_TEST_STORE: '1', REVENUECAT_PBS_TEST_PUBLIC_KEY: 'test_AbCdEfGh12345678' }))!, /^REVENUECAT_TEST_STORE_IN_APP_STORE_BUILD/);
  }
  // Not an App Store build: Android, a dev or preview build, the device gate's own Simulator build (no EAS env), the tests.
  assert.equal(iosStoreKeyStop(iosBuild({ EAS_BUILD_PLATFORM: 'android', REVENUECAT_PBS_IOS_PUBLIC_KEY: undefined })), null);
  assert.equal(iosStoreKeyStop(iosBuild({ EAS_BUILD_PROFILE: 'development', REVENUECAT_PBS_TEST_STORE: '1' })), null);
  assert.equal(iosStoreKeyStop({ REVENUECAT_PBS_TEST_STORE: '1' }), null);
});

test('the app config itself refuses an App Store build on the test store or without the appl_ key, and builds with it', () => {
  // The real config-time path: loading app.config.ts the way `expo config` / `eas build` does, in a clean process.
  const load = (env: Record<string, string | undefined>) => spawnSync(process.execPath, ['--import', 'tsx', '-e', 'import("./app.config.ts").then(m => console.log("KEY " + (m.default.default ?? m.default).extra.revenueCatIosKey))'],
    { cwd: new URL('..', import.meta.url), encoding: 'utf8', env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env } as unknown as NodeJS.ProcessEnv });
  const test1 = load(iosBuild({ REVENUECAT_PBS_TEST_STORE: '1', REVENUECAT_PBS_TEST_PUBLIC_KEY: 'test_AbCdEfGh12345678' }));
  assert.notEqual(test1.status, 0);
  assert.match(test1.stderr, /REVENUECAT_TEST_STORE_IN_APP_STORE_BUILD/);
  assert.doesNotMatch(test1.stdout, /KEY test_/);
  const missing = load(iosBuild({ REVENUECAT_PBS_IOS_PUBLIC_KEY: undefined }));
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /REVENUECAT_PBS_IOS_KEY_MISSING/);
  const ok = load(iosBuild({}));
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, new RegExp(`^KEY ${IOS_KEY}$`, 'm'));
});
