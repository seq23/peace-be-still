// Paid status is verified on the server with RevenueCat, never taken from the app. The app's
// RevenueCat app user id is the install id inside the signed token (phase 5 logs in with it).
// Cached in D1 for an hour. No key or RevenueCat down = free (fail closed), counted and logged.
// Only a purchase from a store that takes real money (or a promotional grant, e.g. App Review's)
// counts: RevenueCat's own `store` field on the purchase behind the entitlement decides. A RevenueCat
// Test Store purchase (free, made with a test key) or a store we do not know is free here, so a
// leaked test key never unlocks paid chat (PAID_STORE_REFUSED, counted as paid_store_refused).
// A reply we cannot read (no `subscriber`, or an entitlement with no purchase behind it) is unknown,
// never a verdict: the cached answer stands as in an outage (free with no cache), only its checked_at
// moves so the hourly memory recheck goes on to the next member (PAID_STORE_UNKNOWN, paid_store_unknown).
import { bumpStatement, logCode } from './counts';
import { centralDay } from './day';

export type Paid = { paid: boolean; paidUntil: number | null };
const HOUR = 3600_000;
const DAY = 24 * HOUR;
// RevenueCat REST v1 `store` values that are real money or a grant from the dashboard. Anything else
// (test_store, a store added later, a missing field) is not paid until it is named here on purpose.
const PAID_STORES = new Set(['app_store', 'mac_app_store', 'play_store', 'promotional']);
type Purchase = { store?: string; purchase_date?: string };
type Subscriber = {
  entitlements?: Record<string, { expires_date?: string | null; grace_period_expires_date?: string | null; product_identifier?: string; purchase_date?: string }>;
  subscriptions?: Record<string, Purchase>;
  non_subscriptions?: Record<string, Purchase[]>;
};

/** The store of the purchase that backs this entitlement (its product), or null when RevenueCat names none. */
function backingStore(sub: Subscriber, productId: string | undefined, entPurchased: string | undefined): string | null {
  if (!productId) return null;
  const s = sub.subscriptions?.[productId];
  if (s) return s.store ?? null;
  const one = sub.non_subscriptions?.[productId];
  if (!one?.length) return null;
  const match = one.find(p => p.purchase_date === entPurchased) ?? one[one.length - 1];
  return match.store ?? null;
}

type Cached = { paid: number; paid_until: number | null; checked_at: number };
const fromCache = (c: Cached, now: number): Paid => ({ paid: c.paid === 1 && (c.paid_until === null || c.paid_until > now), paidUntil: c.paid_until });

export async function paidStatus(env: Env, installId: string, now: number, fetcher: typeof fetch = fetch): Promise<Paid & { source: 'cache' | 'revenuecat' | 'stop' | 'unknown' }> {
  const cached = await env.DB.prepare('SELECT paid, paid_until, checked_at FROM chat_entitlement WHERE install_id = ?').bind(installId).first<Cached>();
  if (cached && now - cached.checked_at < HOUR) return { ...fromCache(cached, now), source: 'cache' };
  if (!env.REVENUECAT_SECRET_KEY) {
    logCode('REVENUECAT_SECRET_KEY_MISSING');
    return { paid: false, paidUntil: null, source: 'stop' };
  }
  let paid = false; let paidUntil: number | null = null; let unknown = false; let refused = false;
  try {
    const res = await fetcher(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(installId)}`, {
      headers: { authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`, accept: 'application/json' }, signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    const body = (await res.json()) as { subscriber?: Subscriber } | null;
    const sub = body && typeof body === 'object' ? body.subscriber : undefined;
    // No subscriber at all (`{}`) is not "she has no plan": RevenueCat always names the subscriber.
    let ent: NonNullable<Subscriber['entitlements']>[string] | undefined;
    if (!sub || typeof sub !== 'object') unknown = true;
    else ent = sub.entitlements?.[env.REVENUECAT_ENTITLEMENT];
    if (ent && sub) {
      const store = backingStore(sub, ent.product_identifier, ent.purchase_date);
      if (!store) { unknown = true; ent = undefined; }
      else if (!PAID_STORES.has(store)) { logCode('PAID_STORE_REFUSED', { store }); refused = true; ent = undefined; }
    }
    if (ent) {
      const ends = [ent.expires_date, ent.grace_period_expires_date].filter((d): d is string => !!d).map(d => Date.parse(d)).filter(Number.isFinite);
      paidUntil = ent.expires_date === null ? null : ends.length ? Math.max(...ends) : null;
      paid = ent.expires_date === null || (paidUntil !== null && paidUntil > now);
    }
  } catch {
    logCode('REVENUECAT_UNAVAILABLE');
    if (cached) return { ...fromCache(cached, now), source: 'cache' };
    return { paid: false, paidUntil: null, source: 'stop' };
  }
  if (unknown) {
    // The cached verdict stands (free with no cache); paid and paid_until are never written and the
    // memory clock is never touched. Only checked_at moves (a free row when there was none), so the
    // same rows do not fill the hourly recheck's batch and stop it reaching anyone else.
    logCode('PAID_STORE_UNKNOWN');
    await env.DB.batch([
      env.DB.prepare('INSERT INTO chat_entitlement (install_id, paid, paid_until, checked_at) VALUES (?, 0, NULL, ?) ON CONFLICT(install_id) DO UPDATE SET checked_at = excluded.checked_at').bind(installId, now),
      bumpStatement(env.DB, centralDay(now), 'paid_store_unknown'),
    ]);
    return { ...(cached ? fromCache(cached, now) : { paid: false, paidUntil: null }), source: 'unknown' };
  }
  await env.DB.batch([
    env.DB.prepare('INSERT INTO chat_entitlement (install_id, paid, paid_until, checked_at) VALUES (?, ?, ?, ?) ON CONFLICT(install_id) DO UPDATE SET paid = excluded.paid, paid_until = excluded.paid_until, checked_at = excluded.checked_at')
      .bind(installId, paid ? 1 : 0, paidUntil, now),
    // Memory lives until 30 days after the paid plan ends; keep its clock current. Paid: the plan's
    // end (a lifetime plan: a year out, renewed by every check). Not paid (lapsed, refunded,
    // revoked): the plan ended at its expiry, or now if RevenueCat no longer names one.
    paid
      ? env.DB.prepare('UPDATE chat_memory SET paid_until = ? WHERE install_id = ?').bind(paidUntil ?? now + 365 * DAY, installId)
      : env.DB.prepare('UPDATE chat_memory SET paid_until = min(paid_until, ?) WHERE install_id = ?').bind(paidUntil ?? now, installId),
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
