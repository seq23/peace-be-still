#!/usr/bin/env node
// Staging, then production, for one Worker (docs/STAGING.md). The ONLY production deployer of both Workers:
//   site: .github/workflows/site.yml        node scripts/deploy/release.mjs site --production
//   chat: .github/workflows/chat-release.yml node scripts/deploy/release.mjs chat --production
// The Cloudflare token comes from GitHub secrets only (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, set
// from the vault by name); it is never put in a Worker variable or secret.
//
//   1. chat only: the encrypted prompts must be unlocked (never deploy ciphertext), staging must hold no
//      production-only secret (missing staging secrets are made fresh and random), and with --production,
//      production must already hold its required secrets. All read before anything changes.
//   2. migrations on the STAGING D1 (chat: then the Bible rows), deploy the staging copy (workers.dev),
//      run the TEST smoke there.
//   3. only if all of that is green and --production was given on main: the same steps on production,
//      deployed with the message STAGING_GREEN:<sha>; chat ends with a read-only live check.
// Any failure exits 1 with a named stop before production is touched, and the run is red. No bypass flag.
// From a Mac, staging only (vault token):
//   cd ~/GitHub/boss-os && npm run -s vault:run -- sh -c 'cd <repo> && npm run deploy:staging -- chat'
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import {
  WORKERS, releasePlan, deployCredentials, secretNames, stagingSecretPlan, productionSecretCheck,
  workersDevUrlFrom, smokeSite, smokeChat, liveCheckChat,
} from './release-lib.mjs';

const argv = process.argv.slice(2);
const stop = (code, why) => { console.error(`[release] NAMED STOP [${code}] ${why}. Production is NOT deployed.`); process.exit(1); };

const plan = releasePlan(process.env, argv);
if (plan.action === 'refuse') stop(plan.stop, plan.reason);
const creds = deployCredentials(process.env);
if (!creds.ok) stop(creds.stop, creds.reason);
const w = WORKERS[plan.worker];

const sha = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
if (!/^[0-9a-f]{40}$/.test(sha)) stop('COMMIT_UNKNOWN', 'no 40-character commit sha');

const env = { ...process.env, CI: 'true', CLOUDFLARE_API_TOKEN: creds.token, CLOUDFLARE_ACCOUNT_ID: creds.account };
const run = (cmd, args, input) => spawnSync(cmd, args, { env, input, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const wrangler = (args, input) => run('npx', ['--prefix', 'worker', '--no-install', 'wrangler', ...args, '--config', w.config], input);
const tail = (r) => `${r.stdout || ''}\n${r.stderr || ''}`.trim().split('\n').slice(-3).join(' | ');
const must = (r, code) => { if (r.status !== 0) stop(code, tail(r)); return r; };
const STAGING = ['--env', 'staging'];

// 1. Preflight (chat): nothing changes until every read is clean.
let stagingSecretsToMake = [];
if (plan.worker === 'chat') {
  const locked = run('node', ['scripts/check-encrypted.mjs', '--locked']);
  if (locked.status !== 0 || (locked.stdout || '').length > 0) stop('PROMPTS_LOCKED', 'the chat prompts and crisis lists are still git-crypt ciphertext; unlock first (scripts/git-crypt-unlock.sh)');
  const stagingList = wrangler(['secret', 'list', ...STAGING, '--format', 'json']);
  // A staging Worker that does not exist yet has no secrets; any other unreadable answer is a stop.
  const absent = stagingList.status !== 0 && /does not exist|new Worker|10007/.test(`${stagingList.stdout}${stagingList.stderr}`);
  const sp = stagingSecretPlan(absent ? [] : secretNames(stagingList.stdout));
  if (!sp.ok) stop(sp.stop, sp.reason);
  if (plan.production) {
    const pc = productionSecretCheck(secretNames(wrangler(['secret', 'list', '--format', 'json']).stdout));
    if (!pc.ok) stop(pc.stop, pc.reason);
  }
  stagingSecretsToMake = sp.create;
}

const migrateAndLoad = (staging) => {
  const d1 = staging ? w.stagingD1 : w.productionD1;
  console.log(`[release] ${sha.slice(0, 12)}: migrate ${d1}`);
  must(wrangler(['d1', 'migrations', 'apply', d1, '--remote', ...(staging ? STAGING : [])]), staging ? 'STAGING_MIGRATE_FAILED' : 'PRODUCTION_MIGRATE_FAILED');
  if (plan.worker !== 'chat') return;
  const flag = staging ? ['--staging'] : [];
  for (const script of ['scripts/worker-bible-load.mjs', 'worker/scripts/made-for-you-bible-runs.mjs']) {
    const r = run('node', [script, '--remote', ...flag]);
    process.stdout.write((r.stdout || '').split('\n').filter((l) => l.startsWith('OUTPUT')).map((l) => `[release]   ${l}\n`).join(''));
    if (r.status !== 0) stop(staging ? 'STAGING_BIBLE_FAILED' : 'PRODUCTION_BIBLE_FAILED', tail(r));
  }
};

// 2. Staging.
migrateAndLoad(true);
console.log(`[release] deploy ${w.staging} (staging, workers.dev)`);
const dep = must(wrangler(['deploy', ...STAGING, '--message', `STAGING_CANDIDATE:${sha}`]), 'STAGING_DEPLOY_FAILED');
const url = workersDevUrlFrom(`${dep.stdout || ''}\n${dep.stderr || ''}`, w.staging);
if (!url) stop('STAGING_URL_UNKNOWN', 'wrangler printed no staging workers.dev URL');
// Staging's own secrets, made once (a Worker must exist before a secret can be put on it).
for (const name of stagingSecretsToMake) {
  must(wrangler(['secret', 'put', name, ...STAGING], randomBytes(48).toString('base64')), 'STAGING_SECRET_PUT_FAILED');
  console.log(`[release] staging ${name}: a new random value put (staging only, never production's)`);
}

console.log(`[release] TEST smoke on ${url}`);
const appStoreUrl = plan.worker === 'site' ? JSON.parse(fs.readFileSync('site/config/store.json', 'utf8')).app_store_url : undefined;
const result = plan.worker === 'site' ? await smokeSite(url, { appStoreUrl }) : await smokeChat(url);
for (const c of result.checks) console.log(`[release]   ${c.ok ? 'ok  ' : 'FAIL'} ${c.name}: ${c.detail}`);
if (!result.ok) stop(result.stop, `TEST smoke failed on ${url}`);
console.log(`[release] STAGING_GREEN:${sha} ${url}`);
if (!plan.production) { console.log('[release] staging only: production not touched'); process.exit(0); }

// 3. Production: the same commit, only now.
migrateAndLoad(false);
console.log(`[release] deploy ${w.production} (production)`);
const prod = wrangler(['deploy', '--message', `STAGING_GREEN:${sha}`]);
if (prod.status !== 0) { console.error(`[release] NAMED STOP [PRODUCTION_DEPLOY_FAILED] ${tail(prod)}`); process.exit(1); }
if (plan.worker === 'chat') {
  const live = await liveCheckChat();
  for (const c of live.checks) console.log(`[release]   ${c.ok ? 'ok  ' : 'FAIL'} ${c.name}: ${c.detail}`);
  if (!live.ok) { console.error('[release] NAMED STOP [LIVE_CHECK_RED] production deployed but the live check failed'); process.exit(1); }
}
console.log(`[release] PRODUCTION_LIVE:${sha}`);
