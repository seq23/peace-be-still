// The tap-through flow files fit the runner and are all run. The runner (boss-os scripts/ops/tap-through.mjs)
// refuses a flow over MAX_STEPS = 40 ("at most 40 fit one review; split the flow"), and the tap-through only
// runs on main (the preview job is main-only), so an oversized flow first shows as a red main
// (27 Nov 2026: 70 steps, NAMED STOP [FLOW_INVALID]). This runs on every PR and fails before that.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MAX_STEPS = 40; // boss-os scripts/ops/tap-through.mjs MAX_STEPS
const root = new URL('../../', import.meta.url);
const files = readdirSync(root).filter(f => /^tap-through(?:-[a-z0-9-]+)?\.json$/.test(f)).sort();
const workflow = readFileSync(new URL('.github/workflows/mobile-preview.yml', root), 'utf8');
// expo-router screens under app/app whose path takes a value, as routes ("app/app/shorts/[id].tsx" → "/shorts/[id]").
const appDir = new URL('app/app/', root);
const valueRoutes = readdirSync(appDir, { recursive: true })
  .filter(p => /\.tsx$/.test(p) && !/(^|\/)_layout\.tsx$/.test(p) && /\[[^\]]+\]/.test(p))
  .map(p => '/' + p.replace(/\.tsx$/, '').split('/').filter(s => !/^\(.+\)$/.test(s)).join('/'))
  .sort();

test('the app has screens whose path takes a value (the routes check below sees them)', () => {
  assert.ok(valueRoutes.includes('/shorts/[id]'), `value routes found: ${valueRoutes.join(', ') || 'none'}`);
});

test('there is at least the main flow file', () => {
  assert.ok(files.includes('tap-through.json'), `flow files found: ${files.join(', ') || 'none'}`);
});

for (const file of files) {
  const flow = JSON.parse(readFileSync(new URL(file, root), 'utf8'));
  test(`${file} fits one review (at most ${MAX_STEPS} steps)`, () => {
    const steps = flow.journeys.reduce((n, j) => n + j.steps.length, 0);
    assert.ok(steps > 0, `${file} taps nothing`);
    assert.ok(steps <= MAX_STEPS, `${file} has ${steps} steps: split it into another tap-through-<name>.json`);
  });
  // The runner's own flow rules (boss-os scripts/ops/tap-through.mjs flowProblems): a flow it refuses is a
  // NAMED STOP [FLOW_INVALID] on main and no tap-through at all (27 Nov 2026: "first-open-zh-Hans").
  test(`${file}: journey names are lower-case words joined by -, each once`, () => {
    const names = flow.journeys.map(j => j.name);
    for (const name of names) assert.match(name ?? '', /^[a-z0-9-]+$/, `journey "${name}": name must be lower-case words joined by -`);
    assert.equal(new Set(names).size, names.length, `${file}: a journey name is listed twice`);
    for (const [route, storage] of Object.entries(flow.route_storage_for ?? {})) {
      assert.ok(route.startsWith('/'), `route_storage_for "${route}": the key is a route path`);
      assert.ok(storage && typeof storage === 'object' && Object.keys(storage).length, `route_storage_for "${route}": no storage`);
    }
  });
  // The robot's browser runs on the runner's clock (UTC): from 00:00 to 05:00 UTC (6 to 11 PM Central) Today and
  // Nights are only "back to sleep", and a step on either never appears (27 Nov 2026, run 46098333472). Every journey
  // and every swept route states its hour (app/src/clock.ts PREVIEW_HOUR_KEY) unless its own address sets ?hour=.
  test(`${file}: every journey and swept route states the phone's hour`, () => {
    const hour = storage => /^(?:[0-9]|1[0-9]|2[0-3])$/.test(storage?.['pbs-preview-hour'] ?? '');
    for (const j of flow.journeys) assert.ok(/[?&]hour=\d/.test(j.start) || hour(j.storage), `${file} journey "${j.name}": no pbs-preview-hour in its storage`);
    assert.ok(hour(flow.route_storage), `${file}: no pbs-preview-hour in route_storage`);
    for (const [route, storage] of Object.entries(flow.route_storage_for ?? {})) assert.ok(hour(storage), `${file} route_storage_for "${route}": no pbs-preview-hour`);
  });
  test(`${file}: every promise names steps in this same file`, () => {
    const ids = new Set(flow.journeys.flatMap(j => j.steps.filter(s => s.id).map(s => `${j.name}:${s.id}`)));
    const features = new Set((flow.native_only ?? []).map(n => n.feature));
    for (const p of flow.promises ?? []) {
      assert.ok(ids.has(p.on), `"${p.text}": its price screen ${p.on} is not in ${file}`);
      if (p.native_only) assert.ok(features.has(p.native_only), `"${p.text}": native_only "${p.native_only}" is not in ${file}`);
      else assert.ok(!p.built || ids.has(p.built), `"${p.text}": ${p.built} is not in ${file}`);
    }
  });
  // A changed screen whose path takes a value (app/app/shorts/[id].tsx) is opened only by its "routes" URL or by a
  // journey that happens to tap into it; with neither, the runner fails UNMAPPED_SCREEN, and only on main
  // (3 Dec 2026, run 47140475020: own-night and moments never reached /shorts/[id]). Every flow maps every one.
  test(`${file}: every screen whose path takes a value has a test URL in "routes"`, () => {
    for (const route of valueRoutes) {
      const url = flow.routes?.[route];
      assert.ok(url, `${file}: no "routes": { "${route}": "<a test URL>" }; a change to that screen fails UNMAPPED_SCREEN on main`);
      const re = new RegExp(`^${route.split('/').map(s => (/^\[.+\]$/.test(s) ? '[^/]+' : escape(s))).join('/')}$`);
      assert.match(url.split('?')[0], re, `${file}: "routes" URL for ${route} is ${url}, not that screen`);
    }
  });
  test(`${file} is run by the preview workflow with its own label`, () => {
    assert.match(workflow, new RegExp(`\\n {6}flow_file: ${escape(file)}\\n {6}label: \\$\\{\\{ github\\.run_id \\}\\}-[a-z-]+\\n`), `${file} has no tap-through call in mobile-preview.yml`);
  });
}

