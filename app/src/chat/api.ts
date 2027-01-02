// The app's side of chat: the install token, sending a message, reporting an answer and deleting chat memory.
// The base URL is ONE config value. Under 13 no chat call is ever made (buildChatRequest is null and the Chat tab is
// hidden) and no install id is made. The one call for a child is a delete: a note saved before her age was corrected.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { aiOpen, dayKey, type Age, type Settings } from '../model';
import { CALL_WAIT_MS, CHAT_WAIT_MS, ChatError, within } from '../net';
import { savedRules } from '../parent/aiGate';
import { buildChatRequest, type ChatResponse, type ChatTurn } from './contract';
import { deviceCheckToken } from './devicecheck';

export const CHAT_API = process.env.EXPO_PUBLIC_CHAT_API ?? 'https://peacebestillapp.com/api';
const TOKEN_KEY = 'peace-be-still-chat-token';
/** Tokens she was given before she corrected her age. The memory note under one is deleted here, and kept trying until
 *  the server confirms it or refuses the token for good. */
const FORGET_KEY = 'peace-be-still-chat-forget';
export const DISCLOSURE_KEY = 'peace-be-still-chat-disclosure-v2';

export { CALL_WAIT_MS, CHAT_WAIT_MS, ChatError };

/** The token request has no model in it: it gives up sooner, and every other signed call shares this limit. */
export const TOKEN_WAIT_MS = 45_000;
export const CLOCK_WAIT_MS = 4_000;
/** From here a wait shows the "still writing" line, and a failure is no longer called a connection problem. */
export const STILL_WRITING_MS = 15_000;

/** The note for a send that did not get through. "Couldn't reach us" only when the request itself failed at once:
 *  a wait that ran out, a server error or a late drop is not known to be the connection. */
export function sendErrorKey(error: unknown, waitedMs: number) {
  if (error instanceof ChatError) return error.message === 'slow' ? 'chat.error.slow' as const : error.message === 'network' ? 'chat.error.network' as const : 'chat.error.noAnswer' as const;
  // A SyntaxError means something answered, so the connection did not fail.
  return waitedMs < STILL_WRITING_MS && !(error instanceof SyntaxError) ? 'chat.error.offline' as const : 'chat.error.noAnswer' as const;
}

type Saved = { token: string; age: Age; installId?: string };
const saved = async () => JSON.parse((await AsyncStorage.getItem(TOKEN_KEY)) ?? 'null') as Saved | null;

/** Her token. After 30 days it is RENEWED for the same install id (her RevenueCat id and her memory
 *  key), never replaced by a new id; a new id is made only for a first chat or a new age band. */
const tokenRequests = new Map<Age, Promise<string>>();

// One shared request per age, with its own limit. `gaveUp` is the waiting send's signal: a request it stops waiting
// for is forgotten at that moment, so the next send asks afresh instead of being handed the stuck one.
function token(age: Age, fetcher: typeof fetch, refresh = false, waitMs = TOKEN_WAIT_MS, gaveUp?: AbortSignal): Promise<string> {
  let request = tokenRequests.get(age);
  if (!request) {
    const made: Promise<string> = within(waitMs, signal => fetchToken(age, fetcher, refresh, signal)).finally(() => forget(age, made));
    tokenRequests.set(age, (request = made));
  }
  const waiting = request;
  gaveUp?.addEventListener('abort', () => forget(age, waiting), { once: true });
  return waiting;
}

/** Only the request itself is removed, never a newer one that has taken its place. */
const forget = (age: Age, request: Promise<string>) => { if (tokenRequests.get(age) === request) tokenRequests.delete(age); };

/** The tokens still to be deleted. A list that cannot be read throws: it is never taken for an empty one. One that
 *  reads but does not parse (cut off half way) gives up every token still in it, so the next write keeps them. */
const toForget = async (): Promise<string[]> => {
  const stored = (await AsyncStorage.getItem(FORGET_KEY)) ?? '[]';
  try {
    const list = JSON.parse(stored) as unknown;
    return Array.isArray(list) ? list.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return stored.match(/[\w-]{8,}\.[\w-]{8,}/g) ?? [];
  }
};

/** One after another, so two callers never interleave a read with a write. */
function inTurn() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(work: () => Promise<T>): Promise<T> => {
    const next = last.then(work);
    last = next.catch(() => {});
    return next;
  };
}
const storeTurn = inTurn(); // every write of her token and of the delete list
const deleteTurn = inTurn(); // the delete runs

/** Her age as the app now has it, and how many times it has changed since the app started. */
let phoneAge: Age | null = null;
let ageChanges = 0;

