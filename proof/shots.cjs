// Pictures of the six quiet ways from the web preview, plus the letter walked on a moved clock.
//   node shots.cjs letter   (the clock proof only)      node shots.cjs all
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PW);

const HERE = __dirname;
const APP = path.join(__dirname, '..', 'app');
const DIST = path.join(HERE, 'web');
const OUT = path.join(__dirname, 'pictures');
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  let file = path.join(DIST, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

const words = lang => JSON.parse(fs.readFileSync(path.join(APP, 'src/i18n', `${lang}.json`), 'utf8'));
const LANGS = ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'];
const WISH = {
  en: 'A small house with a porch, and slow mornings', es: 'Una casita con porche y mañanas sin prisa',
  ko: '작은 마루가 있는 집, 느긋한 아침', 'zh-Hans': '一个带门廊的小房子，和不赶时间的早晨', 'zh-Hant': '一個帶門廊的小房子，和不趕時間的早晨',
};
const settings = language => ({ door: 'mindset', age: 'adult', ageSetAt: 0, voice: 'plain', language, journey: 'living-in-the-end' });
const day = 24 * 60 * 60 * 1000;

async function open(browser, base, { lang, width, scheme, book, ways, at }) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: scheme, locale: lang });
  const page = await ctx.newPage();
  await page.clock.install({ time: at ?? new Date('2026-12-24T21:00:00') });
  const seed = { 'peace-be-still-settings': JSON.stringify(settings(lang)) };
  if (book) seed['peace-be-still-wish'] = JSON.stringify(book);
  if (ways) seed['peace-be-still-wish-ways'] = JSON.stringify(ways);
  await ctx.addInitScript(entries => {
    if (sessionStorage.getItem('__seeded')) return;
    for (const [k, v] of entries) localStorage.setItem(k, v);
    sessionStorage.setItem('__seeded', '1');
  }, Object.entries(seed));
  const errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  return { ctx, page, errors, goto: async route => { await page.goto(base + route, { waitUntil: 'load' }); await page.waitForTimeout(700); } };
}

/** Text cut off or pushed off the side: what a person could not read. */
const cut = page => page.evaluate(() => {
  const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const box = el.getBoundingClientRect();
    if (!box.width) continue;
    const style = getComputedStyle(el);
    const clipped = style.overflow === 'hidden' && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2);
    if (box.right > innerWidth + 1 || box.left < -1 || clipped) bad.push(el.textContent.trim().slice(0, 50));
  }
  return bad;
});

/** The phone's own largest text is not on the web: every size on the page doubled stands in for it. */
const bigger = page => page.evaluate(() => {
  const all = [...document.querySelectorAll('body *')].map(el => [el, getComputedStyle(el).fontSize, getComputedStyle(el).lineHeight]);
  for (const [el, size, line] of all) {
    el.style.fontSize = `${parseFloat(size) * 2}px`;
    if (line.endsWith('px')) el.style.lineHeight = `${parseFloat(line) * 2}px`;
  }
});

async function tall(page, width) {
  const need = await page.evaluate(() => Math.max(844, ...[...document.querySelectorAll('div')].map(d => d.scrollHeight > d.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(d).overflowY) ? d.scrollHeight + (innerHeight - d.clientHeight) : 0)));
  await page.setViewportSize({ width, height: Math.min(need + 8, 5000) });
  await page.waitForTimeout(150);
}

const bookFor = (lang, extra = {}) => ({
  v: 1, wish: { id: 'w1', text: WISH[lang], at: 1 }, pages: [],
  letters: [
    { id: 'l1', wishId: 'w1', at: Date.parse('2026-12-01T21:00:00'), opensOn: '2026-12-08', text: 'TEST: ' + WISH[lang] },
    { id: 'l2', wishId: 'w1', at: Date.parse('2026-12-20T21:00:00'), opensOn: '2027-03-20', text: 'TEST sealed' },
  ], ...extra,
});

