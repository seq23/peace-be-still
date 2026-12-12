// The staging chat Worker refuses to answer with any production or paid key, or the billed Workers AI
// binding, on it (worker/src/staging.mjs; docs/STAGING.md). Plain node: runs on every PR, no key needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRODUCTION_ONLY_SECRETS, PRODUCTION_REQUIRED_SECRETS, stagingLiveKeys } from '../src/staging.mjs';

const safe = { CHAT_TOKEN_SECRET: 'x'.repeat(64), IP_HASH_SECRET: 'y'.repeat(64), APP_ENV: 'staging', DB: {}, STORY_ART: {} };

test('a staging Worker with only its own secrets and free keys is safe', () => {
  assert.deepEqual(stagingLiveKeys(safe), []);
  assert.deepEqual(stagingLiveKeys({ ...safe, PBS_FREE_GEMINI_API_KEY: 'free' }), []);
});

test('every production-only secret makes staging refuse, one by one', () => {
  assert.ok(PRODUCTION_ONLY_SECRETS.includes('OPENROUTER_API_KEY') && PRODUCTION_ONLY_SECRETS.includes('PBS_GEMINI_API_KEY'));
  for (const name of PRODUCTION_ONLY_SECRETS) assert.deepEqual(stagingLiveKeys({ ...safe, [name]: 'live-value' }), [name], name);
});

test('RevenueCat: only a Test Store key (test_) is allowed; any other value is live', () => {
  assert.deepEqual(stagingLiveKeys({ ...safe, REVENUECAT_SECRET_KEY: 'test_abc' }), []);
  assert.deepEqual(stagingLiveKeys({ ...safe, REVENUECAT_SECRET_KEY: 'sk_live' }), ['REVENUECAT_SECRET_KEY']);
  assert.deepEqual(stagingLiveKeys({ ...safe, REVENUECAT_SECRET_KEY: '' }), ['REVENUECAT_SECRET_KEY']);
});

test('the billed Workers AI binding makes staging refuse', () => {
  assert.deepEqual(stagingLiveKeys({ ...safe, AI: { run() {} } }), ['AI']);
});

test('production must hold the free-lane key before a release deploys it', () => {
  assert.ok(PRODUCTION_REQUIRED_SECRETS.includes('PBS_FREE_GEMINI_API_KEY'));
});

test('the chat Worker calls the guard first, only on APP_ENV staging, with a 503 STAGING_LIVE_KEY', () => {
  const src = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8');
  const fetchAt = src.indexOf('async fetch(request: Request, env: Env');
  const guardAt = src.indexOf("if (env.APP_ENV === 'staging')", fetchAt);
  const firstRoute = src.indexOf("if (pathname === '/api/token'", fetchAt);
  assert.ok(fetchAt > 0 && guardAt > fetchAt && guardAt < firstRoute, 'guard is not before the first route');
  assert.match(src.slice(guardAt, firstRoute), /stagingLiveKeys\(env[^)]*\)[\s\S]*'STAGING_LIVE_KEY'[\s\S]*503/);
});
