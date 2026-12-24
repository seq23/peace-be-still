// Over-the-air fixes (EAS Update): what reaches phones, and what may never go out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import config, { otaKeyStop } from '../app.config';

const ok = { PBS_OTA_UPDATE: '1', REVENUECAT_PBS_IOS_PUBLIC_KEY: 'appl_AbCdEf123456', REVENUECAT_PBS_ANDROID_PUBLIC_KEY: 'goog_AbCdEf123456' };

test('an update stops without both store purchase keys, with a wrong key, or on the test store; passes with both', () => {
  assert.equal(otaKeyStop(ok), null);
  assert.match(otaKeyStop({ ...ok, REVENUECAT_PBS_IOS_PUBLIC_KEY: undefined })!, /^REVENUECAT_PBS_IOS_KEY_MISSING_FOR_OTA/);
  assert.match(otaKeyStop({ ...ok, REVENUECAT_PBS_ANDROID_PUBLIC_KEY: undefined })!, /^REVENUECAT_PBS_ANDROID_KEY_MISSING_FOR_OTA/);
  assert.match(otaKeyStop({ ...ok, REVENUECAT_PBS_IOS_PUBLIC_KEY: 'goog_AbCdEf123456' })!, /^REVENUECAT_PBS_IOS_KEY_MISSING_FOR_OTA/);
  assert.match(otaKeyStop({ ...ok, REVENUECAT_PBS_ANDROID_PUBLIC_KEY: 'appl_AbCdEf123456' })!, /^REVENUECAT_PBS_ANDROID_KEY_MISSING_FOR_OTA/);
  assert.match(otaKeyStop({ ...ok, REVENUECAT_PBS_TEST_STORE: '1' })!, /^REVENUECAT_TEST_STORE_IN_OTA/);
  // Only an update is held to this: a local run or a store build is judged by its own checks.
  assert.equal(otaKeyStop({}), null);
  assert.equal(otaKeyStop({ ...ok, PBS_OTA_UPDATE: undefined, REVENUECAT_PBS_IOS_PUBLIC_KEY: undefined }), null);
});

test('a store build carries the updater on the production channel, and an update only reaches its own app version', () => {
  const projectId = (config.extra as { eas: { projectId: string } }).eas.projectId;
  assert.equal(config.updates?.url, `https://u.expo.dev/${projectId}`);
  assert.equal(config.updates?.checkAutomatically, 'ON_LOAD');
  assert.deepEqual(config.runtimeVersion, { policy: 'appVersion' });
  assert.ok(config.plugins?.some(p => (Array.isArray(p) ? p[0] : p) === 'expo-updates'));
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(pkg.dependencies['expo-updates'], 'expo-updates is a dependency');
  const eas = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));
  for (const p of ['production', 'internal']) assert.equal(eas.build[p].channel, 'production', p);
  assert.notEqual(eas.build.preview.channel, 'production');
});

test('the update script sends only landed main code, says what it fixes, and holds the bundle to the key check', () => {
  const s = readFileSync(new URL('../../scripts/ota-update.sh', import.meta.url), 'utf8');
  assert.match(s, /set -euo pipefail/);
  assert.match(s, /OTA_MESSAGE_MISSING/);
  assert.match(s, /OTA_DIRTY_TREE/);
  assert.match(s, /git rev-parse HEAD\)" = "\$\(git rev-parse origin\/main\)/);
  assert.match(s, /^export PBS_OTA_UPDATE=1$/m);
  assert.match(s, /^unset REVENUECAT_PBS_TEST_STORE$/m);
  assert.match(s, /update --channel production /);
  // The key check runs before eas reads the config, so the flag is exported before the update line.
  assert.ok(s.indexOf('export PBS_OTA_UPDATE=1') < s.indexOf('update --channel production'));
});

test('a hotfix goes out only from the store commit, pushed, with files under app/src exactly as they landed on main', () => {
  const script = fileURLToPath(new URL('../../scripts/ota-update.sh', import.meta.url));
  const root = mkdtempSync(join(tmpdir(), 'pbs-ota-'));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('OTA_'))) as NodeJS.ProcessEnv;
  const run = (cwd: string, ...args: string[]) => {
    const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd, env, encoding: 'utf8' });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const tree = join(root, 'tree');
  run(root, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  run(root, 'clone', '-q', join(root, 'origin.git'), tree);
  run(tree, 'checkout', '-q', '-B', 'main');
  const commit = (files: Record<string, string>) => {
    for (const [name, text] of Object.entries(files)) { mkdirSync(dirname(join(tree, name)), { recursive: true }); writeFileSync(join(tree, name), text); }
    run(tree, 'add', '-A'); run(tree, 'commit', '-q', '-m', 'x');
    return run(tree, 'rev-parse', 'HEAD');
  };
  const store = commit({ 'app/src/a.ts': 'old', 'app/src/b.ts': 'old', 'app/package.json': 'old' });
  commit({ 'app/src/a.ts': 'fixed', 'app/src/b.ts': 'unreleased', 'app/package.json': 'new' });
  run(tree, 'push', '-q', 'origin', 'main');
  const check = (hotfix = true) => {
    const r = spawnSync('bash', [script, 'why'], { cwd: root, encoding: 'utf8', env: { ...env, EXPO_TOKEN: 'x', OTA_TREE: tree, OTA_CHECK_ONLY: '1', ...(hotfix ? { OTA_STORE_COMMIT: store } : {}) } });
    return r.status === 0 ? r.stdout : r.stderr;
  };
  const branch = (name: string, files: Record<string, string>, push = true) => {
    run(tree, 'checkout', '-q', '-b', name, store);
    if (Object.keys(files).length) commit(files);
    if (push) run(tree, 'push', '-q', 'origin', name);
  };
  assert.match(check(false), /checks passed; nothing sent/);
  assert.match(check(), /OTA_HOTFIX_BASE/); // all of main is not a hotfix
  branch('empty', {});
  assert.match(check(), /OTA_HOTFIX_EMPTY/);
  branch('unpushed', { 'app/src/a.ts': 'fixed' }, false);
  assert.match(check(), /OTA_NOT_PUSHED/);
  run(tree, 'push', '-q', 'origin', 'unpushed');
  assert.match(check(), /app\/src\/a\.ts[^]*checks passed; nothing sent/);
  assert.match(check(false), /OTA_NOT_MAIN/);
  branch('never-landed', { 'app/src/a.ts': 'my own words' });
  assert.match(check(), /OTA_NOT_LANDED: app\/src\/a\.ts/);
  branch('native', { 'app/package.json': 'new' });
  assert.match(check(), /OTA_HOTFIX_SCOPE: app\/package\.json/);
  writeFileSync(join(tree, 'app/src/a.ts'), 'edited, not saved');
  assert.match(check(), /OTA_DIRTY_TREE/);
});
