// A chat shot that must ask again does so as a NEW install. A free install gets one conversation a day
// (worker/migrations/0001_chat_limits.sql, CHAT_CONVERSATION_LIMIT), so "+ New chat" on the same install is
// walled ("0 / 5 left", no input box) and the retry can never answer (store-shots run 46440456780, 30 Nov 2026).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The app's own key (app/src/chat/api.ts), read from its source so a rename there cannot leave this behind.
const api = readFileSync(fileURLToPath(new URL('../../app/src/chat/api.ts', import.meta.url)), 'utf8');
export const TOKEN_KEY = /const TOKEN_KEY = '([^']+)'/.exec(api)?.[1];
if (!TOKEN_KEY) throw new Error('NAMED STOP [TOKEN_KEY_UNREAD] app/src/chat/api.ts no longer defines TOKEN_KEY');

/** Forgets this page's chat install (its saved token) and reloads, so the next message fetches a new token: a new
 *  install id with its own conversation and its own day. Everything else the shot seeded stays. */
export async function asNewInstall(page) {
  await page.evaluate((key) => localStorage.removeItem(key), TOKEN_KEY);
  await page.reload({ waitUntil: 'load', timeout: 60000 });
}

// A "busy" answer is Workers AI rate-limiting or out of capacity (worker/src/providers/workers-ai.ts: 429/3040).
// Its limits are per minute, and the three store-shot jobs ask at once, so the waits between attempts must span
// more than a full minute; 5 s + 10 s did not (run 46447658817, 30 Nov 2026: 4 shots busy on every attempt).
export const CHAT_ATTEMPTS = 5;
export const retryWaitMs = (attempt) => 15000 * attempt; // 15 + 30 + 45 + 60 s = 150 s across the retries

// A chat shot replays the real answer the live Worker already gave that shot (chat/live.json, saved by record.mjs from
// a run's shots.json), never asking the live models again. Asking live spent the same free daily allowance real people
// chat on: 30 Nov 2026 the free rungs were used up (Gemini 400 of 400, Workers AI 5 of 5) and 99 messages answered
// "busy", and store-shots run 46454473043 timed out on busy and then no answer. Only a shot with no recording, or
// whose question changed since, asks live (and its answer can then be recorded).
export const RECORDED_URL = new URL('chat/live.json', import.meta.url);
/** The recorded answer for this shot when it is a real answer to this exact question, else null (ask live). */
export function recordedFor(book, id, question) {
  const r = book?.[id];
  const a = r?.response;
  return r && r.question === question && a?.kind === 'answer' && a.ai === true && typeof a.text === 'string' && a.text.trim() ? a : null;
}
/** The answer as a store picture shows it: with no count, so the app draws no "N of 5 messages left today" line in
 *  the picture. The app itself is unchanged; it takes a null count as "not counted" (app/src/chat/contract.ts). */
export const uncounted = (response) => ({ ...response, remaining: null, limit: null });
/** Folds runs' shots.json logs into the book: a clean real answer (kind answer, no errors on the shot) replaces the
 *  older one; a replayed answer is never recorded again as if it were new. */
export function fold(book, runs) {
  const out = { ...book };
  for (const { run, log } of runs) for (const s of log ?? []) {
    if (!s.question || s.replayed || (s.errors ?? []).length) continue;
    const a = s.answer;
    if (!(a?.kind === 'answer' && a.ai === true && typeof a.text === 'string' && a.text.trim())) continue;
    out[s.id] = { asked: run, note: 'TEST: store screenshot question, real answer from the live chat worker', question: s.question, response: a };
  }
  return Object.fromEntries(Object.keys(out).sort().map(k => [k, out[k]]));
}
