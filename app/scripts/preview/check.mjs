// The preview check: the built web app in a real browser at 390 x 844, judged on what the page really does,
// not on props. It catches what the render tests cannot see:
// - every tab label fits its own box (the bar once clipped "Today" to "Todav");
// - every radio announces its state (aria-checked), one checked per group;
// - Mindset Settings and picker show no "Weave scripture in" switch (removed 27 Nov 2026: it changed nothing), and every switch there is labelled once;
// - the onboarding guard: a fresh /journeys goes to the door, an onboarded /door goes to Today, back from Today
//   after a first run never shows the door;
// - the other round-4 review findings, on the real page: week count, Mi Refugio Spanish, age bands, the age
//   wait, the evening-only greeting, the mark on a slow first paint.
// SHOTS_DIR=<folder> also saves a 390 x 844 screenshot of each screen walked.
// Usage: node scripts/preview/check.mjs <dist folder | https://preview url>. Needs playwright-core (PW_DIR, the
// folder it was installed into, or this app's node_modules) and Chrome (CI) or Playwright's Chromium (CHROME_PATH).
// Exits 1 with every failure listed; prints "OUTPUT preview-check: N checks passed" on success.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const KEY = 'peace-be-still-settings';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.db': 'application/octet-stream' };

export function serve(directory) {
  const root = resolve(directory);
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = join(root, path);
    if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin' });
    res.end(readFileSync(file));
  });
  return new Promise(done => server.listen(0, '127.0.0.1', () => done({ server, base: `http://127.0.0.1:${server.address().port}` })));
}

const adult = { door: 'faith', age: 'adult', ageSetAt: 0, voice: 'plain', language: 'en', journey: 'psalm-nights' };
const mindset = { ...adult, door: 'mindset', journey: 'imagination-nights' };

// 20. Teens and parents, by real taps: a parent turns the AI off, sets a PIN and a time limit; every loosening asks
// for the PIN; the lock outlasts a reload; then each of its screens is captured at 320, 390 and iPad, light and dark.
const LOCK = 'peace-be-still-parent-lock';
const TIME = 'peace-be-still-chat-time';
const teen = { ...adult, age: 'teen', voice: 'teen' };
const PIN = '2468';
const lockText = JSON.stringify({ salt: 'preview', hash: createHash('sha256').update(`preview:${PIN}`).digest('hex'), tries: 0, wait: null });
const seedLock = context => context.addInitScript(([key, value]) => { localStorage.setItem(key, value); }, [LOCK, lockText]);
const seedUsed = context => context.addInitScript(key => {
  const d = new Date();
  localStorage.setItem(key, JSON.stringify({ day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, seconds: 900 }));
}, TIME);
// Text that runs past the screen's edge or out of its own box.
const cut = page => page.evaluate(() => [...document.querySelectorAll('div, span, input')]
  .filter(el => el.childElementCount === 0 && (el.textContent || '').trim() && el.getClientRects().length)
  .filter(el => el.getBoundingClientRect().right > window.innerWidth + 1 || el.getBoundingClientRect().left < -1 || (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1))
  .map(el => el.textContent.trim().slice(0, 60)));

