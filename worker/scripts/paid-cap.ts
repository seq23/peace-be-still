// The hard money stop for a local run that reaches billed models (the danger-line test, 26 Dec 2026; her $8 ceiling).
// Before a request to a billed model is sent, its worst-case price is reserved in local D1 (kept across reloads and
// runs); when the next one would pass the ceiling it is refused here and never leaves the machine. So the run's real
// spend cannot pass the ceiling, whatever calls it. Each billed answer's own usage figures are logged (PAIDCALL).
// Billed: Gemini with any key but the free one, and OpenRouter on any model not named ":free".

/** $ per million tokens, the dearest of the billed models a dev run can reach (gemini-3.5-flash-lite). */
const IN_PER_M = 0.3, OUT_PER_M = 2.5, CACHED_PER_M = 0.03;
/** A request that names no output limit is priced as the largest one a model can give. */
const NO_LIMIT_TOKENS = 65_536;

type Body = { model?: string; max_tokens?: number; generationConfig?: { maxOutputTokens?: number } };
export type CapOptions = { db: D1Database; capUsd: number; freeGeminiKey?: string; log?: (line: string) => void };

const read = (text: string): Body => { try { return JSON.parse(text) as Body; } catch { return {}; } };

function billed(url: URL, headers: Headers, body: Body, freeKey?: string): boolean {
  if (url.hostname === 'generativelanguage.googleapis.com') return !freeKey || headers.get('x-goog-api-key') !== freeKey;
  if (url.hostname === 'openrouter.ai' && url.pathname.endsWith('/chat/completions')) return !String(body.model ?? '').endsWith(':free');
  return false;
}

/** Micro-dollars reserved for one request: every byte of it as two-to-a-token input, and all the output it may ask for. */
export function worstMicro(bodyText: string): number {
  const b = read(bodyText);
  const out = b.generationConfig?.maxOutputTokens ?? b.max_tokens ?? NO_LIMIT_TOKENS;
  return Math.ceil(new TextEncoder().encode(bodyText).length / 2 * IN_PER_M + out * OUT_PER_M);
}

export function capPaidFetch(real: typeof fetch, o: CapOptions): typeof fetch {
  const log = o.log ?? (line => console.log(line));
  const capMicro = Math.floor(o.capUsd * 1e6);
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const text = typeof init?.body === 'string' ? init.body : '';
    const body = read(text);
    if (!billed(url, new Headers(init?.headers), body, o.freeGeminiKey)) return real(input, init);
    const micro = worstMicro(text);
    // A count that cannot be read or written refuses too: unknown spend is never "under the ceiling".
    let room: unknown = null;
    try {
      if (micro <= capMicro) room = await o.db.prepare('INSERT INTO chat_counts (day, metric, n) VALUES (\'paid-cap\', \'micro\', ?1) ON CONFLICT(day, metric) DO UPDATE SET n = n + ?1 WHERE n + ?1 <= ?2 RETURNING n').bind(micro, capMicro).first<{ n: number }>();
    } catch { room = null; }
    if (!room) {
      log(`PAID_CAP_REFUSED ${JSON.stringify({ host: url.hostname, worstMicro: micro, capMicro })}`);
      return new Response('{"error":{"message":"DEV_PAID_CAP"}}', { status: 403, headers: { 'content-type': 'application/json' } });
    }
    const res = await real(input, init);
    type Answer = { modelVersion?: string; model?: string; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number; cachedContentTokenCount?: number }; usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number } };
    const a = await res.clone().json().catch(() => ({})) as Answer;
    const g = a.usageMetadata, r = a.usage;
    const inTokens = g?.promptTokenCount ?? r?.prompt_tokens ?? 0, cached = g?.cachedContentTokenCount ?? 0;
    const outTokens = g ? (g.candidatesTokenCount ?? 0) + (g.thoughtsTokenCount ?? 0) : r?.completion_tokens ?? 0;
    const usd = r?.cost ?? ((inTokens - cached) * IN_PER_M + cached * CACHED_PER_M + outTokens * OUT_PER_M) / 1e6;
    log(`PAIDCALL ${JSON.stringify({ status: res.status, model: a.modelVersion ?? a.model ?? body.model ?? url.pathname.split('/').pop(), in: inTokens, cached, out: outTokens, usd: Number(usd.toFixed(6)), reservedMicro: (room as { n: number }).n })}`);
    return res;
  }) as typeof fetch;
}
