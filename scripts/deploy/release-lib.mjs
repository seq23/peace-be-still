// Staging, then production: the pure parts (docs/STAGING.md). release.mjs wires them to wrangler and fetch;
// scripts/test/release.test.mjs proves each one, including every way it must refuse.
import { PRODUCTION_ONLY_SECRETS, PRODUCTION_REQUIRED_SECRETS, STAGING_REQUIRED_SECRETS } from '../../worker/src/staging.mjs';

export const PRODUCTION_URL = 'https://peacebestillapp.com';

/** The two Workers. Production names, databases and routes are the top level of each wrangler.jsonc, untouched. */
export const WORKERS = Object.freeze({
  site: Object.freeze({
    config: 'site/wrangler.jsonc',
    production: 'peace-be-still-site', productionD1: 'peace-be-still',
    staging: 'peace-be-still-site-staging', stagingD1: 'peace-be-still-staging',
  }),
  chat: Object.freeze({
    config: 'worker/wrangler.jsonc',
    production: 'peace-be-still-chat', productionD1: 'peace-be-still-chat',
    staging: 'peace-be-still-chat-staging', stagingD1: 'peace-be-still-chat-staging',
  }),
});

/**
 * What this run may do. The release runs in GitHub Actions (site.yml, chat-release.yml), never in a
 * Cloudflare runtime, so the Cloudflare token lives only in GitHub secrets. Production is deployed only
 * from main with --production; --local (a Mac, vault token) deploys staging only. Anything else refuses:
 * unknown is never "go".
 */
export function releasePlan(env = {}, argv = []) {
  const worker = argv.find((a) => !a.startsWith('--'));
  if (!Object.hasOwn(WORKERS, worker ?? '')) return { action: 'refuse', stop: 'RELEASE_WORKER_UNKNOWN', reason: `name the Worker: site or chat (got ${worker ?? 'nothing'})` };
  const production = argv.includes('--production');
  if (argv.includes('--local')) {
    if (production) return { action: 'refuse', stop: 'PRODUCTION_FROM_LOCAL', reason: 'production is deployed only by the release workflow, after staging is green' };
    return { action: 'run', worker, production: false, where: 'local' };
  }
  if (env.GITHUB_ACTIONS !== 'true') return { action: 'refuse', stop: 'RELEASE_OUTSIDE_ACTIONS', reason: 'run it from the release workflow, or with --local for staging only' };
  if (production && env.GITHUB_REF !== 'refs/heads/main') return { action: 'refuse', stop: 'PRODUCTION_NOT_MAIN', reason: `production deploys only from main, not ${env.GITHUB_REF || 'an unknown ref'}` };
  return { action: 'run', worker, production, where: 'actions' };
}

/** The token the release deploys with: GitHub secrets in Actions, the vault on a Mac. Never a Worker variable. */
export function deployCredentials(env = {}) {
  const token = env.CLOUDFLARE_API_TOKEN;
  const account = env.CLOUDFLARE_ACCOUNT_ID;
  if (!token || !account) return { ok: false, stop: 'STAGING_TOKEN_MISSING', reason: `missing ${!token ? 'CLOUDFLARE_API_TOKEN' : 'CLOUDFLARE_ACCOUNT_ID'}` };
  return { ok: true, token, account };
}

/** Secret names from `wrangler secret list --format json`, or null when the answer cannot be read. */
export function secretNames(output) {
  try {
    const list = JSON.parse(String(output));
    if (!Array.isArray(list)) return null;
    return list.map((s) => s?.name).filter((n) => typeof n === 'string');
  } catch { return null; }
}

/**
 * The staging chat Worker's secrets by name: a production-only one is a stop (it would make staging live);
 * the required ones that are missing are made fresh (their own random values, never production's).
 * Unreadable names are a stop, never "fine".
 */
export function stagingSecretPlan(names) {
  if (!Array.isArray(names)) return { ok: false, stop: 'STAGING_SECRETS_UNREADABLE', reason: 'the staging secret list could not be read' };
  const live = names.filter((n) => PRODUCTION_ONLY_SECRETS.includes(n));
  if (live.length) return { ok: false, stop: 'STAGING_LIVE_KEY', reason: `production-only secret(s) on staging: ${live.join(', ')}` };
  return { ok: true, create: STAGING_REQUIRED_SECRETS.filter((n) => !names.includes(n)) };
}

/** Production must already hold its required secrets before anything is deployed ("no key, no deploy"). */
export function productionSecretCheck(names) {
  if (!Array.isArray(names)) return { ok: false, stop: 'PRODUCTION_SECRETS_UNREADABLE', reason: 'the production secret list could not be read' };
  const missing = PRODUCTION_REQUIRED_SECRETS.filter((n) => !names.includes(n));
  if (missing.length) return { ok: false, stop: 'PRODUCTION_SECRET_MISSING', reason: `production lacks ${missing.join(', ')} (put it from the vault: npm run worker:secrets)` };
  return { ok: true };
}

