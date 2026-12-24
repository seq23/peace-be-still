// The time limit on every call the app makes. React Native's fetch has none of its own on Android, so a server that
// never answers, or a reply that never finishes, would otherwise hold a screen for good.

export class ChatError extends Error { override name = 'ChatError'; }

/** How long a send or a written night waits: a model answers these, and a real answer took 52 s. */
export const CHAT_WAIT_MS = 90_000;
/** A call with no model to wait for (report, delete, what she can listen to): it gives up sooner. */
export const CALL_WAIT_MS = 30_000;

/** Runs `run` for at most `waitMs`, then gives up with ChatError('timeout'); the signal stops its requests.
 *  `gaveUp` is the caller's own signal (a screen she left): it stops them too. */
export async function within<R>(waitMs: number, run: (signal: AbortSignal) => Promise<R>, gaveUp?: AbortSignal | null): Promise<R> {
  const stop = new AbortController();
  if (gaveUp?.aborted) stop.abort();
  else gaveUp?.addEventListener('abort', () => stop.abort(), { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, fail) => { timer = setTimeout(() => { fail(new ChatError('timeout')); stop.abort(); }, waitMs); });
  try { return await Promise.race([run(stop.signal), late]); } finally { clearTimeout(timer); }
}
