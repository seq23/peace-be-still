// A row on Boss OS's Open Loops list, so a problem is seen and not only logged. Codes only: never an
// install id, a plan or anything a person wrote.
import { logCode } from './counts';

const OPEN_LOOPS_INTAKE = 'https://boss.sequoiataylor.com/api/boss/open-loops/intake';
export type LoopRow = { stop: string; title: string; next_step: string };

/** False only when the row did not get there and it is worth trying again (no token is not: nothing
 *  will change until the secret is put). */
export async function fileLoop(env: { BOSS_OPEN_LOOPS_TOKEN?: string }, fetcher: typeof fetch, row: LoopRow, timeoutMs = 8000): Promise<boolean> {
  if (!env.BOSS_OPEN_LOOPS_TOKEN) { logCode('OPEN_LOOPS_TOKEN_MISSING'); return true; }
  try {
    const r = await fetcher(OPEN_LOOPS_INTAKE, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.BOSS_OPEN_LOOPS_TOKEN}` },
      body: JSON.stringify({ repo: 'seq23/peace-be-still', business: 'spry', owner: 'claude', finish_line: 'Peace Be Still: live in both stores, selling', ...row }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!r.ok) logCode('OPEN_LOOPS_REFUSED');
    return r.ok;
  } catch { logCode('OPEN_LOOPS_UNREACHABLE'); return false; }
}
