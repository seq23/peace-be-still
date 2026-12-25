// Pictures of the letter screen from the web preview (the phone's notification is a stand-in there). TEST words only.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png', '.wasm': 'application/wasm' };
const root = resolve(process.argv[2]);
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = join(root, path);
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin' });
  res.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
const require = createRequire(join(resolve(process.env.PW_DIR), 'node_modules', 'x.js'));
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
const out = resolve(process.env.SHOTS_DIR);
mkdirSync(out, { recursive: true });
const app = resolve('src/i18n');
const problems = [];

const letter = (id, text, opensOn, more = {}) => ({ id, wishId: null, text, at: Date.parse('2026-11-20T15:00:00Z'), opensOn, ...more });
const WORDS = { en: 'TEST Dear me, the flat is quieter now. You made it through the first month.', es: 'TEST Querida yo: la casa está más tranquila ahora. Pasaste el primer mes.', ko: 'TEST 나에게. 첫 달을 잘 지나왔어.', 'zh-Hans': 'TEST 亲爱的我：第一个月你走过来了。', 'zh-Hant': 'TEST 親愛的我：第一個月你走過來了。' };

async function open(language, scheme, width) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme });
  const settings = { door: 'mindset', age: 'adult', ageSetAt: 0, voice: 'plain', language, journey: 'living-in-the-end' };
  const book = { v: 1, wish: { id: 'w1', text: 'TEST a calm home', at: 1 }, pages: [], letters: [letter('a', WORDS[language], '2027-03-01'), letter('b', WORDS[language], '2026-01-01', { openedAt: Date.parse('2026-01-02T15:00:00Z') })] };
  await context.addInitScript(entries => {
    if (sessionStorage.getItem('__seeded')) return;
    for (const [k, v] of entries) localStorage.setItem(k, v);
    sessionStorage.setItem('__seeded', '1');
  }, [['peace-be-still-settings', JSON.stringify(settings)], ['peace-be-still-wish', JSON.stringify(book)], ['pbs-preview-paid', '1'], ['pbs-preview-hour', '12']]);
  const page = await context.newPage();
  page.on('pageerror', error => problems.push(`${language} ${scheme} ${width}: ${error.message}`));
  await page.goto(`${base}/way/letter?paid=1`, { waitUntil: 'commit' });
  return { context, page };
}
/** Twice the text, the nearest the web preview comes to the phone's large text sizes. */
const larger = page => page.evaluate(() => {
  const all = [...document.querySelectorAll('[dir], input, textarea')].filter(el => !el.dataset.big);
  const sizes = all.map(el => { const s = getComputedStyle(el); return [parseFloat(s.fontSize), parseFloat(s.lineHeight)]; });
  all.forEach((el, i) => { el.dataset.big = '1'; el.style.fontSize = `${sizes[i][0] * 2}px`; if (sizes[i][1]) el.style.lineHeight = `${sizes[i][1] * 2}px`; });
});
// The screen scrolls inside itself, so the window is made as tall as what it holds before each picture.
async function picture(page, name, width) {
  const tall = await page.evaluate(() => Math.max(...[...document.querySelectorAll('div')].map(el => el.scrollHeight)));
  await page.setViewportSize({ width, height: Math.min(Math.max(844, tall + 120), 6000) });
  await page.waitForTimeout(400);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (wide > 0) problems.push(`${name}: ${wide}px wider than the screen`);
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: true });
  await page.setViewportSize({ width, height: 844 });
}

async function walk(language, scheme, width, big) {
  const t = JSON.parse(readFileSync(join(app, `${language}.json`), 'utf8'));
  const tag = `${language}-${scheme}-${width}${big ? '-large' : ''}`;
  const { context, page } = await open(language, scheme, width);
  try {
    await page.getByText(t['quiet.letter.tell']).first().waitFor({ timeout: 45000 });
    if (big) await larger(page);
    await picture(page, `${tag}-1-list`, width);
    await page.getByRole('switch', { name: t['quiet.letter.tell'] }).first().click();
    await page.getByText(t['quiet.letter.share']).first().click();
    await page.getByText(t['quiet.letter.leaves']).waitFor();
    if (big) await larger(page);
    const on = await page.getByRole('switch', { name: t['quiet.letter.tell'] }).first().getAttribute('aria-checked');
    if (on !== 'true') problems.push(`${tag}: the switch did not turn on (${on})`);
    await picture(page, `${tag}-2-on-and-leaving`, width);
    await page.getByLabel(t['quiet.letter.box']).fill(WORDS[language]);
    await page.getByRole('button', { name: t['quiet.letter.seal'] }).click();
    await page.waitForTimeout(900);
    if (big) await larger(page);
    await picture(page, `${tag}-3-just-sealed`, width);
  } catch (error) {
    problems.push(`${tag}: ${error.message.split('\n')[0]}`);
    await page.screenshot({ path: join(out, `${tag}-FAILED.png`), fullPage: true }).catch(() => undefined);
  }
  await context.close();
}

for (const language of ['en', 'es']) for (const scheme of ['light', 'dark']) for (const width of [320, 390]) await walk(language, scheme, width, false);
for (const language of ['ko', 'zh-Hans', 'zh-Hant']) await walk(language, 'light', 320, false);
for (const language of ['en', 'es']) await walk(language, 'light', 320, true);
await browser.close();
server.close();
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'PICTURES OK');
process.exit(problems.length ? 1 : 0);
