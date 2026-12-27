// Every mutation patch still applies to this checkout. A patch breaks the app for one check (docs/device-gate.md); when
// the code under it moves, the gate stops with GATE_MUTATION_STALE, but only on a mutation run, which is rare. This
// finds the stale patch on the pull request that made it stale.
// Run: app/node_modules/.bin/tsx --test scripts/device-gate/test/*.test.ts (ci.yml device-gate-harness).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..', '..');
const dir = join(root, 'scripts', 'device-gate', 'mutations');
const patches = readdirSync(dir).filter(n => n.endsWith('.patch')).sort();

test('there are mutation patches to check', () => {
  assert.ok(patches.length > 0, `no .patch file in ${dir}`);
});

for (const name of patches) test(`mutation patch ${name} still applies`, () => {
  // The same command the gate runs (seq23/device-gate gate.yml), from the repo root, changing nothing.
  const r = spawnSync('git', ['apply', '--check', join(dir, name)], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, `${name} no longer applies; re-cut it against the code it breaks.\n${r.stderr || r.error}`);
});
