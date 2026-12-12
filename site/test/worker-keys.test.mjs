// Every key the chat Worker reads is put or checked by scripts/worker-secrets.sh, so a renamed or new key can't
// ship unset. 28-29 Nov 2026: #150 moved the free lane to PBS_FREE_GEMINI_API_KEY, no deploy put it, and free
// chat told everyone it was resting. The release itself refuses production without the free-lane key
// (worker/src/staging.mjs PRODUCTION_REQUIRED_SECRETS, scripts/test/release.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const envTs = readFileSync(new URL('worker/src/env.ts', root), 'utf8');
const deploy = readFileSync(new URL('scripts/worker-secrets.sh', root), 'utf8');

// Keys set by hand on purpose, with why. Anything else must be in the secrets script.
const BY_HAND = {
  CHAT_TOKEN_SECRET_PREVIOUS: 'only during a token-secret rotation (docs/OPERATIONS.md)',
  CHAT_ADMIN_TOKEN: 'optional operator token; its routes refuse without it',
  CHAT_TEST_KEY: 'optional; our own test runs only (vault PBS_CHAT_TEST_KEY, docs/OPERATIONS.md); unset, every request counts as a normal user',
};

export const keysIn = src => [...src.matchAll(/^\s*([A-Z][A-Z0-9_]*(?:_KEY|_TOKEN|_SECRET|_KEY_ID))\??:\s*string/gm)].map(m => m[1]);
export const deployHandles = (sh, name) => new RegExp(`secret put ${name}\\b|\\b(for name in [^;\\n]*\\b${name}\\b)`).test(sh);

test('the Worker reads at least the keys we know of (the scan is not empty)', () => {
  const keys = keysIn(envTs);
  assert.ok(keys.length >= 8, `only ${keys.length} keys found in worker/src/env.ts`);
  assert.ok(keys.includes('PBS_FREE_GEMINI_API_KEY'));
});

test('every Worker key is put or checked by the secrets script, or named as set by hand', () => {
  const missing = keysIn(envTs).filter(k => !BY_HAND[k] && !deployHandles(deploy, k));
  assert.deepEqual(missing, [], `worker-secrets.sh never puts or checks: ${missing.join(', ')}`);
});

test('the check fails on a key the secrets script forgets', () => {
  const without = deploy.replace(/PBS_FREE_GEMINI_API_KEY/g, 'X');
  assert.equal(deployHandles(without, 'PBS_FREE_GEMINI_API_KEY'), false);
});

test('the secrets script stops when the vault has no free-lane key', () => {
  assert.match(deploy, /NAMED STOP PBS_FREE_GEMINI_API_KEY_MISSING[^\n]*exit 3/);
});