/** A token made for another age goes on the delete list and out of use (listed first: a kill half way loses nothing).
 *  Returns the age-change count the caller's own token must still match when it is saved. */
const useOnly = (age: Age) => storeTurn(async () => {
  if (phoneAge && phoneAge !== age) throw new ChatError('chat closed'); // left over from before a correction
  const old = await saved();
  if (old?.token && old.age !== age) {
    await AsyncStorage.setItem(FORGET_KEY, JSON.stringify([...new Set([...(await toForget()), old.token])]));
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
  return ageChanges;
});

/** The only write of her token. One asked for before an age change is never saved or used. */
const keep = (next: Saved, asked: number) => storeTurn(async () => {
  if (asked !== ageChanges) throw new ChatError('chat closed');
  await AsyncStorage.setItem(TOKEN_KEY, JSON.stringify(next));
  return next.token;
});

/** On app start and on each age change: the token made for another age is put aside, for a child too, and every note
 *  still waiting is deleted. null: her age is not known, so nothing is sent. */
export async function ageSettled(age: Age | null, fetcher: typeof fetch = fetch): Promise<void> {
  if (phoneAge && phoneAge !== age) { ageChanges++; tokenRequests.clear(); }
  phoneAge = age;
  if (!age) return;
  await useOnly(age).catch(() => {}); // storage failed: the next start does it
  await forgetOldNotes(fetcher);
}

/** A parent's mark, or the store's age range, that makes her younger is an age correction for the chat summary (privacy policy): the note saved
 *  so far goes on the delete list, on the change and on each start, and is retried like any other. The token stays:
 *  her paid plan is tied to its install id. */
export async function forgetForParent(fetcher: typeof fetch = fetch): Promise<void> {
  await storeTurn(async () => {
    const token = (await saved())?.token;
    if (token) await AsyncStorage.setItem(FORGET_KEY, JSON.stringify([...new Set([...(await toForget()), token])]));
  }).catch(() => {}); // storage failed: the next start does it
  await forgetOldNotes(fetcher);
}

let queued: Promise<void> | null = null;
/** Deletes the notes left under her earlier install ids. It never throws and no message waits for it: one the server did
 *  not confirm stays on the list for the next start or send. A 401 is final (the server will never take that token),
 *  so it comes off. At most one run waits behind the one going. */
export function forgetOldNotes(fetcher: typeof fetch = fetch): Promise<void> {
  return (queued ??= deleteTurn(async () => {
    queued = null;
    for (const old of await toForget().catch(() => [])) { // unreadable now: the next start or send
      try {
        const done = await within(CALL_WAIT_MS, async signal => {
          const res = await fetcher(`${CHAT_API}/memory`, { method: 'DELETE', headers: { authorization: `Bearer ${old}` }, signal });
          return res.status === 401 || (res.status === 200 && ((await res.json()) as { deleted?: unknown }).deleted === true);
        });
        if (done) await storeTurn(async () => AsyncStorage.setItem(FORGET_KEY, JSON.stringify((await toForget()).filter(t => t !== old))));
      } catch {
        // Offline or a late answer: still on the list.
      }
    }
  }));
}

async function fetchToken(age: Age, fetcher: typeof fetch, refresh: boolean, signal: AbortSignal): Promise<string> {
  const asked = await useOnly(age);
  const old = await saved();
  if ((await toForget().catch(() => [])).length) void forgetOldNotes(fetcher);
  if (old?.token) {
    if (!refresh && old.installId) return old.token;
    const res = await fetcher(`${CHAT_API}/token/renew`, { method: 'POST', headers: { authorization: `Bearer ${old.token}` }, signal });
    if (res.ok) {
      const { token: value, installId } = (await res.json()) as { token: string; installId: string };
      return keep({ token: value, age, installId }, asked);
    }
    if (res.status !== 401) throw new ChatError(res.status === 429 ? 'slow' : `renew ${res.status}`);
  }
  const res = await fetcher(`${CHAT_API}/token`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ age }), signal });
  if (res.status === 429) {
    const r = (await res.json().catch(() => null)) as { kind?: string } | null;
    throw new ChatError(r?.kind === 'network_limit' ? 'network' : 'slow');
  }
  if (!res.ok) throw new ChatError(`token ${res.status}`);
  const { token: value, installId } = (await res.json()) as { token: string; installId: string };
  return keep({ token: value, age, installId }, asked);
}

/** freeConsent: she said yes on the free-chat screen (free chat goes to a free AI service that may keep it).
 *  overflowConsent: a paid user said yes, today, to free chat (not private) after her private messages.
 *  Gives up after waitMs (token, send and reply together) with ChatError('timeout'). */
