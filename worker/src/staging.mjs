// The staging chat Worker (wrangler.jsonc env.staging, docs/STAGING.md) runs on TEST and free keys only.
// A production or paid secret on it, or a Workers AI binding (this account bills every neuron past the free
// 10,000), makes it refuse every request with NAMED STOP STAGING_LIVE_KEY, so the release's TEST smoke goes
// red and production is not deployed. The release reads the same lists before it deploys anything
// (scripts/deploy/release-lib.mjs). Plain JS so the unit test runs on every PR without the git-crypt key.

/** Secrets that exist only on production: paid model keys, store review access, Apple, admin and alert keys. */
export const PRODUCTION_ONLY_SECRETS = Object.freeze([
  'OPENROUTER_API_KEY',
  'PBS_GEMINI_API_KEY',
  'APPLE_DEVICECHECK_KEY',
  'APPLE_DEVICECHECK_KEY_ID',
  'APPLE_TEAM_ID',
  'REVIEW_CODE',
  'REVIEW_UNTIL',
  'BOSS_OPEN_LOOPS_TOKEN',
  'CHAT_ADMIN_TOKEN',
  'CHAT_TEST_KEY',
  // Made for you: the private bucket and the Mac's key are production's alone.
  'PBS_MADE_FOR_YOU_RUNNER_SECRET',
  'CF2_ACCOUNT_ID',
  'PBS_MFY_R2_ACCESS_KEY_ID',
  'PBS_MFY_R2_SECRET_ACCESS_KEY',
  'PBS_MFY_R2_BUCKET',
]);

/** Secrets staging must have to answer at all (its own random values, never production's). */
export const STAGING_REQUIRED_SECRETS = Object.freeze(['CHAT_TOKEN_SECRET', 'IP_HASH_SECRET']);

/** Secrets production must have before a release deploys it ("no key, no deploy", 28 Nov 2026). */
export const PRODUCTION_REQUIRED_SECRETS = Object.freeze(['CHAT_TOKEN_SECRET', 'IP_HASH_SECRET', 'PBS_FREE_GEMINI_API_KEY']);

// A RevenueCat Test Store key starts with "test_" (purchases there are never paid: entitlement.ts PAID_STORES).
const isTestRevenueCatKey = (v) => typeof v === 'string' && v.startsWith('test_');

/**
 * The names that make this staging Worker unsafe, or [] when it is safe. Only called when APP_ENV is
 * "staging"; production has no APP_ENV. A value we cannot read as a test key is treated as live.
 * @param {Record<string, unknown>} env
 * @returns {string[]}
 */
export function stagingLiveKeys(env) {
  const bad = PRODUCTION_ONLY_SECRETS.filter((name) => env[name] !== undefined && env[name] !== '');
  if (env.REVENUECAT_SECRET_KEY !== undefined && !isTestRevenueCatKey(env.REVENUECAT_SECRET_KEY)) bad.push('REVENUECAT_SECRET_KEY');
  if (env.AI !== undefined) bad.push('AI');
  return bad;
}
