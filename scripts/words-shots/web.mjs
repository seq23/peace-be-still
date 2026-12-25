// TEMPORARY, never merged: quick pictures of the price screen, Nights tab and upsell card from the web preview.
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';

const require = createRequire(join(process.env.PW_DIR, 'x.js'));
const { chromium } = require('playwright-core');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.db': 'application/octet-stream' };
const root = resolve('dist');
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = join(root, path);
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin' });
  res.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: 'chrome' });
const out = resolve('../web-shots');
mkdirSync(out, { recursive: true });
const report = [];
const person = { door: 'faith', age: 'adult', ageSetAt: 0, voice: 'plain', journey: 'psalm-nights' };
const noon = new Date(); noon.setHours(12, 0, 0, 0);
for (const [width, height, tall] of [[390, 844, 1900], [320, 568, 2400]]) {
  for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant']) {
    for (const screen of ['door', 'paid', 'nights', 'today']) {
      // "full" is the whole screen (a tall window), "first" what the phone shows before scrolling.
      for (const [kind, h] of [['first', height], ['full', tall]]) {
        const locale = { en: 'en-US', es: 'es-ES', ko: 'ko-KR', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' }[language];
        const context = await browser.newContext({ viewport: { width, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale });
        await context.clock.setFixedTime(noon);
        // The door is what a new person sees: nothing saved, only the phone's language.
        if (screen !== 'door') await context.addInitScript(value => { localStorage.setItem('peace-be-still-settings', value); }, JSON.stringify({ ...person, language }));
        const page = await context.newPage();
        await page.goto(`${base}/${screen === 'door' ? '' : screen}`, { waitUntil: 'commit', timeout: 60000 });
        await page.waitForTimeout(kind === 'first' ? 6000 : 7000);
        const facts = await page.evaluate(() => ({ text: document.body.innerText, wide: document.documentElement.scrollWidth > window.innerWidth, card: !!document.querySelector('[data-testid="paid-card"]') }));
        const sold = /made for you|hecha para ti|hecho para ti|맞춤|为你(制作|定制)|為你(製作|定製|客製)|8 AM|8:00/i.exec(facts.text);
        report.push(`${screen} ${language} ${width} ${kind}: chars ${facts.text.length}${facts.wide ? ' WIDER-THAN-SCREEN' : ''}${screen === 'today' ? ` card ${facts.card}` : ''}${sold ? ` SOLD?[${sold[0]}]` : ''}`);
        if (screen === 'today' && facts.card) await page.locator('[data-testid="paid-card"]').scrollIntoViewIfNeeded().catch(() => undefined);
        await page.screenshot({ path: join(out, `${screen}-${width}-${language}-${kind}.png`) });
        await context.close();
      }
    }
  }
}
writeFileSync(join(out, 'report.txt'), report.join('\n') + '\n');
console.log(report.join('\n'));
await browser.close();
server.close();