export async function sendChat(settings: Settings, conversation: string, messages: ChatTurn[], fetcher: typeof fetch = fetch, freeConsent = false, region: string | null = null, overflowConsent = false, waitMs = CHAT_WAIT_MS): Promise<ChatResponse> {
  const body = buildChatRequest(settings, conversation, messages, freeConsent, region, overflowConsent);
  const age = settings.age;
  if (!body || !age) throw new ChatError('chat closed');
  return within(waitMs, async signal => {
    if (!(await savedRules()).open) throw new ChatError('chat closed'); // inside the limit: a stuck read ends too
    for (const refresh of [false, true]) {
      const res = await fetcher(`${CHAT_API}/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${await token(age, fetcher, refresh, Math.min(waitMs, TOKEN_WAIT_MS), signal)}` },
        body: JSON.stringify(body),
        signal, // already aborted if the token came too late: nothing is sent after giving up
      });
      if (res.status === 401 && !refresh) continue; // expired: renew once, same install id
      if (res.status === 429) { const r = (await res.json().catch(() => null)) as Partial<ChatResponse> | null; if (r?.kind === 'limit') throw new ChatError('slow'); }
      if (!res.ok) throw new ChatError(`chat ${res.status}`);
      return (await res.json()) as ChatResponse;
    }
    throw new ChatError('unauthorized');
  });
}

/** A signed POST to another Worker route with her install token (Write your own night), renewed once on a 401
 *  for the same install id. Throws on a network failure or after waitMs; the caller reads the status. */
export async function authorizedPost(age: Age, path: string, body: unknown, fetcher: typeof fetch = fetch, waitMs = CHAT_WAIT_MS): Promise<Response> {
  if (age === 'child') throw new ChatError('closed');
  return within(waitMs, async signal => {
    // The one route here that makes AI write: adults only, and never with AI switched off. Reports stay open.
    if (path === '/own-night/scene') {
      const rules = await savedRules();
      if (!rules.open || (rules.age !== null && rules.age !== 'adult')) throw new ChatError('closed');
    }
    for (const refresh of [false, true]) {
      const res = await fetcher(`${CHAT_API}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${await token(age, fetcher, refresh, Math.min(waitMs, TOKEN_WAIT_MS), signal)}` },
        body: JSON.stringify(body),
        signal,
      });
      if (res.status === 401 && !refresh) continue;
      // The body is read inside the limit too: a reply that never finishes must not hold the screen.
      return new Response((await res.text()) || null, { status: res.status });
    }
    throw new ChatError('unauthorized');
  });
}

/** Whether support cleared this phone's age mark. Any failure keeps the mark. */
export async function ageMarkCleared(age: Age, fetcher: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await authorizedPost(age, '/age-mark', {}, fetcher);
    return res.status === 200 && ((await res.json()) as { cleared?: unknown } | null)?.cleared === true;
  } catch {
    return false;
  }
}

/** Whether this conversation is the install's private first chat. The Worker decides (Apple DeviceCheck,
 *  per-network and daily caps); any failure or slowness is "no": the normal free chat, with its consent. */
export async function askFirstPrivate(settings: Settings, conversation: string, fetcher: typeof fetch = fetch, waitMs = 6000): Promise<boolean> {
  if ((settings.age !== 'adult' && settings.age !== 'teen') || !aiOpen(settings)) return false;
  const age = settings.age;
  return within(waitMs, async () => {
    if (!(await savedRules()).open) return false;
    const deviceCheck = await deviceCheckToken();
    const res = await fetcher(`${CHAT_API}/chat/first`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${await token(age, fetcher)}` },
      body: JSON.stringify({ conversation, ...(deviceCheck ? { deviceCheck } : {}) }),
    });
    return res.ok && ((await res.json()) as { private?: unknown }).private === true;
  }).catch(() => false);
}

export type ReportReason = 'hurtful' | 'wrong' | 'unsafe' | 'other';
/** "Report this answer": sends the answer she saw and the reason she picked, never her message. */
export async function reportAnswer(answer: string, reason: ReportReason, fetcher: typeof fetch = fetch): Promise<void> {
  const old = await saved();
  if (!old?.token) throw new ChatError('no token'); // an answer on screen means she has one
  await within(CALL_WAIT_MS, async signal => {
    const res = await fetcher(`${CHAT_API}/report`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${old.token}` }, body: JSON.stringify({ answer, reason }), signal });
    if (res.status !== 200) throw new ChatError(`report ${res.status}`);
  });
}

/** Resolves only when the server confirmed the delete (200), or when she never chatted (nothing stored).
 *  The server accepts an expired token here, so a 401 is a real failure and is shown as one. */