async function parentControls({ section, open, shot, shows, expect }) {
  const settings = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
  const pin = async (page, digits) => { await page.locator('[data-testid=parent-pin]').fill(digits); await page.waitForTimeout(600); };
  const asks = page => page.locator('[data-testid=parent-pin]').count().then(n => n > 0);
  const ai = page => page.getByRole('switch', { name: 'AI chat' });
  const radio = (page, name) => page.getByRole('radio', { name: new RegExp(`^${name}(\\.|$)`) });

  await section('20. teens and parents, by taps', async () => {
    const { page, context } = await open('/settings', teen);
    await page.getByRole('button', { name: /^Teens and parents/ }).click({ timeout: 30000 });
    await ai(page).click({ timeout: 30000 });
    await page.waitForTimeout(300);
    expect((await settings(page)).aiOff === true && !await asks(page), 'parent: turning the AI off with no PIN asked for one or did not save');
    await page.getByRole('button', { name: /^Lock with a parent PIN/ }).click();
    await pin(page, PIN);
    await pin(page, PIN);
    expect(await shows(page, 'Locked. You\'ll need this PIN to change these settings.'), 'parent: the screen does not say it is locked after the PIN');
    await radio(page, '15 minutes').click();
    await page.waitForTimeout(300);
    expect((await settings(page)).chatMinutes === 15 && !await asks(page), 'parent: a stricter time limit asked for the PIN or did not save');
    await radio(page, 'No time limit').click();
    expect(await asks(page) && (await settings(page)).chatMinutes === 15, 'parent: lifting the time limit did not ask for the PIN');
    await page.getByRole('link', { name: 'Back', exact: false }).first().click();
    await page.reload({ waitUntil: 'commit' });
    await ai(page).click({ timeout: 30000 });
    await page.waitForTimeout(300);
    expect(await asks(page), 'parent: after a reload the AI went back on without the PIN');
    await pin(page, '0000');
    expect(await shows(page, 'That PIN isn\'t right.') && (await settings(page)).aiOff === true, 'parent: a wrong PIN was not refused');
    await shot(page, '20-pin-wrong-390-light');
    await page.goto(new URL('/chat', page.url()).href, { waitUntil: 'commit' });
    expect(await page.locator('[data-testid=chat-off-help]').waitFor({ timeout: 30000 }).then(() => true, () => false), 'AI off: the chat shows no help line');
    expect(await page.locator('textarea:visible').count() === 0, 'AI off: there is still a box to write in');
    await page.goto(new URL('/age?correct=1', page.url()).href, { waitUntil: 'commit' });
    await page.locator('input').last().fill('1980', { timeout: 30000 });
    await page.getByRole('button', { name: 'Continue', exact: false }).first().click();
    expect(await page.locator('[data-testid=parent-pin]').waitFor({ timeout: 30000 }).then(() => true, () => false) && (await settings(page)).age === 'teen', 'age: an older year saved without the PIN');
    await pin(page, PIN);
    expect((await settings(page)).age === 'adult', 'age: the right PIN did not save the year');
    await context.close();
  });

  // Captured at a fixed mid-afternoon: from midnight to 5 AM the app is dark whatever the phone says, so a run
  // after midnight UTC took "light" pictures that were dark.
  const daytime = new Date(); daytime.setHours(14, 0, 0, 0);
  // What a store's age answer puts in front of her: both notices, Google's "confirm first" and the line on Teens and
  // parents. The two cards that ask for the age need the phone's store library, so the web build cannot open them.
  const words = (language, key) => JSON.parse(readFileSync(new URL(`../../src/i18n/${language}.json`, import.meta.url), 'utf8'))[key].replaceAll('%{store}', 'Google');
  const told = (storeAge, storeNotice, storeAsk = 'answered') => ({ ...adult, storeAge, storeNotice, storeAsk, storeChecked: '2027-01-02' });
  const storeScreens = [
    ['store-teen', '/chat', told('teen', 'teen'), 'store.teen.title'],
    ['store-child', '/today', told('child', 'child'), 'store.child.title'],
    ['store-verify', '/chat', told(undefined, 'verify', 'verify'), 'store.verify'],
    ['store-line', '/parent', told('teen'), 'store.shows.teen'],
  ];
  for (const width of [320, 390, 820]) {
    for (const scheme of ['light', 'dark']) {
      await section(`20b. teens and parents at ${width} ${scheme}`, async () => {
        const size = { viewport: { width, height: width === 820 ? 1180 : 844 } };
        // The parent screen is longer than a phone: a tall window puts all of it in one picture.
        const tall = { viewport: { width, height: 1700 } };
        const name = what => `20-${what}-${width}-${scheme}`;
        const see = async (what, path, marks, ready, before = null, view = size) => {
          const { page, context } = await open(path, marks, scheme, view, daytime, before);
          expect(await ready(page).first().waitFor({ timeout: 30000 }).then(() => true, () => false), `${name(what)}: the screen never showed`);
          await page.waitForTimeout(400);
          const over = await cut(page);
          expect(over.length === 0, `${name(what)}: text runs off or is cut: ${JSON.stringify(over)}`);
          await shot(page, name(what));
          await context.close();
        };
        await see('settings-row', '/settings', teen, page => page.getByRole('button', { name: /^Teens and parents/ }));
        await see('parent', '/parent?paid=1', adult, page => ai(page), null, tall);
        await see('parent-locked', '/parent', { ...teen, aiOff: true, chatMinutes: 30, parentAge: 'teen' }, page => ai(page), seedLock, tall);
        await see('chat-off', '/chat', { ...teen, aiOff: true }, page => page.locator('[data-testid=chat-off-help]'));
        await see('today-off', '/today', { ...teen, ...mindset, age: 'teen', voice: 'teen', aiOff: true }, page => page.locator('[data-testid=today-help]'));
        await see('time-used', '/chat', { ...teen, chatMinutes: 15 }, page => page.locator('[data-testid=chat-time-used]'), seedUsed);
        // 3 AM with chat closed: Today is the back-to-sleep button, and the crisis line has to be on it too.
        await see('small-hours', '/today?hour=3', { ...teen, aiOff: true }, page => page.getByText('Go back to sleep'));
        const night = await open('/today?hour=3', { ...teen, aiOff: true }, scheme, size, daytime);
        expect(await night.page.locator('[data-testid=today-help]').waitFor({ timeout: 30000 }).then(() => true, () => false), `${name('small-hours')}: no help line at 3 AM`);
        await night.context.close();
        for (const [what, path, marks, key] of storeScreens) await see(what, path, marks, page => page.getByText(words('en', key), { exact: true }), null, tall);
      });
    }
  }

  // The longest words: Spanish, Korean and both Chinese at 320: the parent screen, the PIN step, and what she meets
  // with chat switched off or today's time used.
  for (const language of ['es', 'ko', 'zh-Hant', 'zh-Hans']) {
    await section(`20c. teens and parents in ${language} at 320`, async () => {
      const marked = { ...teen, language, aiOff: true, chatMinutes: 30, parentAge: 'teen' };
      for (const [what, path, marks, ready, before, height] of [
        ['parent', '/parent', marked, '[role=switch]', seedLock, 1700],
        ['pin', '/parent', marked, '[role=switch]', seedLock, 1700],
        ['chat-off', '/chat', { ...teen, language, aiOff: true }, '[data-testid=chat-off-help]', null, 844],
        ['time-used', '/chat', { ...teen, language, chatMinutes: 15 }, '[data-testid=chat-time-used]', seedUsed, 844],
        ['today-off', '/today', { ...teen, language, door: 'mindset', journey: 'imagination-nights', aiOff: true }, '[data-testid=today-help]', null, 844],
        ['small-hours', '/today?hour=3', { ...teen, language, aiOff: true }, '[data-testid=today-help]', null, 844],
        ...storeScreens.map(([what, path, marks, key]) => [what, path, { ...marks, language }, page => page.getByText(words(language, key), { exact: true }), null, 1700]),
      ]) {
        const { page, context } = await open(path, marks, 'light', { viewport: { width: 320, height } }, daytime, before);
        const name = `20-${what}-320-${language}`;
        const seen = typeof ready === 'function' ? ready(page) : page.locator(ready);
        expect(await seen.first().waitFor({ timeout: 30000 }).then(() => true, () => false), `${name}: the screen never showed`);
        if (what === 'pin') {
          await page.getByRole('switch').first().click();
          await page.locator('[data-testid=parent-pin]').waitFor({ timeout: 30000 });
        }
        const over = await cut(page);
        expect(over.length === 0, `${name}: text runs off or is cut: ${JSON.stringify(over)}`);
        await shot(page, name);
        await context.close();
      }
    });
  }
}