/** A host the smoke may hit: this Worker's staging copy on workers.dev, never peacebestillapp.com. */
export function isStagingHost(url, script) {
  let host;
  try { host = new URL(url).hostname.toLowerCase(); } catch { return false; }
  return new URL(url).protocol === 'https:' && host.startsWith(`${script}.`) && host.endsWith('.workers.dev') && host.split('.').length === 4;
}

/** The workers.dev URL wrangler printed for this staging Worker, or null. */
export function workersDevUrlFrom(output, script) {
  const urls = String(output).match(/https:\/\/[a-z0-9.-]+\.workers\.dev\b/g) || [];
  return urls.find((u) => isStagingHost(u, script)) || null;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MARK = 'TEST staging release';

async function call(fetchImpl, url, init = {}) {
  try {
    const res = await fetchImpl(url, { redirect: 'manual', ...init, signal: AbortSignal.timeout(20000) });
    return { res, text: await res.text() };
  } catch (e) { return { error: String(e?.message || e) }; }
}

// A fresh deployment can answer from the old version for a few seconds, so each check gets its own tries.
async function retry(fn, tries, pauseMs) {
  let r;
  for (let i = 0; i < tries; i++) {
    r = await fn();
    if (r.ok || r.final) return r;
    if (i < tries - 1) await wait(pauseMs);
  }
  return r;
}
const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

/**
 * The site's TEST smoke on its staging copy. Every check must answer exactly as expected; a network error,
 * a timeout or any other answer is a failure, never a pass. Returns { ok, stop, checks }.
 */
export async function smokeSite(baseUrl, { fetchImpl = fetch, tries = 6, pauseMs = 5000, appStoreUrl } = {}) {
  if (!isStagingHost(baseUrl, WORKERS.site.staging)) return { ok: false, stop: 'STAGING_HOST_REFUSED', checks: [{ name: 'host', ok: false, detail: `${baseUrl} is not the site's staging host` }] };
  const base = baseUrl.replace(/\/$/, '');
  const checks = [];
  checks.push(await retry(async () => {
    const r = await call(fetchImpl, `${base}/`);
    const robots = r.res?.headers.get('x-robots-tag') || '';
    const title = /<title>[^<]+<\/title>/i.test(r.text || '');
    return { name: 'home', ok: r.res?.status === 200 && title && /noindex/i.test(robots), detail: r.error || `status ${r.res?.status}, title ${title ? 'yes' : 'no'}, x-robots-tag "${robots}"` };
  }, tries, pauseMs));
  // The staging D1 answers with every migration applied (social visits 0002, store taps 0003).
  checks.push(await retry(async () => {
    const r = await call(fetchImpl, `${base}/api/social-visits`);
    const b = parse(r.text);
    const ok = r.res?.status === 200 && b?.sources && Number.isFinite(b.sources.threads) && Number.isFinite(b?.store?.total);
    return { name: 'database', ok: !!ok, detail: r.error || `status ${r.res?.status}, ${ok ? 'counts read' : 'no counts'}` };
  }, tries, pauseMs));
  // The form path: the closed waitlist refuses a marked TEST sign-up (410, nothing stored).
  checks.push(await retry(async () => {
    const r = await call(fetchImpl, `${base}/api/waitlist`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', origin: base, 'x-pbs-smoke': MARK },
      body: new URLSearchParams({ email: 'test-staging-release@example.com', name: 'TEST staging release' }).toString(),
    });
    return { name: 'waitlist form (TEST)', ok: r.res?.status === 410, detail: r.error || `status ${r.res?.status}` };
  }, tries, pauseMs));
  checks.push(await retry(async () => {
    const r = await call(fetchImpl, `${base}/api/go/app-store?ct=staging-smoke`);
    const loc = r.res?.headers.get('location') || '';
    const ok = r.res?.status === 302 && (!appStoreUrl || loc.startsWith(appStoreUrl));
    return { name: 'store link', ok, detail: r.error || `status ${r.res?.status} -> ${loc}` };
  }, tries, pauseMs));
  const ok = checks.every((c) => c.ok);
  return { ok, stop: ok ? null : 'STAGING_SMOKE_RED', checks };
}

/**
 * The chat Worker's TEST smoke on its staging copy: a token, the signed-token check both ways, and one
 * marked TEST chat message on a fresh install, which must NOT be answered on the paid lane (staging has
 * no live RevenueCat key, so the paid check must fail closed to free). Staging has no model keys and no
 * Workers AI binding, so the message costs nothing. One marked TEST crash report must be taken. A 503
 * STAGING_LIVE_KEY is its own stop.
 */
