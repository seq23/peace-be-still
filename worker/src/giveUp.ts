/** A message her phone gave up on costs her nothing (her ruling 23 Dec 2026). request.signal aborts when the
 *  caller disconnects (Workers, compatibility date 2026-11-17 and later). Her message (free day or plan) and a
 *  teen's one answer come back, and the same words sent again are not a repeat (controls.ts), at most
 *  ABORT_REFUNDS_DAILY times a day per install. Only the server's own signal says she gave up: nothing the
 *  request claims. Never the network, app-wide or model caps: the model call really happened. Nothing of the
 *  message or the answer is kept. */
import { forgetWords } from './controls';
import { deviceRefund, logCode } from './counts';

export const ABORT_REFUNDS_DAILY = 3;

export function giveUpRefund(db: D1Database, ctx: ExecutionContext, day: string, install: string, releaseTeenAnswer: () => Promise<void>) {
  let closed = false; // her reply left, or no model answered and the caller gives the message back
  let teenHeld = false;
  let refund: Promise<boolean> | null = null; // true: the abort gave her message back
  let sent: { hash: string | null }; // set by watch, before any abort can be heard
  const releaseTeen = async () => {
    if (!teenHeld) return;
    teenHeld = false; // before the await: the slot is given back once
    await releaseTeenAnswer();
  };
  const giveBack = async (): Promise<boolean> => {
    try {
      // The day's cap is claimed in one write BEFORE anything is given back: two aborts can never share a place.
      const place = await db.prepare('INSERT INTO chat_short_day (day, device, n) VALUES (?, ?, 1) ON CONFLICT(day, device) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n')
        .bind(day, `abort:${install}`, ABORT_REFUNDS_DAILY).first();
      if (place === null) return false;
      // One write: her message comes back and its words stop counting as sent before.
      await db.batch([deviceRefund(db, day, install, 1), forgetWords(db, day, install, sent.hash)]);
    } catch { logCode('CHAT_ABORT_REFUND_FAILED'); return false; }
    await releaseTeen();
    return true;
  };
  const gone = () => {
    if (closed || refund) return;
    refund = giveBack();
    ctx.waitUntil(refund);
  };
  return {
    /** Call once her message is counted. `hash` is throttle()'s for this message. */
    watch(signal: AbortSignal, message: { hash: string | null }) {
      sent = message;
      if (signal.aborted) gone();
      else signal.addEventListener('abort', gone, { once: true });
    },
    /** The reply is leaving: from here on an abort gives nothing back. */
    delivered() { closed = true; },
    /** A teen's one answer was claimed for this message (it goes straight back if she had already given up). */
    async holdTeen() {
      teenHeld = true;
      if (refund && await refund) await releaseTeen();
    },
    releaseTeen,
    /** No model answered, so the caller gives the message back. True: an abort already gave her own message back. */
    async unanswered(): Promise<boolean> {
      closed = true;
      return refund ? await refund : false;
    },
  };
}
