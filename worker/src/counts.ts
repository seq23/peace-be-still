// Daily totals, never text and never ids (QUALITY: regenerated, fallback, red_line, crisis; plus
// per-rung ok/fail/429 and model calls). Logs carry codes only.
export async function bump(db: D1Database, day: string, metric: string, by = 1): Promise<void> {
  await bumpStatement(db, day, metric, by).run();
}
/** The same count as bump, as a statement for a batch that must write it together with other rows. */
export function bumpStatement(db: D1Database, day: string, metric: string, by = 1): D1PreparedStatement {
  return db.prepare('INSERT INTO chat_counts (day, metric, n) VALUES (?, ?, ?) ON CONFLICT(day, metric) DO UPDATE SET n = n + excluded.n').bind(day, metric, by);
}
/** Takes one unit of a daily allowance; false when it is used up. Atomic under concurrency. */
export async function reserve(db: D1Database, day: string, metric: string, cap: number): Promise<boolean> {
  if (!(cap > 0)) return false;
  const row = await db.prepare('INSERT INTO chat_counts (day, metric, n) VALUES (?, ?, 1) ON CONFLICT(day, metric) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n')
    .bind(day, metric, cap).first<{ n: number }>();
  return row !== null;
}
export function logCode(code: string, extra: Record<string, string | number | boolean> = {}): void {
  console.log(JSON.stringify({ code, ...extra }));
}
/** Our own capture or test run: x-pbs-test-key equals the CHAT_TEST_KEY secret (16+ characters). Anything else,
 *  a forged, empty or short key included, is a normal user. */
export function testTraffic(request: Request, env: { CHAT_TEST_KEY?: string }): boolean {
  const key = env.CHAT_TEST_KEY ?? '';
  if (key.length < 16) return false;
  const given = new TextEncoder().encode(request.headers.get('x-pbs-test-key') ?? '');
  const want = new TextEncoder().encode(key);
  return given.byteLength === want.byteLength && crypto.subtle.timingSafeEqual(given, want);
}
/** Runs one chat_admission insert. A test message (testTraffic) is admitted and counted per device and IP like
 *  anyone, but the trigger's +1 to the app-wide free day (chat_global_day) is taken back in the same transaction,
 *  so real people never meet it (30 Nov 2026: six screenshot runs used 110 of the day's 220). Pass a test message
 *  an uncapped global limit too, so it is never refused by a day real people used up. */
export async function admit(db: D1Database, insert: D1PreparedStatement, day: string, test: boolean): Promise<void> {
  if (!test) { await insert.run(); return; }
  await db.batch([insert, db.prepare('UPDATE chat_global_day SET messages = max(0, messages - 1) WHERE day = ?').bind(day), bumpStatement(db, day, 'test_admitted')]);
}
export const deviceRefund = (db: D1Database, day: string, device: string, n: number) =>
  db.prepare('UPDATE chat_device_day SET messages = max(0, messages - ?) WHERE day = ? AND device = ?').bind(n, day, device);
/** Gives back messages admitted but never answered (busy, or every rung out): she is not charged for them.
 *  Chat and "Write your own night" share it (one write is SCENE_MESSAGE_COST messages). */
export async function refundMessage(db: D1Database, day: string, device: string | null, hash: string, n = 1, global = true): Promise<void> {
  // global false: a test message (index.ts testTraffic) never took from the app-wide day, so it gives nothing back to it.
  await db.batch([
    ...(device === null ? [] : [deviceRefund(db, day, device, n)]), // null: hers is already back (giveUp.ts)
    db.prepare('UPDATE chat_ip_day SET messages = max(0, messages - ?) WHERE day = ? AND ip_hash = ?').bind(n, day, hash),
    ...(global ? [db.prepare('UPDATE chat_global_day SET messages = max(0, messages - ?) WHERE day = ?').bind(n, day)] : []),
  ]);
}
