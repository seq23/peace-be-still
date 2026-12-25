// Crash reports from the app (POST /api/crash; the sender is app/src/crash/report.ts). No token and no install
// id: a report names nobody. Only the fields below are kept, each checked against its own shape, so anything else
// in the body is dropped and nothing typed or said can ride along. The sender's IP address is used for the burst
// limit only, never stored. The cron deletes rows after CRASH_DAYS. Nothing reads them on a schedule.
export const CRASH_DAYS = 90;
export const CRASHES_DAILY = 500; // all phones together: a flood cannot fill the table
export const CRASH_BYTES = 4096; // the app's largest report (20 frames) is under 3 KB
const FRAMES_MAX = 20;
const TYPES = ['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'URIError', 'EvalError', 'ChatError', 'SessionError'];
const FILE = /^(main\.jsbundle|index\.android\.bundle|[0-9a-f]{16,64}(\.(bundle|hbc|js))?)$/;
const VERSION = /^\d{1,4}(\.\d{1,4}){0,3}$/;
const UPDATE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;

export type Crash = {
  type: string; frames: { file: string; line: number; col: number }[]; appVersion: string;
  update: string | null; model: string; os: 'ios' | 'android'; osVersion: string; crashedAt: string | null;
};

const text = (value: unknown, shape: RegExp) => (typeof value === 'string' && shape.test(value) ? value : null);
const whole = (value: unknown, max: number) => (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max ? value : null);

export function parseCrash(body: unknown): Crash | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (b.os !== 'ios' && b.os !== 'android') return null;
  const frames: Crash['frames'] = [];
  for (const row of Array.isArray(b.frames) ? b.frames : []) {
    const f = (row ?? {}) as Record<string, unknown>;
    const file = text(f.file, FILE);
    const line = whole(f.line, 10_000_000);
    const col = whole(f.col, 100_000_000);
    if (file !== null && line !== null && col !== null) frames.push({ file, line, col });
    if (frames.length === FRAMES_MAX) break;
  }
  return {
    type: TYPES.find(t => t === b.type) ?? 'Error',
    frames,
    appVersion: text(b.appVersion, VERSION) ?? '0',
    update: text(b.update, UPDATE),
    model: (typeof b.model === 'string' ? b.model.replace(/[^A-Za-z0-9 ,._()+-]/g, '').slice(0, 40).trim() : '') || 'unknown',
    os: b.os,
    osVersion: text(b.osVersion, VERSION) ?? '0',
    crashedAt: text(b.at, TIME),
  };
}

/** The body as JSON, read only up to CRASH_BYTES (a client's content-length is not trusted). */
export async function crashBody(request: Request): Promise<{ tooLarge: true } | { tooLarge: false; value: unknown }> {
  const reader = request.body?.getReader();
  if (!reader) return { tooLarge: false, value: null };
  const decoder = new TextDecoder();
  let data = '';
  let bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > CRASH_BYTES) { await reader.cancel(); return { tooLarge: true }; }
      data += decoder.decode(chunk.value, { stream: true });
    }
    return { tooLarge: false, value: JSON.parse(data + decoder.decode()) };
  } catch { return { tooLarge: false, value: null }; } finally { reader.releaseLock(); }
}

export async function saveCrash(db: D1Database, c: Crash, now: number): Promise<void> {
  await db.prepare('INSERT INTO crash_report (at, type, frames, app_version, app_update, model, os, os_version, crashed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(now, c.type, JSON.stringify(c.frames), c.appVersion, c.update, c.model, c.os, c.osVersion, c.crashedAt).run();
}
