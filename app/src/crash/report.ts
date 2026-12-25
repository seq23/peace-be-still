/**
 * Crash reports (her ruling 24 Dec 2026): to our own server only; the error's type and where in our code, the app
 * version, the phone model, the system version and the time. Never the error's own words (they can carry what a
 * person typed), never a name, email, age, door or install id, and nothing at all from a child's or a teen's
 * phone, or from a phone whose age we do not know.
 */
import type { Age } from '../model';

export type Frame = { file: string; line: number; col: number };
export type Device = { appVersion?: string | null; update?: string | null; model?: string | null; os: string; osVersion?: string | number | null };
export type CrashReport = { type: string; frames: Frame[]; appVersion: string; update: string | null; model: string; os: 'ios' | 'android'; osVersion: string; at: string };
export type Store = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<unknown>; removeItem(key: string): Promise<unknown> };
type Handler = (error: unknown, isFatal?: boolean) => void;
export type ErrorUtilsLike = { getGlobalHandler(): Handler; setGlobalHandler(handler: Handler): void };

export const PENDING_KEY = 'peace-be-still-crash';
/** One run of the app never sends more than this, however often it breaks. */
export const CRASHES_PER_RUN = 5;
const FATAL_WAIT_MS = 1000;
const TYPES = ['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'URIError', 'EvalError', 'ChatError', 'SessionError'];
/** Only our own bundle's file names, so nothing a person wrote can ride along as a "file". */
const POSITION = /(?:^|[\s(/@])(main\.jsbundle|index\.android\.bundle|[0-9a-f]{16,64}(?:\.(?:bundle|hbc|js))?):(\d{1,8}):(\d{1,9})\)?\s*$/;

export function crashFrames(error: unknown): Frame[] {
  if (!(error instanceof Error) || typeof error.stack !== 'string') return [];
  let stack = error.stack;
  const message = String(error.message ?? '');
  if (message) {
    // Cut the words out before reading any position. If they are not where expected, read nothing.
    const at = stack.lastIndexOf(message);
    if (at < 0) return [];
    stack = stack.slice(at + message.length);
  }
  const frames: Frame[] = [];
  for (const row of stack.split('\n')) {
    const found = POSITION.exec(row);
    if (!found) continue;
    const line = Number(found[2]);
    const col = Number(found[3]);
    if (line <= 10_000_000 && col <= 100_000_000) frames.push({ file: found[1]!, line, col });
    if (frames.length === 20) break;
  }
  return frames;
}

/** null on a phone the report cannot describe (not iOS or Android). */
export function buildReport(error: unknown, device: Device, now: Date): CrashReport | null {
  if (device.os !== 'ios' && device.os !== 'android') return null;
  const name = error instanceof Error ? error.name : '';
  const version = (value: unknown) => (/^\d{1,4}(\.\d{1,4}){0,3}$/.test(String(value)) ? String(value) : '0');
  const model = String(device.model ?? '').replace(/[^A-Za-z0-9 ,._()+-]/g, '').slice(0, 40).trim();
  return {
    type: TYPES.includes(name) ? name : 'Error',
    frames: crashFrames(error),
    appVersion: version(device.appVersion),
    update: /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(String(device.update)) ? String(device.update) : null,
    model: model || 'unknown',
    os: device.os,
    osVersion: version(device.osVersion),
    at: now.toISOString(),
  };
}

export function createCrashReporter({ storage, post, device, now = () => new Date() }: {
  storage: Store; post: (body: string) => Promise<unknown>; device: () => Device; now?: () => Date;
}) {
  let adult = false;
  let sent = 0;
  const seen = new Set<string>();

  /** Sent once. A failed send is dropped: no retry. */
  async function send(body: string): Promise<void> {
    if (!adult || sent >= CRASHES_PER_RUN) return;
    sent += 1;
    try { await post(body); } catch { /* dropped */ }
  }

  async function report(error: unknown, fatal: boolean): Promise<void> {
    try {
      if (!adult) return;
      const built = buildReport(error, device(), now());
      if (!built) return;
      const same = `${built.type} ${built.frames.map(f => `${f.line}:${f.col}`).join(' ')}`;
      if (seen.has(same)) return;
      seen.add(same);
      // The app is closing: keep it on the phone and send it next time it opens.
      if (fatal) await storage.setItem(PENDING_KEY, JSON.stringify(built));
      else await send(JSON.stringify(built));
    } catch { /* reporting a crash never causes one */ }
  }

  return {
    report,
    /** The age on this phone, once the settings are read; null while unknown. Only 'adult' ever sends. */
    async setAge(age: Age | null): Promise<void> {
      adult = age === 'adult';
      try {
        if (!adult) return void await storage.removeItem(PENDING_KEY);
        const pending = await storage.getItem(PENDING_KEY);
        if (!pending) return;
        // Removed before it is sent, so it can never go twice.
        await storage.removeItem(PENDING_KEY);
        await send(pending);
      } catch { /* the phone's storage failed: nothing is sent */ }
    },
    /** Catches what nothing else caught, then hands it on to the handler that was there before. */
    install(utils: ErrorUtilsLike): void {
      const previous = utils.getGlobalHandler();
      utils.setGlobalHandler((error, isFatal) => {
        if (!isFatal) {
          void report(error, false);
          previous(error, isFatal);
          return;
        }
        let handed = false;
        const hand = () => { if (!handed) { handed = true; previous(error, isFatal); } };
        // Give the phone a moment to keep the report; never hold the handler longer than that.
        const timer = setTimeout(hand, FATAL_WAIT_MS);
        void report(error, true).finally(() => { clearTimeout(timer); hand(); });
      });
    },
  };
}
