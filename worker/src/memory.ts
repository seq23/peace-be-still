// Paid chat memory: a short summary of what she is carrying, at most 1,000 characters, under
// the anonymous install id. Never saved on a day the crisis layer fired for this device, and
// never when the summary itself trips the crisis floor. Shown and deleted in Settings ("What the chat remembers") or by the cron
// 30 days after paid_until (privacy policy, "Paid chat memory").
import { floor } from './crisis';

export const MEMORY_MAX = 1000;
const DAY = 86400_000;

export async function readMemory(db: D1Database, installId: string): Promise<string | null> {
  const row = await db.prepare('SELECT summary FROM chat_memory WHERE install_id = ?').bind(installId).first<{ summary: string }>();
  return row?.summary ?? null;
}

/** `now` is when the message arrived, not when its summary finished writing: a delete since then drops this write. */
export async function saveMemory(db: D1Database, args: { installId: string; day: string; summary: string; paidUntil: number | null; now: number }): Promise<'saved' | 'crisis' | 'empty' | 'deleted'> {
  const summary = args.summary.trim().slice(0, MEMORY_MAX);
  if (!summary) return 'empty';
  const f = floor([{ role: 'user', text: summary }]);
  if (f.sure || f.ambiguous) return 'crisis';
  const fired = await db.prepare('SELECT crisis FROM chat_device_day WHERE day = ? AND device = ?').bind(args.day, args.installId).first<{ crisis: number }>();
  if (fired?.crisis) return 'crisis';
  // One statement, so no delete and no under-13 mark can land between the check and the write.
  const written = await db.prepare('INSERT INTO chat_memory (install_id, summary, updated_at, paid_until) SELECT ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM chat_forgotten WHERE install_id = ? AND at >= ?) AND NOT EXISTS (SELECT 1 FROM chat_said_minor WHERE install_id = ? AND under13 = 1 AND cleared_at IS NULL) ON CONFLICT(install_id) DO UPDATE SET summary = excluded.summary, updated_at = excluded.updated_at, paid_until = excluded.paid_until')
    .bind(args.installId, summary, args.now, args.paidUntil ?? args.now + 365 * DAY, args.installId, args.now, args.installId).run();
  return written.meta.changes ? 'saved' : 'deleted';
}

/** "Delete memory" removes the summary and her install's answer shapes (keyed hashes, quality/variety.ts), and notes
 *  when, so a summary still being written for an earlier message is not saved after it. */
export async function deleteMemory(db: D1Database, installId: string, now = Date.now()): Promise<void> {
  await db.batch([
    db.prepare('INSERT OR REPLACE INTO chat_forgotten (install_id, at) VALUES (?, ?)').bind(installId, now),
    db.prepare('DELETE FROM chat_memory WHERE install_id = ?').bind(installId),
    db.prepare('DELETE FROM answer_shape WHERE scope = ?').bind(installId),
  ]);
}

/** Mark today's row for this device: the crisis layer fired, so nothing is remembered today. */
export async function markCrisis(db: D1Database, day: string, installId: string, conversation: string, now: number): Promise<void> {
  await db.prepare('INSERT INTO chat_device_day (day, device, conversation, messages, first_msg_at, crisis) VALUES (?, ?, ?, 0, ?, 1) ON CONFLICT(day, device) DO UPDATE SET crisis = 1')
    .bind(day, installId, conversation, now).run();
}
