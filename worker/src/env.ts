// Secrets are not in wrangler.jsonc (they are put with `wrangler secret put`), so `wrangler types`
// cannot see them. They are declared here as optional: a missing one is a named stop in code.
type Secrets = {
  // "staging" only on the staging copy (wrangler.jsonc env.staging vars); production has none (staging.mjs).
  APP_ENV?: string;
  CHAT_TOKEN_SECRET?: string;
  CHAT_TOKEN_SECRET_PREVIOUS?: string;
  IP_HASH_SECRET?: string;
  PBS_GEMINI_API_KEY?: string;
  PBS_FREE_GEMINI_API_KEY?: string;
  CHAT_ADMIN_TOKEN?: string;
  // Our own capture and test runs send it as x-pbs-test-key (GitHub secret PBS_CHAT_TEST_KEY, vault PBS_CHAT_TEST_KEY):
  // their messages are still admitted and counted per device and IP, but never spend the app-wide free day
  // (chat_global_day) that real people share. Missing or short: every request is a normal user.
  CHAT_TEST_KEY?: string;
  OPENROUTER_API_KEY?: string;
  REVENUECAT_SECRET_KEY?: string;
  // Store review access (review.ts), Worker secrets: REVIEW_CODE (10 digits, vault PBS_PLAY_REVIEW_CODE) and REVIEW_UNTIL (a date, "2026-12-05"); either missing, the review routes answer 404.
  REVIEW_CODE?: string;
  REVIEW_UNTIL?: string;
  // Optional override of the device cap per code version (default 10, at most 50).
  REVIEW_MAX_DEVICES?: string;
  // Files the Open Loops row when the review code is used up (review.ts); missing: OPEN_LOOPS_TOKEN_MISSING in the log.
  BOSS_OPEN_LOOPS_TOKEN?: string;
  // Apple DeviceCheck (the private first chat, firstprivate.ts): the .p8 key, its id and the team id. Missing: DEVICECHECK_KEY_MISSING, and every first chat is the normal free lane.
  APPLE_DEVICECHECK_KEY?: string;
  APPLE_DEVICECHECK_KEY_ID?: string;
  APPLE_TEAM_ID?: string;
};
declare global {
  namespace Cloudflare { interface Env extends Secrets {} }
  interface Env extends Secrets {}
}
export {};