test('each call has its own artifact label', () => {
  const labels = [...workflow.matchAll(/\n {6}label: (.+)\n/g)].map(m => m[1]);
  assert.equal(new Set(labels).size, labels.length, `labels repeat: ${labels.join(', ')}`);
  assert.equal(labels.length, files.length, `${files.length} flow files, ${labels.length} labelled calls`);
});

// Her own voice is shown only to an adult on a phone that can record, and recording needs a plan. A walk
// that opens those screens without saying so in storage walks a closed door and finds nothing wrong.
test('every flow file opens the own-voice screens as an adult on an iPhone with a plan', () => {
  const routes = readdirSync(new URL('own-voice/', appDir))
    .filter(p => /\.tsx$/.test(p) && !p.startsWith('_'))
    .map(p => '/own-voice' + (p === 'index.tsx' ? '' : '/' + p.replace(/\.tsx$/, '')));
  assert.ok(routes.length >= 2, `own-voice screens found: ${routes.join(', ') || 'none'}`);
  for (const file of files) {
    const flow = JSON.parse(readFileSync(new URL(file, root), 'utf8'));
    if (!flow.route_storage_for) continue;
    for (const route of routes) {
      const seed = flow.route_storage_for[route];
      assert.ok(seed, `${file} does not set up ${route}`);
      assert.equal(seed['peace-be-still-settings']?.age, 'adult', `${file} ${route}: age`);
      assert.equal(seed['pbs-preview-store'], 'apple', `${file} ${route}: phone`);
      assert.equal(seed['pbs-preview-paid'], '1', `${file} ${route}: plan`);
    }
  }
});

// The walk reads each screen in the file's own language: an English seed in the ko or zh file walks English.
// Named journeys may set another language on purpose (zh-Hant, es); the route seeds may not.
test('every seeded route opens in the language of its flow file', () => {
  for (const file of files) {
    const by = JSON.parse(readFileSync(new URL(file, root), 'utf8')).route_storage_for;
    if (!by) continue;
    const language = by['/shorts/[id]']?.['peace-be-still-settings']?.language;
    assert.ok(language, `${file}: the /shorts/[id] seed names no language`);
    const wrong = Object.entries(by)
      .filter(([, seed]) => seed['peace-be-still-settings'] && seed['peace-be-still-settings'].language !== language)
      .map(([route, seed]) => `${route}=${seed['peace-be-still-settings'].language}`);
    assert.deepEqual(wrong, [], `${file} is in ${language}, these seeds are not`);
  }
});
