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