/** Settings, "What the chat remembers": her own note, read with her signed token (the server never takes an id
 *  from the request). No token means she never chatted, so nothing is stored. An old token is renewed for the
 *  SAME install id, never swapped for a new one (a new id would read someone new's empty note and show "nothing").
 *  Anything but a clear answer throws, so the screen says it couldn't load, never "nothing remembered". */
/** True while a note under an earlier install id has not been confirmed gone. */
export const deletePending = async (): Promise<boolean> => (await toForget()).length > 0;

export async function readChatMemory(fetcher: typeof fetch = fetch): Promise<{ summary: string | null; deleting: boolean }> {
  const old = await saved();
  const asked = ageChanges;
  if (!old?.token) return { summary: null, deleting: await deletePending() };
  return within(CALL_WAIT_MS, async signal => {
    const read = (value: string) => fetcher(`${CHAT_API}/memory`, { headers: { authorization: `Bearer ${value}` }, signal });
    let res = await read(old.token);
    if (res.status === 401) {
      const renew = await fetcher(`${CHAT_API}/token/renew`, { method: 'POST', headers: { authorization: `Bearer ${old.token}` }, signal });
      if (!renew.ok) throw new ChatError(`renew ${renew.status}`);
      const { token: value, installId } = (await renew.json()) as { token: string; installId: string };
      await keep({ token: value, age: old.age, installId }, asked);
      res = await read(value);
    }
    if (res.status !== 200) throw new ChatError(`memory ${res.status}`);
    const body = (await res.json().catch(() => null)) as { summary?: unknown } | null;
    if (!body || !('summary' in body) || (body.summary !== null && typeof body.summary !== 'string')) throw new ChatError('memory unreadable');
    return { summary: body.summary || null, deleting: await deletePending() };
  });
}

export async function deleteChatMemory(fetcher: typeof fetch = fetch): Promise<void> {
  const old = await saved();
  if (!old?.token) return; // never chatted: nothing is stored
  await within(CALL_WAIT_MS, async signal => {
    const res = await fetcher(`${CHAT_API}/memory`, { method: 'DELETE', headers: { authorization: `Bearer ${old.token}` }, signal });
    if (res.status !== 200) throw new ChatError(`memory ${res.status}`);
    const body = (await res.json().catch(() => null)) as { deleted?: boolean } | null;
    if (body?.deleted !== true) throw new ChatError('memory not confirmed');
  });
}

/** Checkout and chat use the same server-issued identity, including when checkout comes first. */
export async function installId(age?: Age): Promise<string | null> {
  const existing = await saved();
  if (!age || age === 'child') return existing?.installId ?? null;
  if (existing?.age === age && existing.installId) return existing.installId;
  await token(age, fetch);
  return (await saved())?.installId ?? null;
}

/** The day it truly is, in the phone's time zone, from the date our server stamps on an answer. Nothing of hers is
 *  sent. null: no answer. */
export async function serverDay(fetcher: typeof fetch = fetch): Promise<string | null> {
  return within(CLOCK_WAIT_MS, async signal => {
    const at = Date.parse((await fetcher(`${CHAT_API}/review`, { cache: 'no-store', signal })).headers.get('date') ?? '');
    return Number.isFinite(at) ? dayKey(new Date(at)) : null;
  }).catch(() => null);
}

/** Store review access (worker/src/review.ts): true only while a store review window is open on the server. */
export async function reviewOpen(fetcher: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetcher(`${CHAT_API}/review`);
    return res.status === 200 && ((await res.json()) as { open?: unknown }).open === true;
  } catch {
    return false;
  }
}

export type ReviewResult = 'granted' | 'wrong' | 'usedUp' | 'slow' | 'failed';
/** Sends a store reviewer's code for this install. The server asks RevenueCat to grant the paid plan; this only
 *  reports what the server said. Any failure, including no answer, is 'failed' (never paid). */
export async function redeemReviewCode(age: Age, code: string, fetcher: typeof fetch = fetch): Promise<ReviewResult> {
  try {
    for (const refresh of [false, true]) {
      const res = await fetcher(`${CHAT_API}/review/unlock`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${await token(age, fetcher, refresh)}` },
        body: JSON.stringify({ code }),
      });
      if (res.status === 401 && !refresh) continue;
      if (res.status === 200) return 'granted';
      if (res.status === 403) return ((await res.json().catch(() => null)) as { error?: string } | null)?.error === 'USED_UP' ? 'usedUp' : 'wrong';
      if (res.status === 429) return 'slow';
      return 'failed';
    }
  } catch { /* offline or the server is down */ }
  return 'failed';
}
