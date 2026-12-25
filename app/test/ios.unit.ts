// The App Store build workflow: what it may do with the signing and App Store Connect keys, and what it never does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { iosStoreKeyStop } from '../app.config';

const yml = readFileSync(new URL('../../.github/workflows/ios-store-build.yml', import.meta.url), 'utf8');
const steps = yml.split(/\n      - /).slice(1);
const name = (st: string) => st.match(/name: (.+)/)?.[1] ?? st.split('\n')[0];
const using = (secret: string) => steps.filter(st => st.includes(`secrets.${secret}`)).map(name);
const BUILD = 'Build the .ipa (eas build --local)';
const SIGNING = 'Signing profiles (App Store Connect key, removed after)';
const step = (wanted: string) => steps.find(st => name(st) === wanted)!;
const jobEnv = yml.split(/\n    steps:\n/)[0].split(/\n    env:\n/)[1] ?? '';
/** The environment GitHub gives a step: the job's env and the step's own, each secret or variable replaced by `value(its name)`. */
const stepEnv = (wanted: string, value: (name: string) => string) => Object.fromEntries(
  [...jobEnv.matchAll(/^ {6}(\w+): (.+)$/gm), ...(step(wanted).match(/\n {8}env:\n((?: {10}.+\n)+)/)?.[1] ?? '').matchAll(/^ {10}(\w+): (.+)$/gm)]
    .map(([, k, v]) => [k, v.replace(/\$\{\{ (?:secrets|vars)\.(\w+) \}\}/g, (_, n) => value(n)).replace(/^'(.*)'$/, '$1')]));
const stepScript = (wanted: string) => {
  const [, block, line] = step(wanted).match(/\n {8}run: (?:\|\n((?: {10}.*(?:\n|$))+)|(.+))/)!;
  return block ? block.replace(/^ {10}/gm, '') : line;
};
const KEY_MARK = 'FAKE-ASC-KEY-7f3a';
/** Runs a step's script the way the runner does (bash -e), with `npx` swapped for a recorder. */
function runStep(wanted: string, temp: string, npxExit = 0) {
  const bin = mkdtempSync(join(tmpdir(), 'bin-'));
  writeFileSync(join(bin, 'npx'), `#!/bin/sh
env > "${temp}/npx.env"
printf '%s ' "$@" > "${temp}/npx.args"
if [ -n "$EXPO_ASC_API_KEY_PATH" ]; then cat "$EXPO_ASC_API_KEY_PATH" > "${temp}/npx.key"; fi
grep -rl ${KEY_MARK} "${temp}" --exclude='npx.*' > "${temp}/npx.found" || true
exit ${npxExit}
`, { mode: 0o755 });
  const env = { PATH: `${bin}:${process.env.PATH}`, RUNNER_TEMP: temp, ...stepEnv(wanted, n => n === 'ASC_API_KEY_P8' ? KEY_MARK : `value-of-${n}`) };
  return spawnSync('bash', ['-e', '-c', stepScript(wanted)], { env: env as unknown as NodeJS.ProcessEnv, encoding: 'utf8' });
}
const seen = (temp: string, file: string) => readFileSync(join(temp, file), 'utf8');

test('the signing step hands the key to eas-cli as a file only, builds nothing, and removes it whether eas-cli passes or fails', () => {
  for (const exit of [0, 1]) {
    const temp = mkdtempSync(join(tmpdir(), 'runner-'));
    const run = runStep(SIGNING, temp, exit);
    // A refusal goes on to the helper that links a new part's certificate; a tool that still fails stops the run.
    assert.equal(run.status !== 0, exit !== 0, run.stderr);
    assert.equal(seen(temp, 'npx.key'), KEY_MARK);
    assert.match(seen(temp, 'npx.args').trim(), /^--yes eas-cli@27\.11\.0 build --platform ios --profile production --local( --non-interactive)?$/);
    if (exit === 0) assert.match(seen(temp, 'npx.args'), / --non-interactive/);
    const env = seen(temp, 'npx.env');
    assert.doesNotMatch(env, new RegExp(KEY_MARK));
    assert.match(env, /^EAS_LOCAL_BUILD_PLUGIN_PATH=\/usr\/bin\/true$/m);
    assert.match(env, /^EXPO_NO_CAPABILITY_SYNC=1$/m);
    assert.match(env, /^EXPO_APPLE_TEAM_ID=value-of-APPLE_TEAM_ID$/m);
    assert.equal(existsSync(join(temp, 'signing-key.p8')), false, `key file left behind after exit ${exit}`);
  }
});

test('the App Store Connect key is never in the build step\'s environment, and no key file is there while it runs', () => {
  const temp = mkdtempSync(join(tmpdir(), 'runner-'));
  assert.equal(runStep(SIGNING, temp).status, 0);
  const run = runStep(BUILD, temp);
  assert.equal(run.status, 0, run.stderr);
  const env = seen(temp, 'npx.env');
  assert.doesNotMatch(env, new RegExp(`${KEY_MARK}|value-of-ASC_|^EXPO_ASC_|^ASC_`, 'm'));
  assert.equal(seen(temp, 'npx.found'), '', 'a file holding the key was present during the build');
  assert.doesNotMatch(step(BUILD), /ASC|asc-key|signing-key|\.p8/);
  // Nothing carries a value from one step's environment into another's.
  assert.doesNotMatch(yml, /GITHUB_ENV|GITHUB_OUTPUT|GITHUB_PATH/);
});

