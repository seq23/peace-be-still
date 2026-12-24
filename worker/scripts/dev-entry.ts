// Local red-team entry only (scripts/worker-dev.sh; never deployed): the same Worker, with Workers AI
// reached over its REST API on the free second account only (DEV_AI_TOKEN / DEV_AI_ACCOUNT, written by
// worker-dev.sh from the CF2 pair after worker/scripts/free-ai.mjs refused the main account).
import { createApp, realDeps } from '../src/index';

type DevEnv = Env & { DEV_AI_TOKEN: string; DEV_AI_ACCOUNT: string; DEV_LANE?: string };
function restAi(token: string, account: string): Ai {
  return {
    async run(model: string, input: unknown) {
      const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${model}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(input) });
      const j = (await res.json().catch(() => ({}))) as { success?: boolean; result?: unknown; errors?: unknown };
      // The provider (src/providers/workers-ai.ts) reads the error text: 4006 = out for today, 429/3040 = busy.
      if (!res.ok || !j.success) throw new Error(`${res.status} ${JSON.stringify(j.errors ?? '').slice(0, 300)}`);
      return j.result;
    },
  } as unknown as Ai;
}
// DEV_LANE=paid measures the paid lane (the billed, private model only): every install counts as
// paid for 30 days. Unset, everyone is free, as before.
// The red team reads which check raised the crisis lane from a header this entry alone adds.
const app = { fetch: async (request: Request, env: DevEnv, ctx: ExecutionContext) => {
  let layer = '';
  const base = env.DEV_LANE === 'paid' ? { ...realDeps, paid: async (_e: unknown, _i: string, now: number) => ({ paid: true, paidUntil: now + 30 * 86400_000 }) } : realDeps;
  const res = await createApp({ ...base, onCrisis: l => { layer = l; } }).fetch(request, env, ctx);
  if (!layer) return res;
  const out = new Response(res.body, res);
  out.headers.set('x-dev-crisis-layer', layer);
  return out;
} };
export default {
  fetch: (request, env, ctx) => app.fetch(request, { ...env, AI: restAi(env.DEV_AI_TOKEN, env.DEV_AI_ACCOUNT) }, ctx),
} satisfies ExportedHandler<DevEnv>;