async function all(browser, base) {
  const report = { pictures: 0, cut: [], errors: [] };
  const sets = [];
  for (const lang of LANGS) for (const width of [320, 390]) for (const scheme of ['light', 'dark']) sets.push({ lang, width, scheme, big: false });
  for (const lang of LANGS) sets.push({ lang, width: 320, scheme: 'light', big: true });
  for (const set of sets) {
    const t = words(set.lang);
    const name = `${set.lang}-${set.width}-${set.scheme}${set.big ? '-large' : ''}`;
    const dir = path.join(OUT, name);
    fs.mkdirSync(dir, { recursive: true });
    const screens = [
      ['01-today', '/today'], ['02-ways', '/ways'],
      ['03-letter', '/way/letter'],
      ['04-letter-opened', '/way/letter', async p => { await p.getByText(new RegExp('^' + t['quiet.letter.open'] + '[\\s›]*$')).first().click(); }],
      ['05-rewrite', '/way/rewrite'],
      ['06-wheel', '/way/wheel', async p => { for (let i = 0; i < 3; i++) await p.locator('textarea, input').nth(i).fill(WISH[set.lang]); }],
      ['07-minute', '/way/minute'],
      ['08-minute-running', '/way/minute', async p => { await p.getByText(t['quiet.minute.start']).first().click(); await p.clock.runFor(22000); }],
      ['09-cups', '/way/cups'],
      ['10-cups-last', '/way/cups', async p => { for (let i = 0; i < 3; i++) await p.getByText(t['quiet.cups.next']).first().click(); }],
      ['11-pillow', '/way/pillow'],
      ['12-pillow-dark', '/way/pillow', async p => { await p.getByText(t['quiet.pillow.dim']).first().click(); }],
    ];
    for (const [label, route, act] of screens) {
      const s = await open(browser, base, { ...set, book: bookFor(set.lang) });
      try {
        await s.goto(route);
        if (act) { await act(s.page); await s.page.waitForTimeout(300); }
        if (set.big) await bigger(s.page);
        await tall(s.page, set.width);
        for (const text of await cut(s.page)) report.cut.push(`${name}/${label}: ${text}`);
        await s.page.screenshot({ path: path.join(dir, `${label}.png`) });
        report.pictures++;
      } catch (e) { report.errors.push(`${name}/${label}: ${String(e).split('\n')[0].slice(0, 160)}`); }
      for (const e of s.errors) report.errors.push(`${name}/${label}: ${e}`);
      await s.ctx.close();
    }
    // One sheet per set, to look at.
    const sheet = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    const page = await sheet.newPage();
    const html = `<body style="margin:0;background:#888;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start;font:12px sans-serif">${fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort()
      .map(f => `<figure style="margin:0;width:258px">${f}<img src="file://${path.join(dir, f)}" style="width:258px;display:block"></figure>`).join('')}</body>`;
    fs.writeFileSync(path.join(dir, 'sheet.html'), html);
    await page.goto(`file://${path.join(dir, 'sheet.html')}`);
    await page.screenshot({ path: path.join(OUT, `sheet-${name}.png`), fullPage: true });
    await sheet.close();
  }
  console.log(JSON.stringify({ pictures: report.pictures, cut: report.cut.length, errors: report.errors.length }));
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  for (const line of [...report.errors.slice(0, 8), ...report.cut.slice(0, 12)]) console.log(line);
}

/** Seal a week on 24 Dec, then walk the clock: closed until the app's new day (4 AM) on the 31st, open after. */
async function letter(browser, base) {
  const t = words('en');
  const s = await open(browser, base, { lang: 'en', width: 390, scheme: 'light', book: { v: 1, wish: { id: 'w1', text: WISH.en, at: 1 }, pages: [] } });
  const dir = path.join(OUT, 'letter-on-a-moved-clock');
  fs.mkdirSync(dir, { recursive: true });
  await s.goto('/way/letter');
  await s.page.locator('textarea, input').first().fill('TEST letter: by now I hope you are sleeping well.');
  await s.page.getByText(t['quiet.letter.week'], { exact: true }).first().click();
  await s.page.getByText(t['quiet.letter.seal']).first().click();
  await s.page.waitForTimeout(600);
  await s.page.screenshot({ path: path.join(dir, '0-sealed-24-dec.png') });
  const moments = [['1-30-dec-23h59', '2026-12-30T23:59:00'], ['2-31-dec-03h59', '2026-12-31T03:59:00'], ['3-31-dec-04h00', '2026-12-31T04:00:30'], ['4-opened', '2026-12-31T04:01:00'], ['5-june-2027', '2027-06-01T12:00:00']];
  for (const [label, at] of moments) {
    await s.page.clock.setSystemTime(new Date(at));
    await s.goto('/way/letter');
    const offered = await s.page.getByText(new RegExp('^' + t['quiet.letter.open'] + '[\\s›]*$')).count();
    if (label === '4-opened' && offered) { await s.page.getByText(new RegExp('^' + t['quiet.letter.open'] + '[\\s›]*$')).first().click(); await s.page.waitForTimeout(500); }
    const shown = await s.page.getByText('by now I hope you are sleeping well').count();
    console.log(label, at, `open-offered=${offered}`, `words-shown=${shown}`);
    // Closed until 4 AM on the 31st; offered then; her words once she opens it, and still there in June.
    const want = { '1-30-dec-23h59': [0, 0], '2-31-dec-03h59': [0, 0], '3-31-dec-04h00': [1, 0], '4-opened': [1, 1], '5-june-2027': [0, 1] }[label];
    if ((offered > 0) !== !!want[0] || (shown > 0) !== !!want[1]) { console.log('WRONG', label); process.exitCode = 1; }
    await s.page.screenshot({ path: path.join(dir, `${label}.png`) });
  }
  for (const e of s.errors) console.log('pageerror', e);
  await s.ctx.close();
}

server.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    fs.mkdirSync(OUT, { recursive: true });
    await letter(browser, base);
    if (process.argv[2] === 'all') await all(browser, base);
  } finally { await browser.close(); server.close(); }
});
