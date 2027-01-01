// Staging before production (docs/STAGING.md): the release's refusals, the TEST smokes against fake hosts
// (every outage or wrong answer is red), the staging config beside an untouched production config, and the
// check that blocks a skip: nothing in the repo deploys a Worker except scripts/deploy/release.mjs, and it
// deploys production only after the staging smoke is green.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import {
  WORKERS, releasePlan, deployCredentials, secretNames, stagingSecretPlan, productionSecretCheck,
  isStagingHost, workersDevUrlFrom, smokeSite, smokeChat, liveCheckChat,
} from '../deploy/release-lib.mjs';

const root = new URL('../../', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), 'utf8');
const jsonc = (text) => JSON.parse(text.replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'));
const SITE = 'https://peace-be-still-site-staging.seq-taylor.workers.dev';
const CHAT = 'https://peace-be-still-chat-staging.seq-taylor.workers.dev';
const fast = { tries: 2, pauseMs: 0 };

// --- the plan ------------------------------------------------------------------------------------------
test('production only from main in Actions; a Mac deploys staging only; anything else refuses', () => {
  const main = { GITHUB_ACTIONS: 'true', GITHUB_REF: 'refs/heads/main' };
  assert.deepEqual(releasePlan(main, ['chat', '--production']), { action: 'run', worker: 'chat', production: true, where: 'actions' });
  assert.equal(releasePlan({ GITHUB_ACTIONS: 'true', GITHUB_REF: 'refs/heads/feature' }, ['site', '--production']).stop, 'PRODUCTION_NOT_MAIN');
  assert.equal(releasePlan({}, ['site']).stop, 'RELEASE_OUTSIDE_ACTIONS');
  assert.equal(releasePlan({ GITHUB_ACTIONS: 'false', GITHUB_REF: 'refs/heads/main' }, ['site', '--production']).stop, 'RELEASE_OUTSIDE_ACTIONS');
  assert.equal(releasePlan({}, ['chat', '--local', '--production']).stop, 'PRODUCTION_FROM_LOCAL');
  assert.deepEqual(releasePlan({}, ['chat', '--local']), { action: 'run', worker: 'chat', production: false, where: 'local' });
  assert.equal(releasePlan(main, ['--production']).stop, 'RELEASE_WORKER_UNKNOWN');
  assert.equal(releasePlan(main, ['toString', '--production']).stop, 'RELEASE_WORKER_UNKNOWN');
});

test('no token or account is a stop, never a deploy', () => {
  assert.equal(deployCredentials({ CLOUDFLARE_ACCOUNT_ID: 'a' }).stop, 'STAGING_TOKEN_MISSING');
  assert.equal(deployCredentials({ CLOUDFLARE_API_TOKEN: 't' }).stop, 'STAGING_TOKEN_MISSING');
  assert.equal(deployCredentials({ CLOUDFLARE_API_TOKEN: 't', CLOUDFLARE_ACCOUNT_ID: 'a' }).ok, true);
});

test('secrets: unreadable is a stop; a production key on staging is a stop; missing staging secrets are made', () => {
  assert.equal(secretNames('not json'), null);
  assert.equal(secretNames('{"a":1}'), null);
  assert.deepEqual(secretNames('[{"name":"A","type":"secret_text"},{"name":"B"}]'), ['A', 'B']);
  assert.equal(stagingSecretPlan(null).stop, 'STAGING_SECRETS_UNREADABLE');
  assert.equal(stagingSecretPlan(['CHAT_TOKEN_SECRET', 'OPENROUTER_API_KEY']).stop, 'STAGING_LIVE_KEY');
  assert.deepEqual(stagingSecretPlan([]), { ok: true, create: ['CHAT_TOKEN_SECRET', 'IP_HASH_SECRET'] });
  assert.deepEqual(stagingSecretPlan(['CHAT_TOKEN_SECRET', 'IP_HASH_SECRET']), { ok: true, create: [] });
  assert.equal(productionSecretCheck(null).stop, 'PRODUCTION_SECRETS_UNREADABLE');
  assert.equal(productionSecretCheck(['CHAT_TOKEN_SECRET', 'IP_HASH_SECRET']).stop, 'PRODUCTION_SECRET_MISSING');
  assert.equal(productionSecretCheck(['CHAT_TOKEN_SECRET', 'IP_HASH_SECRET', 'PBS_FREE_GEMINI_API_KEY']).ok, true);
});

test('the smoke only ever hits a staging copy on workers.dev, never peacebestillapp.com', () => {
  assert.ok(isStagingHost(SITE, WORKERS.site.staging));
  assert.ok(isStagingHost(CHAT, WORKERS.chat.staging));
  for (const bad of ['https://peacebestillapp.com', 'https://peace-be-still-site.seq-taylor.workers.dev', 'http://peace-be-still-site-staging.seq-taylor.workers.dev',
    'https://peace-be-still-site-staging.seq-taylor.workers.dev.evil.com', 'https://x.peace-be-still-site-staging.seq-taylor.workers.dev', 'not a url']) {
    assert.equal(isStagingHost(bad, WORKERS.site.staging), false, bad);
  }
  assert.equal(isStagingHost(CHAT, WORKERS.site.staging), false);
  assert.equal(workersDevUrlFrom(`Uploaded\n  ${SITE}\nDone`, WORKERS.site.staging), SITE);
  assert.equal(workersDevUrlFrom('  https://peacebestillapp.com (custom domain)', WORKERS.site.staging), null);
});

// --- the smokes, against fake hosts ---------------------------------------------------------------------
const reply = (status, body = '', headers = {}) => new Response(body, { status, headers });
const siteHost = (over = {}) => async (url, init = {}) => {
  const p = new URL(url).pathname;
  if (over[p]) return over[p](init);
  if (p === '/') return reply(200, '<title>Peace Be Still</title>', { 'x-robots-tag': 'noindex, nofollow' });
  if (p === '/api/social-visits') return reply(200, JSON.stringify({ sources: { threads: 0 }, store: { total: 0 } }));
  if (p === '/api/waitlist') return reply(init.method === 'POST' ? 410 : 405);
  if (p === '/api/go/app-store') return reply(302, '', { location: 'https://apps.apple.com/us/app/x' });
  return reply(404);
};

test('site smoke: green on the right answers', async () => {
  const r = await smokeSite(SITE, { fetchImpl: siteHost(), appStoreUrl: 'https://apps.apple.com/us/app/x', ...fast });
  assert.equal(r.ok, true, JSON.stringify(r.checks));
  assert.equal(r.checks.length, 4);
});

test('site smoke: red on an outage, an indexable copy, an empty database, an open waitlist, a wrong store link', async () => {
  const down = async () => { throw new Error('ECONNREFUSED'); };
  assert.equal((await smokeSite(SITE, { fetchImpl: down, ...fast })).ok, false);
  for (const over of [
    { '/': () => reply(200, '<title>x</title>') },
    { '/api/social-visits': () => reply(200, '{}') },
    { '/api/social-visits': () => reply(500, 'D1_ERROR') },
    { '/api/waitlist': () => reply(200, 'thanks') },
    { '/api/go/app-store': () => reply(302, '', { location: 'https://evil.example' }) },
  ]) {
    const r = await smokeSite(SITE, { fetchImpl: siteHost(over), appStoreUrl: 'https://apps.apple.com/us/app/x', ...fast });
    assert.equal(r.ok, false, Object.keys(over)[0]);
    assert.equal(r.stop, 'STAGING_SMOKE_RED');
  }
  assert.equal((await smokeSite('https://peacebestillapp.com', { fetchImpl: siteHost(), ...fast })).stop, 'STAGING_HOST_REFUSED');
});

const TOKEN = 'v1.eyJpbnN0YWxsIjoiYWJjIn0.signatureAA';
const chatHost = (over = {}) => async (url, init = {}) => {
  const p = new URL(url).pathname;
  if (over[p]) return over[p](init);
  if (p === '/api/token') return reply(200, JSON.stringify({ token: TOKEN, installId: 'abc' }));
  if (p === '/api/memory') return (init.headers?.authorization === `Bearer ${TOKEN}`) ? reply(200, '{"summary":null}') : reply(401, '{"error":"UNAUTHORIZED"}');
  if (p === '/api/chat') return reply(200, JSON.stringify({ kind: 'consent', ai: false, text: 'x', scripture: [] }), { 'x-chat-lane': 'none' });
  if (p === '/api/crash') return reply(200, '{"received":true}');
  return reply(404);
};

test('chat smoke: green when a fresh install gets a token, the token checks both ways, and chat is not paid', async () => {
  const r = await smokeChat(CHAT, { fetchImpl: chatHost(), ...fast });
  assert.equal(r.ok, true, JSON.stringify(r.checks));
  assert.equal(r.checks.length, 5);
});

test('chat smoke: a fresh install answered on the PAID lane is red (the paid check did not fail closed)', async () => {
  const r = await smokeChat(CHAT, { fetchImpl: chatHost({ '/api/chat': () => reply(200, '{"kind":"answer","ai":true}', { 'x-chat-lane': 'paid' }) }), ...fast });
  assert.equal(r.ok, false);
  assert.match(r.checks.find((c) => !c.ok).detail, /lane paid/);
});

test('chat smoke: a forged token accepted, no token, an outage or a server error is red', async () => {
  const cases = [
    { '/api/memory': () => reply(200, '{"summary":null}') },
    { '/api/token': () => reply(503, '{"error":"CHAT_TOKEN_SECRET_MISSING"}') },
    { '/api/chat': () => reply(500, '{"error":"CHAT_INTERNAL"}') },
    { '/api/chat': () => reply(200, '{"kind":"crisis"}', { 'x-chat-lane': 'crisis' }) },
    { '/api/crash': () => reply(404, 'Not found') },
  ];
  for (const over of cases) assert.equal((await smokeChat(CHAT, { fetchImpl: chatHost(over), ...fast })).ok, false, JSON.stringify(Object.keys(over)));
  const down = async () => { throw new Error('timeout'); };
  const r = await smokeChat(CHAT, { fetchImpl: down, ...fast });
  assert.equal(r.ok, false);
  assert.equal(r.stop, 'STAGING_SMOKE_RED');
});

test('chat smoke: a live key on staging is its own stop, and is not retried', async () => {
  let calls = 0;
  const live = async () => { calls++; return reply(503, '{"error":"STAGING_LIVE_KEY","names":["OPENROUTER_API_KEY"]}'); };
  const r = await smokeChat(CHAT, { fetchImpl: live, tries: 5, pauseMs: 0 });
  assert.equal(r.stop, 'STAGING_LIVE_KEY');
  assert.equal(calls, 1);
  assert.equal((await smokeChat('https://peacebestillapp.com', { fetchImpl: chatHost(), ...fast })).stop, 'STAGING_HOST_REFUSED');
});

test('live chat check is read-only and red unless the chat Worker itself answers', async () => {
  const seen = [];
  const answers = (url) => (url.endsWith('/api/crash') ? reply(400, '{"error":"BAD_REQUEST"}') : reply(401, '{"error":"UNAUTHORIZED"}'));
  const ok = await liveCheckChat({ fetchImpl: async (url, init) => { seen.push([url, init?.method ?? 'GET', init?.body ?? '']); return answers(url); }, ...fast });
  assert.equal(ok.ok, true);
  // Nothing is written: the only POST is an empty report, which the route refuses.
  assert.deepEqual(seen, [['https://peacebestillapp.com/api/memory', 'GET', ''], ['https://peacebestillapp.com/api/crash', 'POST', '{}']]);
  assert.equal((await liveCheckChat({ fetchImpl: async (url) => (url.endsWith('/api/crash') ? reply(404, '<html>Not found</html>') : answers(url)), ...fast })).ok, false);
  assert.equal((await liveCheckChat({ fetchImpl: async () => reply(404, '<html>Not found</html>'), ...fast })).ok, false);
  assert.equal((await liveCheckChat({ fetchImpl: async () => { throw new Error('down'); }, ...fast })).ok, false);
});

// --- the configs: staging beside an untouched production ------------------------------------------------
test('chat: production top level unchanged; staging has its own D1 and R2, no routes, no cron, no Workers AI', () => {
  const c = jsonc(read('worker/wrangler.jsonc'));
  assert.equal(c.name, 'peace-be-still-chat');
  assert.equal(c.d1_databases[0].database_id, '472cc560-8ee6-43fd-89ca-21953d4400de');
  assert.equal(c.r2_buckets[0].bucket_name, 'pbs-story-art');
  assert.equal(c.routes.length, 12);
  assert.deepEqual(c.triggers.crons, ['0 * * * *']);
  assert.ok(c.ai);
  assert.equal(c.vars.APP_ENV, undefined, 'production must never carry APP_ENV');
  const s = c.env.staging;
  assert.equal(s.name, WORKERS.chat.staging);
  assert.equal(s.workers_dev, true);
  assert.deepEqual(s.routes, []);
  assert.deepEqual(s.triggers.crons, []);
  assert.equal(s.ai, undefined, 'staging must have no Workers AI binding (billed account)');
  assert.equal(s.d1_databases[0].database_name, WORKERS.chat.stagingD1);
  assert.notEqual(s.d1_databases[0].database_id, c.d1_databases[0].database_id);
  assert.notEqual(s.r2_buckets[0].bucket_name, c.r2_buckets[0].bucket_name);
  for (const rl of s.ratelimits) assert.ok(!c.ratelimits.some((p) => p.namespace_id === rl.namespace_id), `shared rate-limit counter ${rl.name}`);
  assert.deepEqual(s.ratelimits.map((r) => r.name).sort(), c.ratelimits.map((r) => r.name).sort());
  assert.deepEqual({ ...s.vars, APP_ENV: undefined }, { ...c.vars, APP_ENV: undefined }, 'staging vars drifted from production');
  assert.equal(s.vars.APP_ENV, 'staging');
});

test('site: production top level unchanged; staging has its own D1, no custom domain, noindex', async () => {
  const c = jsonc(read('site/wrangler.jsonc'));
  assert.equal(c.name, 'peace-be-still-site');
  assert.equal(c.d1_databases[0].database_id, '4ae8e428-96d0-4053-967d-088978a526b2');
  assert.deepEqual(c.routes.map((r) => r.pattern), ['peacebestillapp.com', 'www.peacebestillapp.com']);
  assert.equal(c.vars?.APP_ENV, undefined);
  const s = c.env.staging;
  assert.equal(s.name, WORKERS.site.staging);
  assert.deepEqual(s.routes, []);
  assert.equal(s.d1_databases[0].database_name, WORKERS.site.stagingD1);
  assert.notEqual(s.d1_databases[0].database_id, c.d1_databases[0].database_id);
  for (const rl of s.ratelimits) assert.ok(!c.ratelimits.some((p) => p.namespace_id === rl.namespace_id), `shared rate-limit counter ${rl.name}`);
  assert.equal(s.vars.APP_ENV, 'staging');
  const { default: app } = await import('../../site/src/app.js');
  const assets = { fetch: async () => new Response('<title>x</title>', { status: 200 }) };
  const db = { prepare: () => ({ bind() { return this; }, run: async () => ({}), first: async () => null, all: async () => ({ results: [] }) }) };
  const env = { ASSETS: assets, DB: db, VISIT_RL: { limit: async () => ({ success: true }) } };
  const staging = await app.fetch(new Request('https://peace-be-still-site-staging.seq-taylor.workers.dev/'), { ...env, APP_ENV: 'staging' }, {});
  assert.match(staging.headers.get('x-robots-tag') || '', /noindex/);
  const live = await app.fetch(new Request('https://peacebestillapp.com/'), env, {});
  assert.equal(live.headers.get('x-robots-tag'), null, 'production must stay indexable');
});

// --- the check that blocks a skip -----------------------------------------------------------------------
const walk = (dir) => readdirSync(join(root, dir)).flatMap((f) => {
  const p = join(dir, f);
  if (['node_modules', '.git', 'dist', '.wrangler', 'test'].includes(f)) return [];
  return statSync(join(root, p)).isDirectory() ? walk(p) : [p];
});
/** Every place that deploys a Worker: a wrangler (or wrangler-action) deploy, `versions deploy` included. */
export const deployers = (files) => files.filter((f) => {
  const src = read(f);
  return /wrangler[^\n]*\bdeploy\b/.test(src.replace(/^\s*(#|\/\/).*$/gm, '')) || /wrangler-action[\s\S]{0,400}command:\s*deploy\b/.test(src)
    || /\[\s*['"]deploy['"]/.test(src) && /wrangler/.test(src);
});

test('nothing deploys a Worker except scripts/deploy/release.mjs (no path skips staging)', () => {
  const files = [...walk('.github'), ...walk('scripts'), ...walk('worker/scripts'), ...walk('site/scripts'), 'package.json']
    .filter((f) => /\.(ya?ml|sh|mjs|js|json)$/.test(f));
  assert.ok(files.length > 30, `only ${files.length} files scanned`);
  // pages-publish.mjs publishes throwaway PREVIEW folders to Pages preview projects (phone and site previews);
  // it never deploys a Worker or peacebestillapp.com.
  const PREVIEWS_ONLY = ['scripts/lib/pages-publish.mjs'];
  assert.match(read(PREVIEWS_ONLY[0]), /'--project-name', project, '--branch', branch/);
  assert.deepEqual(deployers(files).map((f) => relative('.', f)).filter((f) => !PREVIEWS_ONLY.includes(f)), ['scripts/deploy/release.mjs']);
});

test('the scan catches a workflow or script that deploys around staging', () => {
  const fake = (text) => { const f = '.github/workflows/__fake.yml'; return [/wrangler[^\n]*\bdeploy\b/.test(text) || /wrangler-action[\s\S]{0,400}command:\s*deploy\b/.test(text), f]; };
  assert.equal(fake('      - uses: cloudflare/wrangler-action@v3\n        with:\n          command: deploy')[0], true);
  assert.equal(fake('run: npx wrangler deploy --config worker/wrangler.jsonc')[0], true);
  assert.equal(fake('run: npx wrangler versions deploy')[0], true);
  assert.equal(fake('run: npx wrangler d1 migrations apply x')[0], false);
});

test('release.mjs deploys production only after the staging smoke is green, and never with a bypass', () => {
  const src = read('scripts/deploy/release.mjs');
  const at = (s) => { const i = src.indexOf(s); assert.ok(i > 0, `missing: ${s}`); return i; };
  const staging = at("wrangler(['deploy', ...STAGING");
  const smokeStop = at("if (!result.ok) stop(result.stop");
  const onlyStaging = at('if (!plan.production) {');
  const prod = at("wrangler(['deploy', '--message', `STAGING_GREEN:");
  assert.ok(staging < smokeStop && smokeStop < onlyStaging && onlyStaging < prod, 'production deploy is not after the staging smoke');
  assert.equal(src.match(/wrangler\(\['deploy'/g).length, 2, 'a third deploy call appeared');
  assert.doesNotMatch(src, /--skip-staging|--force|SKIP_STAGING/);
});

test('the workflows: site and chat production go through release.mjs on main, after the chat tests', () => {
  const site = read('.github/workflows/site.yml');
  assert.match(site, /node scripts\/deploy\/release\.mjs site --production/);
  assert.match(site, /CLOUDFLARE_API_TOKEN: \$\{\{ secrets\.CF_RELEASE_API_TOKEN \}\}/);
  const chat = read('.github/workflows/chat-release.yml');
  assert.match(chat, /if: github\.ref == 'refs\/heads\/main'/);
  assert.ok(chat.indexOf('npm run typecheck && npm test') < chat.indexOf('release.mjs chat --production'), 'chat deploys before its tests');
  // Dream Wedding #326: a staging flag on a step only, never on a whole job.
  const preview = read('.github/workflows/mobile-preview.yml');
  const jobEnv = preview.slice(preview.indexOf('    env:'), preview.indexOf('    steps:'));
  assert.doesNotMatch(jobEnv, /staging/);
  assert.match(preview, /- run: npm run preview:web\n\s+env:\n\s+EXPO_PUBLIC_CHAT_API: https:\/\/peace-be-still-chat-staging\./);
});

test('the Cloudflare token is never a Worker variable', () => {
  for (const f of ['worker/wrangler.jsonc', 'site/wrangler.jsonc']) assert.doesNotMatch(read(f), /CLOUDFLARE_API_TOKEN|CF_RELEASE/, f);
  const secretsScript = read('scripts/worker-secrets.sh');
  assert.doesNotMatch(secretsScript, /secret put CLOUDFLARE|CLOUDFLARE_API_TOKEN" \| \$W secret put/);
});

// Made for you (27 Dec 2026): the five values go on only once the last good production release has the off
// switch, because a Worker from before it opens the feature to every released app the moment they are set.
const MFY = ['PBS_MADE_FOR_YOU_RUNNER_SECRET', 'CF2_ACCOUNT_ID', 'PBS_MFY_R2_ACCESS_KEY_ID', 'PBS_MFY_R2_SECRET_ACCESS_KEY', 'PBS_MFY_R2_BUCKET'];
const SWITCHED = "open: ready && env.MADE_FOR_YOU_OPEN === 'on',";

/** Runs the real secrets script with every outside tool faked; returns what it asked wrangler to put. */
function putSecrets({ without = '', released = SWITCHED, sha = 'abc123', hasStoryBucket = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'pbs-secrets-'));
  const fake = (name, body) => writeFileSync(join(dir, 'bin', name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  for (const d of ['bin', 'scripts', 'worker']) mkdirSync(join(dir, d));
  writeFileSync(join(dir, 'scripts/worker-secrets.sh'), read('scripts/worker-secrets.sh'));
  writeFileSync(join(dir, 'worker/wrangler.jsonc'), '{}\n');
  writeFileSync(join(dir, 'released'), released);
  // R2 as wrangler answers it: `list` shows only the first 20 buckets (ours is past them), `info` asks by name,
  // and `create` fails on a name that is taken.
  if (hasStoryBucket) writeFileSync(join(dir, 'bucket'), '');
  fake('npx', `case "$*" in *"secret put"*) echo "$*" | sed 's/.*secret put \\([A-Z0-9_]*\\).*/\\1/' >> "${dir}/puts"; cat >/dev/null ;; *"secret list"*) echo '[{"name":"CHAT_TOKEN_SECRET"},{"name":"IP_HASH_SECRET"}]' ;; *"bucket list"*) echo "name:           some-other-bucket" ;; *"bucket info pbs-story-art"*) [ -f "${dir}/bucket" ] ;; *"bucket create pbs-story-art"*) [ -f "${dir}/bucket" ] && { echo "already exists [code: 10004]" >&2; exit 1; }; echo made >> "${dir}/created" ;; esac`);
  fake('node', 'exit 0');
  fake('gh', `printf %s "${sha}"`);
  fake('git', `case "$1" in show) cat "${dir}/released" ;; esac`);
  const env = { PATH: `${join(dir, 'bin')}:/usr/bin:/bin`, PBS_FREE_GEMINI_API_KEY: 'x', REVENUECAT_PBS_V2_SECRET_KEY: 'x', APPLE_DEVICECHECK_KEY: 'x', APPLE_DEVICECHECK_KEY_ID: 'x', APPLE_TEAM_ID_PBS: 'x', ...Object.fromEntries(MFY.map(n => [n, 'x'])) };
  delete env[without];
  const r = spawnSync('bash', [join(dir, 'scripts/worker-secrets.sh')], { env, encoding: 'utf8' });
  const puts = existsSync(join(dir, 'puts')) ? readFileSync(join(dir, 'puts'), 'utf8').split('\n') : [];
  const created = existsSync(join(dir, 'created'));
  rmSync(dir, { recursive: true, force: true });
  return { status: r.status, out: r.stdout + r.stderr, mfy: puts.filter(n => MFY.includes(n)), created };
}

test('a story-art bucket that exists is left alone, even past the first page of the bucket list', () => {
  const r = putSecrets();
  assert.equal(r.status, 0, r.out);
  assert.equal(r.created, false);
});

test('a missing story-art bucket is made', () => {
  const r = putSecrets({ hasStoryBucket: false });
  assert.equal(r.status, 0, r.out);
  assert.equal(r.created, true);
});

test('the made-for-you values are all put once the release with the off switch is live', () => {
  const r = putSecrets();
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(r.mfy, MFY);
});

test('one made-for-you value missing from the vault is a named stop, and none is put', () => {
  for (const name of MFY) {
    const r = putSecrets({ without: name });
    assert.equal(r.status, 3, r.out);
    assert.match(r.out, new RegExp(`NAMED STOP ${name}_MISSING`));
    assert.deepEqual(r.mfy, []);
  }
});

test('no made-for-you value is put while the live release is older than the off switch, or cannot be read', () => {
  for (const state of [{ released: 'open: !!(env.CF2_ACCOUNT_ID),' }, { released: '' }, { sha: '' }]) {
    const r = putSecrets(state);
    assert.equal(r.status, 3, r.out);
    assert.match(r.out, /NAMED STOP MADE_FOR_YOU_SWITCH_NOT_DEPLOYED/);
    assert.deepEqual(r.mfy, []);
  }
});

test('the switch the secrets script looks for is the one the Worker reads', () => {
  assert.ok(read('worker/src/madeForYou.mount.ts').includes("MADE_FOR_YOU_OPEN === 'on'"));
});
