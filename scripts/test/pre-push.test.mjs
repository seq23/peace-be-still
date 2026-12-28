// .githooks/pre-push through real `git push` runs: what it lets through, what it refuses, and that a check it
// cannot make is a refusal. ~/bin/heavy is stood in by a script that records its arguments and exits FAKE_EXIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hook = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '.githooks', 'pre-push');

function put(path, text, mode) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  if (mode) chmodSync(path, mode);
}

// A clone with the hook on, a bare remote holding main, and a fake HOME for ~/bin/heavy.
function repo(t) {
  const root = mkdtempSync(join(tmpdir(), 'prepush-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const work = join(root, 'work');
  const home = join(root, 'home');
  const called = join(root, 'heavy-called');
  const env = { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', FAKE_CALLED: called };
  const git = (...args) => execFileSync('git', args, { cwd: work, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  put(join(home, 'bin', 'heavy'), '#!/bin/sh\necho "$@" >> "$FAKE_CALLED"\nexit "${FAKE_EXIT:-0}"\n', 0o755);
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', join(root, 'remote.git')], { env });
  execFileSync('git', ['init', '-q', '-b', 'main', work], { env });
  git('config', 'user.name', 'test');
  git('config', 'user.email', 'test@example.invalid');
  git('remote', 'add', 'origin', join(root, 'remote.git'));
  put(join(work, '.gitignore'), 'node_modules\n');
  put(join(work, 'worker', 'src', 'index.ts'), 'export const a = 1;\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  git('push', '-q', 'origin', 'main');
  put(join(work, 'worker', 'node_modules', '.bin', 'tsc'), '#!/bin/sh\n', 0o755);
  mkdirSync(join(work, '.git', 'test-hooks'));
  copyFileSync(hook, join(work, '.git', 'test-hooks', 'pre-push'));
  chmodSync(join(work, '.git', 'test-hooks', 'pre-push'), 0o755);
  git('config', 'core.hooksPath', join(work, '.git', 'test-hooks'));
  git('checkout', '-qb', 'job');
  const commit = (path) => {
    put(join(work, path), `export const b = ${Math.random()};\n`);
    git('add', '-A');
    git('commit', '-qm', path);
  };
  const push = (spec = 'HEAD:refs/heads/job', extra = {}) =>
    spawnSync('git', ['push', 'origin', spec], { cwd: work, env: { ...env, ...extra }, encoding: 'utf8' });
  const arrived = (ref = 'job') =>
    spawnSync('git', ['--git-dir', join(root, 'remote.git'), 'rev-parse', '-q', '--verify', `refs/heads/${ref}`], { env }).status === 0;
  const heavyCalls = () => (existsSync(called) ? readFileSync(called, 'utf8').trim().split('\n') : []);
  return { work, git, commit, push, arrived, heavyCalls };
}

for (const path of ['worker/src/index.ts', 'worker/test/x.test.ts', 'app/src/chat/contract.ts']) {
  test(`a push that changes ${path} runs the typecheck, and a passing one goes through`, (t) => {
    const r = repo(t);
    r.commit(path);
    const out = r.push();
    assert.equal(out.status, 0, out.stderr);
    assert.deepEqual(r.heavyCalls(), ['npm --prefix worker run typecheck']);
    assert.ok(r.arrived());
  });
}

test('a failing typecheck, or one that never got a turn, pushes nothing', (t) => {
  for (const code of ['2', '75']) {
    const r = repo(t);
    r.commit('worker/src/index.ts');
    const out = r.push('HEAD:refs/heads/job', { FAKE_EXIT: code });
    assert.notEqual(out.status, 0);
    assert.match(out.stderr, new RegExp(`NAMED STOP PREPUSH_TYPECHECK.*exit ${code}`));
    assert.ok(!r.arrived());
  }
});

test('a push that changes neither folder is not typechecked', (t) => {
  const r = repo(t);
  r.commit('site/content/home.mjs');
  assert.equal(r.push().status, 0);
  assert.deepEqual(r.heavyCalls(), []);
  assert.ok(r.arrived());
});

test('it refuses what it cannot check', (t) => {
  const refused = (r, code, spec) => {
    const out = r.push(spec);
    assert.notEqual(out.status, 0, code);
    assert.match(out.stderr, new RegExp(`NAMED STOP ${code}`));
    assert.deepEqual(r.heavyCalls(), [], code);
    assert.ok(!r.arrived(), code);
  };

  const elsewhere = repo(t);
  elsewhere.commit('worker/src/index.ts');
  elsewhere.git('checkout', '-q', 'main');
  refused(elsewhere, 'PREPUSH_NOT_CHECKED_OUT', 'job:refs/heads/job');

  const dirty = repo(t);
  dirty.commit('worker/src/index.ts');
  put(join(dirty.work, 'worker', 'src', 'left-over.ts'), 'export const c = 1;\n');
  refused(dirty, 'PREPUSH_UNCOMMITTED');

  const bare = repo(t);
  bare.commit('worker/src/index.ts');
  rmSync(join(bare.work, 'worker', 'node_modules'), { recursive: true });
  refused(bare, 'PREPUSH_NO_TSC');

  const blind = repo(t);
  blind.commit('worker/src/index.ts');
  blind.git('update-ref', '-d', 'refs/remotes/origin/main');
  refused(blind, 'PREPUSH_UNREAD');
});

test("land's own revert branch and a deleted branch are let through unchecked", (t) => {
  const r = repo(t);
  r.commit('worker/src/index.ts');
  assert.equal(r.push('HEAD:refs/heads/land-batch-revert-1', { FAKE_EXIT: '2' }).status, 0);
  assert.equal(r.push(':refs/heads/land-batch-revert-1', { FAKE_EXIT: '2' }).status, 0);
  assert.deepEqual(r.heavyCalls(), []);
});
