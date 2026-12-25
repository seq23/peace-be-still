// RevenueCat REST API v2, the only version our secret key may use: v1 answers it 403 (code 7723), which
// read every paying person as free until 24 Dec 2026.
// Docs: https://www.revenuecat.com/docs/api-v2
// Copied from: approvalprep functions/_runtime/revenuecat.js @ bcc12b9d
const ORIGIN = 'https://api.revenuecat.com';

export type RcEnv = { REVENUECAT_SECRET_KEY?: string; REVENUECAT_PROJECT_ID: string };

/** One call inside our project. `path` is '/customers/...', or a `next_page` RevenueCat gave back (a path
 *  or a full URL). The key is never sent to another host, and a redirect is not followed. */
export function rcFetch(env: RcEnv, fetcher: typeof fetch, path: string, body?: unknown): Promise<Response> {
  const url = new URL(path.startsWith('/customers') ? `/v2/projects/${env.REVENUECAT_PROJECT_ID}${path}` : path, ORIGIN);
  if (url.origin !== ORIGIN) return Promise.reject(new Error('RC_OTHER_HOST'));
  return fetcher(url.toString(), {
    method: body === undefined ? 'GET' : 'POST',
    headers: { authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`, accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    redirect: 'manual',
    signal: AbortSignal.timeout(8000),
  });
}

/** True only for "we have never seen this customer". A wrong path is also a 404 `resource_missing`
 *  ("Resource not found") and must not read as "no plan" for everyone, so the reply has to name the
 *  customer. If RevenueCat rewords it, the read fails loudly (the alarm), never silently. */
export async function noSuchCustomer(res: Response): Promise<boolean> {
  if (res.status !== 404) return false;
  const body = (await res.clone().json().catch(() => null)) as { type?: unknown; message?: unknown } | null;
  return body?.type === 'resource_missing' && typeof body.message === 'string' && /customer/i.test(body.message);
}
