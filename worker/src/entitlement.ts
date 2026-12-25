// Paid status is verified on the server with RevenueCat, never taken from the app. The app's
// RevenueCat customer id is the install id inside the signed token (phase 5 logs in with it).
// One read per person, kept in D1: a paid answer for an hour, a "no plan" answer for five minutes (so
// a fresh purchase is not free for an hour), so one chat message is not one call.
// Only a purchase from a store that takes real money (or a promotional grant, e.g. App Review's)
// counts: RevenueCat's own `store` field on the subscription decides. A RevenueCat Test Store purchase
// (free, made with a test key) or a store we do not know is free here, so a leaked test key never
// unlocks paid chat (PAID_STORE_REFUSED, counted as paid_store_refused). Apple's and Google's sandbox
// purchases (TestFlight, store review) come with their store's name and unlock as they do in the app.
// RevenueCat's `gives_access` decides whether a plan is on: true in a trial or a grace period, false
// once expired, refunded, paused or in billing retry.
// A read that fails (no key, an error status, a timeout, a reply we cannot read) is never a verdict:
// the cached answer stands, a plan we once verified as paid is kept up to 72 hours past its end, and
// with no cache she is free. The status code is logged and counted, and several failures in a row
// file an Open Loops row. A customer RevenueCat has never seen is "no plan", not a failure.
// Copied from: aplayer-mode services/api/src/billing.ts @ 40c34ed
import { bumpStatement, logCode, reserve } from './counts';
import { centralDay } from './day';
import { fileLoop } from './openloops';
import { noSuchCustomer, rcFetch } from './revenuecat';

/** unread: the check failed, so "not paid" here means "could not check". */
export type Paid = { paid: boolean; paidUntil: number | null; unread?: true };
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const CACHE_PAID = HOUR;
const CACHE_NO_PLAN = 5 * 60_000;
/** How long past its end a verified plan is kept while RevenueCat cannot be read (a renewal in an outage). */
const UNREAD_GRACE = 72 * HOUR;
const READ_ALARM_AFTER = 5;
/** Failed reads in one Central day that raise the same alarm, however many good reads fell between them. */
const READ_ALARM_DAY = 20;
// RevenueCat `store` values that are real money or a grant from the dashboard. Anything else
// (test_store, a store added later, a missing field) is not paid until it is named here on purpose.
const PAID_STORES = new Set(['app_store', 'mac_app_store', 'play_store', 'promotional']);

type Subscription = {
  store?: unknown; gives_access?: unknown;
  current_period_ends_at?: number | null; ends_at?: number | null;
  entitlements?: { items?: { id?: unknown }[] };
};
type Read = { paid: boolean; paidUntil: number | null; refused: boolean };
class Unread extends Error {
  constructor(readonly status: string) { super(status); }
}

