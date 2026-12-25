#!/usr/bin/env node
// Read-only: can the vault's RevenueCat v2 key read plans the way the chat Worker does? Prints codes, never
// the key or a person. https://www.revenuecat.com/docs/api-v2
//   cd ~/GitHub/boss-os && npm run -s vault:run -- node <repo>/scripts/revenuecat-probe.mjs
import { readFileSync } from 'node:fs';

const stop = (code, why) => { console.log(`NAMED STOP [${code}] ${why}`); process.exit(3); };
const key = process.env.REVENUECAT_PBS_V2_SECRET_KEY;
if (!key) stop('REVENUECAT_PBS_V2_SECRET_KEY_MISSING', 'not in this shell; run it through the vault');
const config = readFileSync(new URL('../worker/wrangler.jsonc', import.meta.url), 'utf8');
const value = (name) => new RegExp(`"${name}": "([^"]+)"`).exec(config)?.[1] ?? stop(`${name}_MISSING`, 'not in worker/wrangler.jsonc');
const project = value('REVENUECAT_PROJECT_ID');
const entitlement = value('REVENUECAT_ENTITLEMENT_ID');

async function get(path) {
  const res = await fetch(`https://api.revenuecat.com/v2/projects/${project}${path}`, {
    headers: { authorization: `Bearer ${key}`, accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(20000),
  }).catch(() => stop('REVENUECAT_UNREACHABLE', 'no answer'));
  return { status: res.status, body: await res.json().catch(() => null) };
}

const list = await get('/entitlements?limit=100');
if (list.status !== 200 || !Array.isArray(list.body?.items)) stop('REVENUECAT_KEY_REFUSED', `entitlements answered ${list.status}`);
const found = list.body.items.find((e) => e.id === entitlement);
if (!found || found.lookup_key !== 'paid') stop('REVENUECAT_ENTITLEMENT_MISMATCH', 'the id in wrangler.jsonc is not the "paid" entitlement');
const none = await get('/customers/00000000-0000-4000-8000-000000000000/subscriptions');
if (none.status !== 404 || !/customer/i.test(none.body?.message ?? '')) stop('REVENUECAT_PLANS_UNREADABLE', `a made-up customer answered ${none.status}`);
console.log(`OK revenuecat: project ${project}, entitlement ${entitlement} (paid), plans readable`);