export async function check(target) {
  const require = createRequire(join(resolve(process.env.PW_DIR ?? '.'), 'node_modules', 'x.js'));
  const { chromium } = require('playwright-core');
  const local = !/^https?:/.test(target) ? await serve(target) : null;
  const base = local ? local.base : target.replace(/\/$/, '');
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const failures = [];
  let passed = 0;
  // Every screen and check is printed as it happens (24 Dec 2026: the CI job was killed at its limit having
  // printed nothing). The last line before a kill names where it stood.
  const began = Date.now();
  let current = 'start';
  const say = line => console.log(`[${((Date.now() - began) / 1000).toFixed(1)}s] ${line}`);
  const expect = (ok, what) => { if (ok) say(`  ok ${++passed}`); else { failures.push(what); say(`  FAIL ${what}`); } };
  // A wait that never ends throws: it becomes a failure that names the section, and the next one still runs.
  const section = async (name, run) => {
    current = name;
    say(name);
    try { await run(); } catch (error) { expect(false, `${current}: ${String(error.message).split('\n').slice(0, 4).join(' ')}`); }
  };
  const shots = process.env.SHOTS_DIR ? resolve(process.env.SHOTS_DIR) : null;
  if (shots) mkdirSync(shots, { recursive: true });
  const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`), fullPage: true }).catch(() => undefined); };
  // `before` sets up the context (fake routes) before the page's first request.
  async function open(path, settings, scheme = 'light', extra = {}, at = null, before = null) {
    say(`  open ${path} (${settings ? [settings.door, settings.age, settings.language].join(' ') : 'fresh'}, ${scheme})`);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, ...extra });
    // A fixed clock where the check is about the daytime screen: from midnight to 5 AM Today is the one
    // back-to-sleep button (its own render tests), so a run after midnight UTC failed on the week count.
    if (at) await context.clock.setFixedTime(at);
    if (settings) await context.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value); }, [KEY, JSON.stringify(settings)]);
    if (before) await before(context);
    const page = await context.newPage();
    await page.goto(base + path, { waitUntil: 'commit', timeout: 60000 });
    return { page, context };
  }
  const shows = (page, text) => page.getByText(text, { exact: false }).first().waitFor({ timeout: 30000 }).then(() => true, () => false);
  const body = page => page.evaluate(() => document.body.innerText);
  const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  try {
    // 1. Tab labels fit (light and dark, English and Mi Refugio's Spanish), and the week count is live.
    for (const [settings, labels, scheme, name] of [[adult, ['Today', 'Chat', 'Bible', 'Nights', 'More'], 'light', '01-today-faith'], [{ ...adult, journey: 'mi-refugio', voice: 'spanish' }, ['Hoy', 'Chat', 'Biblia', 'Noches', 'Más'], 'dark', '02-today-mirefugio-dark']]) {
      await section(name, async () => {
      const noon = new Date(); noon.setHours(12, 0, 0, 0);
      const { page, context } = await open('/today', settings, scheme, {}, noon);
      await page.getByText(labels[3], { exact: true }).last().waitFor({ timeout: 30000 });
      const boxes = await page.evaluate(names => names.map(name => {
        const all = [...document.querySelectorAll('div, span')].filter(el => el.childElementCount === 0 && el.textContent === name);
        const el = all.at(-1);
        return el ? { name, scroll: el.scrollHeight, client: el.clientHeight } : { name, missing: true };
      }), labels);
      for (const box of boxes) expect(!box.missing && box.scroll <= box.client, `tab label "${box.name}" is clipped (${box.scroll}px of text in a ${box.client}px box)`);
      const text = await body(page);
      expect(/1 (day this week|día esta semana)/.test(text), `${name}: week count is not live ("1 day this week" on a first open)`);
      if (settings.journey === 'mi-refugio') expect(/Salmos para dormir/.test(text) && !/Psalm Nights/.test(text), `${name}: Mi Refugio Today names Psalm Nights in English`);
      await shot(page, name);
      await context.close();
      });
    }
    // 2. Radios announce their state; one checked per group. Inside Mi Refugio the back link says Más.
    await section('2. settings radios', async () => {
      const { page, context } = await open('/settings', adult);
      await page.getByText('Plain modern', { exact: true }).waitFor({ timeout: 30000 });
      const groups = await page.evaluate(() => [...document.querySelectorAll('[role=radiogroup]')].map(g => [...g.querySelectorAll('[role=radio]')].map(r => r.getAttribute('aria-checked'))));
      expect(groups.length >= 2, `Settings has ${groups.length} radio groups (want voice + language)`);
      for (const states of groups) expect(states.length > 0 && states.every(s => s === 'true' || s === 'false') && states.filter(s => s === 'true').length === 1, `a radio group announces ${JSON.stringify(states)} (want aria-checked on each, one "true")`);
      await shot(page, '03-settings');
      await context.close();
      const refugio = await open('/settings', { ...adult, journey: 'mi-refugio', voice: 'spanish' });
      expect(await shows(refugio.page, 'Más'), 'Mi Refugio Settings: the back link does not say "Más"');
      expect(/Español \(Mi Refugio\)/.test(await body(refugio.page)), 'Settings: the Spanish chat voice is not "Español (Mi Refugio)"');
      await shot(refugio.page, '04-settings-mirefugio');
      await refugio.context.close();
    });
    // 3. Mindset Settings and picker: the "Weave scripture in" switch is there exactly once (put back and made to work
    // in #179: on, Mindset Today shows a stored verse), and every switch there is labelled once.
    for (const [path, name, ready] of [['/settings', '05-settings-mindset-dark', 'Daily reminder'], ['/journeys?door=mindset&change=1', '06-picker-mindset-dark', 'Imagination Nights']]) {
      await section(`3. ${path}`, async () => {
      const { page, context } = await open(path, mindset, 'dark');
      await page.getByText(ready).first().waitFor({ timeout: 30000 });
      expect((await page.getByText('Weave scripture in').count()) === 1, `${path}: the "Weave scripture in" switch is not shown exactly once`);
      const labels = await page.locator('[role=switch]').evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')));
      expect(labels.every(Boolean), `${path}: a switch has no label (${JSON.stringify(labels)})`);
      expect(labels.length === new Set(labels).size, `${path}: one row drawn as two switches (${JSON.stringify(labels)})`);
      await shot(page, name);
      await context.close();
      });
    }
    // 3b. The daily reminder in Settings: one labelled switch; on shows the time, off hides it.
    await section('3b. daily reminder', async () => {
      const { page, context } = await open('/settings', adult);
      const reminder = page.locator('[role=switch][aria-label="Daily reminder"]');
      await reminder.waitFor({ timeout: 30000 });
      expect((await reminder.getAttribute('aria-checked')) === 'false', 'the daily reminder starts off');
      await reminder.click();
      await page.getByText('One a day at 8:30 PM.', { exact: true }).waitFor({ timeout: 10000 }).catch(() => undefined);
      expect((await reminder.getAttribute('aria-checked')) === 'true' && await shows(page, 'One a day at 8:30 PM.'), 'turning the reminder on did not show "One a day at 8:30 PM."');
      expect((await page.locator('input[type=time]').count()) === 1, 'the reminder time is not a time field on the web preview');
      await shot(page, '07-settings-reminder-on');
      await reminder.click();
      expect((await reminder.getAttribute('aria-checked')) === 'false' && (await page.locator('input[type=time]').count()) === 0, 'turning the reminder off left it on or kept the time row');
      await context.close();
    });
    // 4. The onboarding guard.
    for (const [path, settings, want] of [['/journeys', null, '/door'], ['/door', adult, '/today'], ['/age', adult, '/today']]) {
      await section(`4. guard ${path}`, async () => {
      const { page, context } = await open(path, settings);
      const arrived = await page.waitForURL(url => new URL(url).pathname === want, { timeout: 30000 }).then(() => true, () => false);
      expect(arrived, `${path} (${settings ? 'onboarded' : 'fresh install'}) stayed on ${new URL(page.url()).pathname}, want ${want}`);
      if (!settings) await shot(page, '07-fresh-journeys-to-door');
      await context.close();
      });
    }
    // 5. A first run end to end; back from Today never shows the front door. The greeting agrees with
    //    "tonight": none at 2 pm Chicago, "Good evening." at 8 pm London.
    await section('5. first run', async () => {
      const { page, context } = await open('/', null, 'light', { timezoneId: 'America/Chicago' });
      await page.getByText("With God's Word", { exact: false }).first().waitFor({ timeout: 30000 });
      const hour = await page.evaluate(() => new Date().getHours());
      const greeted = /Good (morning|afternoon|evening)/.exec(await body(page))?.[0] ?? null;
      expect(greeted === (hour >= 17 || hour < 5 ? 'Good evening' : null), `the door greets "${greeted}" at ${hour}:00`);
      await shot(page, '08-door-chicago');
      await page.getByText("With God's Word", { exact: false }).first().click();
      await page.getByRole('textbox').fill('1990');
      await page.getByText('Continue', { exact: false }).first().click();
      // The picker: Bible Chat & Stories first, nothing picked, Start disabled until a tap, then named.
      const start = page.getByRole('button', { name: 'Choose a journey to start' });
      await start.waitFor({ timeout: 30000 });
      expect((await start.getAttribute('aria-disabled')) === 'true', 'Start is not disabled before a journey is picked');
      expect((await page.locator('[role=radio][aria-checked=true]').count()) === 0, 'a journey is preselected on a first run');
      expect(/^Bible Chat & Stories/.test((await page.locator('[role=radio]').first().innerText()).trim()), 'Bible Chat & Stories is not the first journey');
      expect(await fits(page), 'the journey picker is wider than 390 px');
      await shot(page, '08b-picker-first-run');
      await page.locator('[role=radio]').first().click();
      expect((await page.locator('[role=radio][aria-checked=true]').count()) === 1, 'tapping Bible Chat & Stories did not pick it');
      await shot(page, '08c-picker-bible-chat-picked');
      await page.getByText('Start Bible Chat & Stories', { exact: false }).first().click();
      const today = await page.waitForURL(url => new URL(url).pathname === '/today', { timeout: 30000 }).then(() => true, () => false);
      expect(today, `Start on a first run went to ${new URL(page.url()).pathname}, not /today`);
      await page.goBack().catch(() => undefined);
      await page.waitForTimeout(1500);
      expect(!/What do you need tonight\?/.test(await body(page)), `back from Today shows the front door (${new URL(page.url()).pathname})`);
      await shot(page, '09-back-from-today');
      await context.close();
      // The first-run picker in dark mode.
      const darkPicker = await open('/journeys', { ...adult, journey: undefined }, 'dark');
      await darkPicker.page.getByRole('button', { name: 'Choose a journey to start' }).waitFor({ timeout: 30000 });
      expect(await fits(darkPicker.page), 'the dark journey picker is wider than 390 px');
      await shot(darkPicker.page, '08d-picker-first-run-dark');
      await darkPicker.page.locator('[role=radio]').first().click();
      await shot(darkPicker.page, '08e-picker-bible-chat-picked-dark');
      await darkPicker.context.close();
      const evening = await open('/', null, 'dark', { timezoneId: 'Europe/London' });
      await evening.page.getByText("With God's Word", { exact: false }).first().waitFor({ timeout: 30000 });
      const h = await evening.page.evaluate(() => new Date().getHours());
      expect(/Good evening\./.test(await body(evening.page)) === (h >= 17 || h < 5), `the door at ${h}:00 London greets wrongly`);
      await shot(evening.page, '10-door-london-dark');
      await evening.context.close();
    });
    // 6. Age bands: a teen opens on Young Faith; a child (Spanish) never sees it.
    await section('6. age bands', async () => {
      const teen = await open('/journeys', { ...adult, age: 'teen', voice: 'teen', journey: undefined });
      expect(await shows(teen.page, 'Choose a journey to start'), 'a teen\'s picker preselects a journey');
      expect(/^Young Faith/.test((await teen.page.locator('[role=radio]').first().innerText()).trim()), 'a teen\'s picker does not list Young Faith first');
      await shot(teen.page, '11-picker-teen');
      await teen.context.close();
      const child = await open('/journeys', { ...adult, age: 'child', language: 'es', journey: undefined });
      await child.page.getByText('Elige un camino para comenzar', { exact: false }).first().waitFor({ timeout: 30000 });
      expect(!/Young Faith|13 a 17/.test(await body(child.page)), 'a child is offered Young Faith');
      await shot(child.page, '12-picker-child-es');
      await child.context.close();
    });
    // 7. The age-correction wait: said once, muted (wine is only for a wrong year).
    await section('7. age wait', async () => {
      const { page, context } = await open('/age?correct=1', { ...adult, age: 'teen', voice: 'teen', ageSetAt: Date.now() });
      expect(await shows(page, 'once, 7 days after'), 'the correction screen does not show the rule');
      await page.getByRole('textbox').fill('1990');
      await page.getByText('Continue', { exact: false }).first().click();
      expect(await shows(page, 'older age group from'), 'the wait date is not shown');
      const text = await body(page);
      expect(!/once, 7 days after/.test(text), 'the wait is said twice (rule and date)');
      const colour = await page.getByText('older age group from', { exact: false }).first().evaluate(el => getComputedStyle(el).color);
      expect(colour !== 'rgb(163, 48, 58)', `the wait is in wine (${colour})`);
      await shot(page, '13-age-wait');
      await context.close();
    });
    // 8. A slow phone's first paint is the mark (50 KB/s, 400 ms).
    await section('8. slow first paint', async () => {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50 * 1024, uploadThroughput: 50 * 1024 });
      // The HTML arrives long before the 380 KB bundle; the mark must be on screen while the bundle loads.
      await page.goto(base + '/', { waitUntil: 'commit', timeout: 60000 });
      const mark = await page.waitForSelector('#root .first-paint svg.mark.light', { state: 'visible', timeout: 10000 }).then(() => true, () => false);
      expect(mark, 'the first paint on a slow phone has no mark');
      const preloads = await page.evaluate(() => document.querySelectorAll('link[rel=preload][as=font]').length);
      expect(preloads >= 4, `the page preloads ${preloads} fonts (want 4)`);
      await shot(page, '14-slow-first-paint');
      await context.close();
    });
    // 15. "3 AM, back to sleep" (21 Nov 2026): with ?hour=3 Nights and Today are one calm button on night, nothing
    // wider than the phone; at ?hour=22 and ?hour=6 there is no button and the screen follows the light phone.
    // "For when you've lost someone" fits the phone too. (Preview only: the sample night stands in for the audio.)
    const darkBody = page => page.evaluate(() => {
      const bg = [...document.querySelectorAll('div')].map(el => getComputedStyle(el).backgroundColor).find(c => c && c !== 'rgba(0, 0, 0, 0)');
      return bg === 'rgb(14, 26, 34)';
    });
    for (const tab of ['nights', 'today']) {
      await section(`15. ${tab} at 3 AM`, async () => {
      const { page, context } = await open(`/${tab}?hour=3`, adult);
      expect(await shows(page, 'Go back to sleep'), `${tab} at 3 AM: no back-to-sleep button`);
      const text = await body(page);
      expect(!/Psalm Nights|Today's declaration/.test(text), `${tab} at 3 AM shows more than the one button`);
      expect(await darkBody(page), `${tab} at 3 AM is not on night`);
      expect(await fits(page), `${tab} at 3 AM is wider than 390 px`);
      await shot(page, `15-${tab}-3am`);
      await context.close();
      for (const hour of [22, 6]) {
        const later = await open(`/${tab}?hour=${hour}`, adult);
        await later.page.getByText(tab === 'nights' ? 'Psalm Nights' : 'Tonight', { exact: false }).first().waitFor({ timeout: 30000 }).catch(() => undefined);
        expect(!/Go back to sleep/.test(await body(later.page)), `${tab} at ${hour}:00 shows the back-to-sleep button`);
        await later.context.close();
      }
      });
    }
    await section('16. grief', async () => {
      const { page, context } = await open('/grief', adult);
      expect(await shows(page, "For when you've lost someone"), 'the grief page did not open');
      expect(await shows(page, 'The LORD is nigh unto them that are of a broken heart'), 'the grief page has no stored KJV verse');
      expect(await fits(page), 'the grief page is wider than 390 px');
      await shot(page, '16-grief');
      await context.close();
    });
    // 17. Two tabs (21 Nov 2026): with the app open in one tab and a verse loaded, a second tab of the same site
    // loads its verses too. Each tab keeps its own copy of the Bible in memory; nothing is locked to one tab.
    await section('17. two tabs', async () => {
      const first = await open('/grief', adult);
      const verse = 'The LORD is nigh unto them that are of a broken heart';
      expect(await shows(first.page, verse), 'two tabs: the first tab has no verse');
      const second = await first.context.newPage();
      await second.goto(base + '/grief', { waitUntil: 'commit', timeout: 60000 });
      expect(await shows(second, verse), 'two tabs: the second tab shows no verse while the first is open');
      expect(!/could not be loaded/.test(await body(second)), 'two tabs: the second tab says a verse could not be loaded');
      expect(await shows(first.page, verse), 'two tabs: the first tab lost its verses');
      await shot(second, '17-grief-second-tab');
      await first.context.close();
    });
    // 18. More (her catch 24 Nov 2026: the App Store app showed rows tagged "Soon" that opened nothing). On both
    // doors, English and Spanish, 320 and 390 px, light and dark: exactly the rows that open a real screen (My board
    // is the Mindset door's only), none
    // says Soon / Pronto, nothing wider than the phone; each row opens its screen (its heading, its URL) and the
    // way back returns to More.
    {
      const SOON = /(?<![\p{L}])(?:soon|pronto|pr[oó]ximamente)(?![\p{L}])/iu;
      const doors = [
        ['faith-en', adult, [['Settings', '/settings', 'Settings', '←  More'], ['Saved verses', '/bible/saved', 'Saved and highlighted', '←  Back'], ['Journal', '/today/journal', 'Journal', '←  Back']]],
        ['faith-es', { ...adult, journey: 'mi-refugio', voice: 'spanish' }, [['Ajustes', '/settings', 'Settings', '←  Más'], ['Versículos guardados', '/bible/saved', 'Guardados y resaltados', '←  Volver'], ['Diario', '/today/journal', 'Diario', '←  Volver']]],
        ['mindset-en', mindset, [['Settings', '/settings', 'Settings', '←  More'], ['My board', '/board', 'My board', '←  Back'], ['Journal', '/today/journal', 'Journal', '←  Back']]],
        ['mindset-es', { ...mindset, language: 'es' }, [['Ajustes', '/settings', 'Ajustes', '←  Más'], ['Mi tablero', '/board', 'Mi tablero', '←  Volver'], ['Diario', '/today/journal', 'Diario', '←  Volver']]],
      ];
      for (const [name, settings, rows] of doors) {
        for (const [width, scheme] of [[320, 'light'], [390, 'dark'], [320, 'dark'], [390, 'light']]) {
          await section(`18. More ${name} ${width} ${scheme}`, async () => {
          const { page, context } = await open('/more', settings, scheme, { viewport: { width, height: 844 } });
          const ready = await page.getByRole('button', { name: rows[0][0], exact: true }).first().waitFor({ timeout: 30000 }).then(() => true, () => false);
          expect(ready, `More (${name}, ${width} px ${scheme}) has no "${rows[0][0]}" row: ${(await body(page)).slice(0, 200)}`);
          const shown = (await page.locator('[role=button]').allInnerTexts()).map(t => t.replace(/\s*›\s*$/, '').trim()).filter(Boolean);
          expect(JSON.stringify(shown) === JSON.stringify(rows.map(r => r[0])), `More (${name}, ${width} px ${scheme}) rows are ${JSON.stringify(shown)}, want ${JSON.stringify(rows.map(r => r[0]))}`);
          expect(!SOON.test(await body(page)), `More (${name}, ${width} px ${scheme}) says Soon or Pronto`);
          expect(await fits(page), `More (${name}) is wider than ${width} px`);
          await shot(page, `18-more-${name}-${width}-${scheme}`);
          await context.close();
          });
        }
        // Each row opens its own screen and Back comes home, at 390 px light.
        for (const [label, path, heading, back] of rows) {
          await section(`18. More ${name} row ${label}`, async () => {
          const { page, context } = await open('/more', settings);
          const row = page.getByRole('button', { name: label, exact: true }).first();
          if (!await row.waitFor({ timeout: 30000 }).then(() => true, () => false)) { expect(false, `More (${name}): no "${label}" row to tap`); await context.close(); return; }
          await row.click();
          const arrived = await page.waitForURL(url => new URL(url).pathname === path, { timeout: 30000 }).then(() => true, () => false);
          expect(arrived, `More (${name}): "${label}" went to ${new URL(page.url()).pathname}, want ${path}`);
          const titled = await page.getByRole('heading', { name: heading, exact: true }).first().waitFor({ timeout: 30000 }).then(() => true, () => false);
          expect(titled, `More (${name}): "${label}" opened no "${heading}" heading: ${(await body(page)).slice(0, 200)}`);
          expect(!SOON.test(await body(page)), `${path} (${name}) says Soon or Pronto`);
          await shot(page, `18-more-${name}-open-${path.replaceAll('/', '-').slice(1)}`);
          const tapped = await page.getByText(back, { exact: true }).first().click({ timeout: 10000 }).then(() => true, () => false);
          expect(tapped, `More (${name}): ${path} has no "${back}" to tap`);
          if (!tapped) { await context.close(); return; }
          const home = await page.waitForURL(url => new URL(url).pathname === '/more', { timeout: 30000 }).then(() => true, () => false);
          expect(home, `More (${name}): Back from ${path} went to ${new URL(page.url()).pathname}, not /more`);
          await context.close();
          });
        }
      }
    }
    // 19. A chat that closes while it is being read (1 Jan 2027: saying an age under 13 in chat closed chat, and the
    // tab bar sent her to Today before the closing message and its help lines could be read; the render tests mount
    // the chat screen without the tab bar and passed). The chat server is faked; English and Mi Refugio's Spanish,
    // an adult and a teen. The reply stays until she leaves, and the next visit has no chat. Chat opens on one of two
    // cards first: the private one, or the free one (the teen here, and any phone whose private-first answer is slow,
    // as on a cold CI run), so the step takes whichever shows.
    for (const [name, settings, today] of [
      ['adult en', adult, 'Today'],
      ['teen en', { ...adult, age: 'teen', voice: 'teen' }, 'Today'],
      ['adult es', { ...adult, journey: 'mi-refugio', voice: 'spanish' }, 'Hoy'],
    ]) {
      await section(`19. chat closes while open, ${name}`, async () => {
        const noon = new Date(); noon.setHours(12, 0, 0, 0);
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'cross-origin-resource-policy': 'cross-origin' };
        const replies = {
          token: { token: 'aaaaaaaaaaaa.bbbbbbbbbbbb', installId: '00000000-0000-4000-8000-000000000001' },
          'chat/first': { private: name !== 'teen en' },
          'age-mark': { cleared: false },
          chat: { kind: 'answer', ai: false, fixed: true, helpLines: true, teenRules: true, chatClosed: true, text: 'TEST closing reply. Call or text 988.', scripture: [], remaining: null, limit: null, reminder: false },
        };
        const { page, context } = await open('/today', settings, 'light', {}, noon, c => c.route(/\/api\//, route => {
          if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
          const path = new URL(route.request().url()).pathname.split('/api/')[1];
          return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(replies[path] ?? {}) });
        }));
        const chatTab = page.locator('a[href="/chat"]');
        await chatTab.first().click({ timeout: 30000 });
        const box = page.locator('textarea');
        const card = page.locator('[role=button]', { hasText: /I understand|Entiendo|Continue with free chat|Seguir con el chat gratis/ }).first();
        if (!await card.waitFor({ timeout: 30000 }).then(() => true, () => false)) {
          throw new Error(`no consent card 30 s after the Chat tab; on ${new URL(page.url()).pathname}, still loading: ${await page.locator('[data-testid=chat-loading]').count()}, screen ends: ${(await body(page)).replace(/\n+/g, ' | ').slice(-600)}`);
        }
        say(`   card: ${await card.innerText()}`);
        await card.click();
        await box.fill('TEST I am 12');
        await page.getByRole('button', { name: /^(Send|Enviar)$/ }).click();
        const reply = page.getByText('TEST closing reply', { exact: false });
        expect(await reply.first().waitFor({ timeout: 30000 }).then(() => true, () => false), `closing chat (${name}): the reply never appeared`);
        await page.waitForTimeout(3000);
        const text = await body(page);
        expect(new URL(page.url()).pathname === '/chat' && /TEST closing reply\. Call or text 988\./.test(text), `closing chat (${name}): 3 s after it closed she is on ${new URL(page.url()).pathname} and the reply with 988 is ${/TEST closing reply/.test(text) ? 'there' : 'gone'}`);
        expect(await fits(page), `closing chat (${name}) is wider than 390 px`);
        expect(await page.locator('textarea:visible, [data-testid=chat-new]:visible').count() === 0, `closing chat (${name}): the message box or New chat is still there`);
        await shot(page, `19-chat-closed-${name.replace(' ', '-')}`);
        await page.getByText(today, { exact: true }).last().click();
        const left = await page.waitForURL(url => new URL(url).pathname === '/today', { timeout: 30000 }).then(() => true, () => false);
        expect(left, `closing chat (${name}): the ${today} tab did not leave chat`);
        expect(await chatTab.count() === 0, `closing chat (${name}): the Chat tab is still there after leaving`);
        await page.goBack().catch(() => undefined);
        await page.waitForTimeout(1500);
        expect(new URL(page.url()).pathname !== '/chat' && !await reply.first().isVisible(), `closing chat (${name}): going back shows the closed chat again (${new URL(page.url()).pathname})`);
        await page.goto(base + '/chat', { waitUntil: 'commit', timeout: 60000 });
        const turned = await page.waitForURL(url => new URL(url).pathname === '/today', { timeout: 30000 }).then(() => true, () => false);
        expect(turned && !await reply.first().isVisible(), `closing chat (${name}): opening /chat again does not go to Today`);
        await context.close();
      });
    }
    await parentControls({ section, open, shot, shows, expect });
  } finally {
    await browser.close();
    local?.server.close();
  }
  return { passed, failures };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const target = process.argv[2];
  if (!target) { console.error('usage: check.mjs <dist | url>'); process.exit(2); }
  const { passed, failures } = await check(target);
  if (failures.length || passed === 0) {
    console.error(`NAMED STOP [PREVIEW_CHECK_FAILED] ${failures.length} failure(s):\n- ${failures.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`OUTPUT preview-check: ${passed} checks passed`);
}