async function readPlan(env: Env, installId: string, now: number, fetcher: typeof fetch): Promise<Read> {
  let path: string | null = `/customers/${encodeURIComponent(installId)}/subscriptions?limit=100`;
  const ends: (number | null)[] = [];
  let refused = false;
  let lastEnd: number | null = null; // when a plan that no longer gives access ended
  for (let page = 0; path; page++) {
    if (page === 5) throw new Unread('body');
    const res: Response = await rcFetch(env, fetcher, path);
    if (await noSuchCustomer(res)) return { paid: false, paidUntil: null, refused: false };
    if (!res.ok) throw new Unread(String(res.status));
    const body = (await res.json().catch(() => null)) as { items?: Subscription[]; next_page?: string | null } | null;
    if (!body || !Array.isArray(body.items)) throw new Unread('body');
    for (const sub of body.items) {
      if (typeof sub?.gives_access !== 'boolean') throw new Unread('body');
      const times = [sub.ends_at, sub.current_period_ends_at].filter((t): t is number => typeof t === 'number' && Number.isFinite(t));
      if (!sub.gives_access) {
        // An ended plan can list no entitlement; ours is the only one we sell, so its end is her plan's end.
        if (times.length && typeof sub.store === 'string' && PAID_STORES.has(sub.store)) lastEnd = Math.max(lastEnd ?? 0, Math.min(times[0]!, now));
        continue;
      }
      const held = sub.entitlements?.items;
      if (!Array.isArray(held)) throw new Unread('body');
      if (!held.some(e => e?.id === env.REVENUECAT_ENTITLEMENT_ID)) continue;
      if (typeof sub.store !== 'string') throw new Unread('body');
      if (!PAID_STORES.has(sub.store)) { logCode('PAID_STORE_REFUSED', { store: sub.store }); refused = true; continue; }
      // Access with its end already past is a grace period: it holds for the next day, then is read again.
      const end = times.length ? Math.max(...times) : null;
      ends.push(end !== null && end <= now ? now + DAY : end);
    }
    path = body.next_page || null;
  }
  if (!ends.length) return { paid: false, paidUntil: lastEnd, refused };
  return { paid: true, paidUntil: ends.includes(null) ? null : Math.max(...(ends as number[])), refused: false };
}

type Cached = { paid: number; paid_until: number | null; checked_at: number };
const fromCache = (c: Cached, now: number): Paid => ({ paid: c.paid === 1 && (c.paid_until === null || c.paid_until > now), paidUntil: c.paid_until });
/** The answer while RevenueCat cannot be read: a verified plan is kept a while past its end. */
const whileUnread = (c: Cached, now: number): Paid => ({ paid: c.paid === 1 && (c.paid_until === null || c.paid_until + UNREAD_GRACE > now), paidUntil: c.paid_until });
const fresh = (c: Cached, now: number): boolean => c.paid === 1
  ? now - c.checked_at < CACHE_PAID && (c.paid_until === null || c.paid_until > now)
  : now - c.checked_at < CACHE_NO_PLAN;

/** Keeps the status code (only the code) and files one Open Loops row a day: after several failures in a row, or many in one day. */
async function noteReadFailure(env: Env, now: number, status: string, fetcher: typeof fetch): Promise<void> {
  logCode('REVENUECAT_UNAVAILABLE', { status });
  try {
    const day = centralDay(now);
    const results = await env.DB.batch<{ n: number }>([
      env.DB.prepare('INSERT INTO chat_counts (day, metric, n) VALUES (?, ?, 1) ON CONFLICT(day, metric) DO UPDATE SET n = n + 1 RETURNING n').bind(day, 'paid_read_streak'),
      bumpStatement(env.DB, day, `paid_read_failed_${status}`),
      env.DB.prepare('INSERT INTO chat_counts (day, metric, n) VALUES (?, ?, 1) ON CONFLICT(day, metric) DO UPDATE SET n = n + 1 RETURNING n').bind(day, 'paid_reads_failed'),
    ]);
    const streak = results[0]?.results[0]?.n ?? 0;
    const today = results[2]?.results[0]?.n ?? 0;
    if ((streak < READ_ALARM_AFTER && today < READ_ALARM_DAY) || !(await reserve(env.DB, day, 'paid_read_alarm', 1))) return;
    const sent = await fileLoop(env, fetcher, {
      stop: 'REVENUECAT_UNAVAILABLE',
      title: 'Peace Be Still: the chat server cannot read who has paid',
      next_step: `RevenueCat reads are failing: ${streak} in a row, ${today} today (code ${status}). While a read fails, a plan already verified is kept; anyone else gets free chat only on her own free-chat yes, otherwise the could-not-check-your-plan words, and is not asked to buy. Check the key with scripts/revenuecat-probe.mjs.`,
    }, 3000);
    if (!sent) await env.DB.prepare('UPDATE chat_counts SET n = 0 WHERE day = ? AND metric = ?').bind(day, 'paid_read_alarm').run();
  } catch { logCode('PAID_READ_ALARM_FAILED'); }
}