test('a missing Apple team ID or App Store Connect key stops the run by name, before anything is built', () => {
  const check = (missing: string) => spawnSync('bash', ['-e', '-c', stepScript('Secrets present')], {
    env: { PATH: process.env.PATH, ...stepEnv('Secrets present', n => n === missing ? '' : n.startsWith('REVENUECAT') ? 'appl_12345678' : 'set') } as unknown as NodeJS.ProcessEnv,
    encoding: 'utf8',
  });
  assert.equal(check('').status, 0);
  for (const [missing, stop] of [['APPLE_TEAM_ID', 'APPLE_TEAM_ID_MISSING'], ['ASC_API_KEY_P8', 'ASC_API_KEY_MISSING']]) {
    const run = check(missing);
    assert.equal(run.status, 3, missing);
    assert.match(run.stdout, new RegExp(`NAMED STOP ${stop}`));
  }
});

test('the iOS workflow is manual only, one at a time, time-boxed, never uploads the .ipa, and always deletes the key file', () => {
  assert.match(yml, /^on:\n  workflow_dispatch:\n\n/m);
  assert.doesNotMatch(yml, /^\s+(?:push|pull_request|schedule):/m);
  assert.match(yml, /^concurrency:\n  #[^\n]*\n  group: ios-store-build\n  cancel-in-progress: false/m);
  assert.match(yml, /timeout-minutes: \d+/);
  assert.doesNotMatch(yml, /upload-artifact|actions\/cache@/);
  assert.match(yml, /if: always\(\)\n\s+working-directory: \.\n\s+run: rm -rf app\/asc-key\.p8 "\$RUNNER_TEMP\/signing-key\.p8" /);
  assert.doesNotMatch(jobEnv, /secrets\./);
});

test('each secret reaches only the steps that need it: the App Store Connect key for the profiles and the upload, never the build', () => {
  assert.deepEqual(using('EXPO_TOKEN'), ['Secrets present', SIGNING, BUILD, 'Upload to App Store Connect (eas submit; TestFlight only, no review)']);
  assert.deepEqual(using('ASC_API_KEY_P8'), ['Secrets present', SIGNING, 'App Store Connect key file']);
  assert.deepEqual(using('REVENUECAT_PBS_IOS_PUBLIC_KEY'), ['Secrets present', 'Release gate (RevenueCat App Store key, updater channel)', SIGNING, BUILD]);
  const order = steps.map(name);
  assert.equal(order.indexOf('App Store Connect key file'), order.indexOf('Upload to App Store Connect (eas submit; TestFlight only, no review)') - 1);
  assert.ok(order.indexOf('App Store Connect key file') > order.indexOf('Check the .ipa (bundle id, version, signed for the App Store)'));
  assert.ok(order.indexOf('Release gate (RevenueCat App Store key, updater channel)') < order.indexOf(SIGNING));
  assert.equal(order.indexOf(SIGNING), order.indexOf(BUILD) - 1);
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

// The widget's signing (25 Dec 2026: the first 1.0.4 build stopped, "Credentials are not set up"). The helper answers two
// questions and no other, never prints the tool's own output (public repo), and is only the fallback of the plain check.
test('the signing helper answers only the two known questions and stops on any other', () => {
  const helper = new URL('../../scripts/deploy/link-signing.exp', import.meta.url).pathname;
  const run = (...questions: string[]) => {
    const ask = `for q in "$@"; do printf '%s > (Y/n)' "$q"; IFS= read -rsn1 a; printf '\\n'; [ "$a" = y ] || exit 9; done`;
    return spawnSync('expect', [helper, 'bash', '-c', ask, 'ask', ...questions], { encoding: 'utf8', env: { ...process.env, LINK_SIGNING_TIMEOUT: '20' } });
  };
  const src = readFileSync(helper, 'utf8');
  assert.match(src, /^log_user 0$/m);
  assert.match(yml, /--local --non-interactive \|\| \{\n\s+expect \.\.\/scripts\/deploy\/link-signing\.exp /);
  if (spawnSync('expect', ['-v']).status !== 0) return; // the runs below need expect (on every Mac runner)
  const reuse = 'Reuse this distribution certificate? Cert ID: 1, Team ID: 2', profile = 'Generate a new Apple Provisioning Profile?';
  const ok = run(reuse, profile);
  assert.equal(ok.status, 0, ok.stdout);
  assert.doesNotMatch(ok.stdout, /Cert ID|Team ID/);
  const other = run(reuse, 'Generate a new Apple Distribution Certificate?');
  assert.equal(other.status, 3);
  assert.match(other.stdout, /NAMED STOP SIGNING_UNKNOWN_QUESTION/);
});