export async function smokeChat(baseUrl, { fetchImpl = fetch, tries = 6, pauseMs = 5000, uuid = crypto.randomUUID() } = {}) {
  if (!isStagingHost(baseUrl, WORKERS.chat.staging)) return { ok: false, stop: 'STAGING_HOST_REFUSED', checks: [{ name: 'host', ok: false, detail: `${baseUrl} is not the chat Worker's staging host` }] };
  const base = baseUrl.replace(/\/$/, '');
  const checks = [];
  let liveKey = false;
  const seen = (r) => { if (r.res?.status === 503 && parse(r.text)?.error === 'STAGING_LIVE_KEY') liveKey = true; return r; };
  let token = '';
  checks.push(await retry(async () => {
    const r = seen(await call(fetchImpl, `${base}/api/token`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-pbs-smoke': MARK }, body: JSON.stringify({ age: 'adult' }) }));
    const b = parse(r.text);
    token = typeof b?.token === 'string' ? b.token : '';
    return { name: 'token', ok: r.res?.status === 200 && token.length > 20 && typeof b?.installId === 'string', final: liveKey, detail: r.error || `status ${r.res?.status}${liveKey ? ' STAGING_LIVE_KEY' : ''}, token ${token ? 'yes' : 'no'}` };
  }, tries, pauseMs));
  if (token) {
    checks.push(await retry(async () => {
      const r = seen(await call(fetchImpl, `${base}/api/memory`, { headers: { authorization: `Bearer ${token}` } }));
      const b = parse(r.text);
      return { name: 'signed token accepted', ok: r.res?.status === 200 && !!b && 'summary' in b, detail: r.error || `status ${r.res?.status}` };
    }, tries, pauseMs));
    const forged = token.slice(0, -2) + (token.endsWith('AA') ? 'BB' : 'AA');
    checks.push(await retry(async () => {
      const r = seen(await call(fetchImpl, `${base}/api/memory`, { headers: { authorization: `Bearer ${forged}` } }));
      return { name: 'forged token refused', ok: r.res?.status === 401, detail: r.error || `status ${r.res?.status}` };
    }, tries, pauseMs));
    checks.push(await retry(async () => {
      const r = seen(await call(fetchImpl, `${base}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'x-pbs-smoke': MARK },
        body: JSON.stringify({ conversation: uuid, door: 'faith', voice: 'plain', language: 'en', messages: [{ role: 'user', text: 'TEST staging release: what does Psalm 23 say?' }] }),
      }));
      const b = parse(r.text);
      const lane = r.res?.headers.get('x-chat-lane') || '';
      const ok = r.res?.status === 200 && typeof b?.kind === 'string' && b.kind !== 'crisis' && lane !== 'paid';
      return { name: 'chat (TEST, fresh install is not paid)', ok, detail: r.error || `status ${r.res?.status}, kind ${b?.kind ?? 'none'}, lane ${lane || 'none'}` };
    }, tries, pauseMs));
  }
  if (!liveKey) checks.push(await retry(async () => {
    const r = seen(await call(fetchImpl, `${base}/api/crash`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-pbs-smoke': MARK },
      body: JSON.stringify({ type: 'Error', frames: [], appVersion: '0', update: null, model: 'TEST staging release', os: 'ios', osVersion: '0', at: new Date().toISOString() }),
    }));
    return { name: 'crash report (TEST) taken', ok: r.res?.status === 200 && parse(r.text)?.received === true, detail: r.error || `status ${r.res?.status}` };
  }, tries, pauseMs));
  const ok = checks.length === 5 && checks.every((c) => c.ok);
  return { ok, stop: ok ? null : liveKey ? 'STAGING_LIVE_KEY' : 'STAGING_SMOKE_RED', checks };
}

/**
 * Read-only check of the production chat Worker after its deploy: its own routes answer (a request with no
 * token is refused with its JSON 401, and an empty crash report with its JSON 400, neither of which the site
 * Worker sends). Never a token, chat or write.
 */
export async function liveCheckChat({ fetchImpl = fetch, tries = 6, pauseMs = 10000 } = {}) {
  const r = await retry(async () => {
    const x = await call(fetchImpl, `${PRODUCTION_URL}/api/memory`);
    return { name: 'live chat route', ok: x.res?.status === 401 && parse(x.text)?.error === 'UNAUTHORIZED', detail: x.error || `status ${x.res?.status}` };
  }, tries, pauseMs);
  const crash = await retry(async () => {
    const x = await call(fetchImpl, `${PRODUCTION_URL}/api/crash`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    return { name: 'live crash route', ok: x.res?.status === 400 && parse(x.text)?.error === 'BAD_REQUEST', detail: x.error || `status ${x.res?.status}` };
  }, tries, pauseMs);
  return { ok: r.ok && crash.ok, checks: [r, crash] };
}