export async function paidStatus(env: Env, installId: string, now: number, fetcher: typeof fetch = fetch): Promise<Paid & { source: 'cache' | 'revenuecat' | 'stop' | 'unknown' }> {
  const cached = await env.DB.prepare('SELECT paid, paid_until, checked_at FROM chat_entitlement WHERE install_id = ?').bind(installId).first<Cached>();
  if (cached && fresh(cached, now)) return { ...fromCache(cached, now), source: 'cache' };
  let read: Read;
  try {
    if (!env.REVENUECAT_SECRET_KEY) throw new Unread('no_key');
    read = await readPlan(env, installId, now, fetcher);
  } catch (e) {
    const status = e instanceof Unread ? e.status : 'network';
    await noteReadFailure(env, now, status, fetcher);
    const stood = cached ? whileUnread(cached, now) : { paid: false, paidUntil: null };
    // A reply we could not read: only checked_at moves (a free row when there was none), so the same
    // rows do not fill the hourly recheck's batch and stop it reaching anyone else. paid and
    // paid_until are never written and the memory clock is never touched.
    if (status === 'body') {
      // A row with no plan is left already stale for chat, so her next message reads again.
      await env.DB.prepare('INSERT INTO chat_entitlement (install_id, paid, paid_until, checked_at) VALUES (?, 0, NULL, ?) ON CONFLICT(install_id) DO UPDATE SET checked_at = CASE WHEN paid = 1 THEN ? ELSE excluded.checked_at END').bind(installId, now - CACHE_NO_PLAN, now).run();
      return { ...stood, source: 'unknown', unread: true };
    }
    return { ...stood, source: cached ? 'cache' : 'stop', unread: true };
  }
  const { paid, paidUntil, refused } = read;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO chat_entitlement (install_id, paid, paid_until, checked_at) VALUES (?, ?, ?, ?) ON CONFLICT(install_id) DO UPDATE SET paid = excluded.paid, paid_until = excluded.paid_until, checked_at = excluded.checked_at')
      .bind(installId, paid ? 1 : 0, paidUntil, now),
    // Memory lives until 30 days after the paid plan ends; keep its clock current. Paid: the plan's
    // end (a lifetime plan: a year out, renewed by every check). Not paid (lapsed, refunded,
    // revoked): the plan ended at its end, or now if RevenueCat no longer names one.
    paid
      ? env.DB.prepare('UPDATE chat_memory SET paid_until = ? WHERE install_id = ?').bind(paidUntil ?? now + 365 * DAY, installId)
      : env.DB.prepare('UPDATE chat_memory SET paid_until = min(paid_until, ?) WHERE install_id = ?').bind(paidUntil ?? now, installId),
    env.DB.prepare('UPDATE chat_counts SET n = 0 WHERE day = ? AND metric = ?').bind(centralDay(now), 'paid_read_streak'),
    ...(refused ? [bumpStatement(env.DB, centralDay(now), 'paid_store_refused')] : []),
  ]);
  return { paid, paidUntil, source: 'revenuecat' };
}

/** Hourly: re-asks RevenueCat about memory rows not checked in the last day, so memory goes 30 days
 *  after the plan ends even when she never opens chat again (a refund, a lapsed or revoked plan). */
export async function recheckMemory(env: Env, now: number, fetcher: typeof fetch = fetch, batch = 25): Promise<number> {
  const due = (await env.DB.prepare('SELECT m.install_id AS id FROM chat_memory m LEFT JOIN chat_entitlement e ON e.install_id = m.install_id WHERE e.install_id IS NULL OR e.checked_at < ? ORDER BY m.updated_at LIMIT ?')
    .bind(now - DAY, batch).all<{ id: string }>()).results;
  let checked = 0;
  for (const { id } of due) {
    if ((await paidStatus(env, id, now, fetcher)).source === 'stop') break;
    checked++;
  }
  return checked;
}
