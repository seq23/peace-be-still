// Picture branch only (never merged), on a 320 pt wide emulator.
// 1. The first screen, EN and ES, at normal, 1.3x and largest text, built from main's two screen files ("before")
//    and from the fix ("after"). Normal size is compared pixel for pixel.
// 2. A Short whose film cannot load (airplane mode), from the fix: the message, Try again, then Try again with the
//    network back. This is the real Android player raising its real error.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [beforeApk, afterApk, out] = process.argv.slice(2);
const PKG = 'com.peacebestillapp.mobile';
const all = join(out, 'all');
mkdirSync(all, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const shell = command => { try { return adb('shell', command); } catch (error) { return String(error.stdout ?? ''); } };
const bytes = () => execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 });
const picture = name => { const file = join(all, `${name}.png`); writeFileSync(file, bytes()); return file; };
const screen = () => { shell('rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml'); return shell('cat /sdcard/ui.xml'); };
const log = line => { console.log(line); writeFileSync(join(out, 'report.txt'), `${line}\n`, { flag: 'a' }); };
const plain = text => text.replace(/&#10;/g, ' ').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const nodes = xml => xml.split('<node ').flatMap(node => {
  const bounds = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
  const labels = [...node.matchAll(/(?:text|content-desc)="([^"]*)"/g)].map(m => plain(m[1])).filter(Boolean);
  const id = /resource-id="([^"]*)"/.exec(node)?.[1] ?? '';
  const cls = /class="([^"]*)"/.exec(node)?.[1] ?? '';
  return bounds && (labels.length || id) ? [{ labels, id, cls, box: bounds.slice(1).map(Number) }] : [];
});
const find = (xml, words) => nodes(xml).find(n => n.labels.some(l => l === plain(words)));
const has = (xml, words) => nodes(xml).find(n => n.labels.some(l => l.includes(plain(words))));
const byId = (xml, id) => nodes(xml).find(n => n.id.includes(id));
const tap = node => shell(`input tap ${(node.box[0] + node.box[2]) >> 1} ${(node.box[1] + node.box[3]) >> 1}`);
const where = node => (node ? `y${node.box[1]}-${node.box[3]} x${node.box[0]}-${node.box[2]}` : 'NOT ON SCREEN');

function failed(what) {
  picture(`FAILED-${what}`);
  writeFileSync(join(all, `FAILED-${what}.xml`), screen());
  writeFileSync(join(all, `FAILED-${what}.log`), shell('logcat -d -t 400 *:W ReactNativeJS:V'));
  throw new Error(`NAMED STOP SHOT_TIMEOUT: ${what}`);
}

async function until(what, match, seconds = 150) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const xml = screen();
    const found = match(xml);
    if (found) return { xml, found };
    // A slow emulator's "isn't responding" box, and Android's ask to send notifications.
    const box = nodes(xml).find(n => n.labels.some(l => l === 'Wait' || l === 'Allow'));
    if (box) tap(box);
    await sleep(1500);
  }
  return failed(what);
}

const HEIGHT = 1136;
const words = lang => JSON.parse(readFileSync(`app/src/i18n/${lang}.json`, 'utf8'));
const LOCALES = { en: 'en-US', es: 'es-ES' };
function fresh(lang, font) {
  shell('wm size 640x1136');
  shell('wm density 320');
  shell(`settings put system font_scale ${font}`);
  shell(`pm clear ${PKG}`);
  shell(`cmd locale set-app-locales ${PKG} --user 0 --locales ${LOCALES[lang]}`);
  shell(`am start -W -n ${PKG}/.MainActivity`);
}
const swipeUp = () => shell(`input swipe 320 ${Math.round(HEIGHT * 0.78)} 320 ${Math.round(HEIGHT * 0.3)} 900`);

const shots = {};
for (const [tag, apk] of [['before', beforeApk], ['after', afterApk]]) {
  adb('install', '-r', apk);
  const SIZES = { '1.0': 'normal', '1.3': 'large', '2.0': 'largest' };
  for (const lang of ['en', 'es']) for (const font of Object.keys(SIZES)) {
    const t = words(lang);
    const id = `${tag}-${lang}-${SIZES[font]}`;
    fresh(lang, font);
    await until(id, xml => find(xml, t['door.title']));
    await sleep(3000);
    const files = [];
    const seen = {};
    let last = '';
    for (let page = 0; page < 10; page++) {
      const xml = screen();
      const state = JSON.stringify(nodes(xml));
      if (state === last) break;
      last = state;
      files.push(picture(`${id}-${page}`));
      for (const key of ['door.faith.title', 'door.faith.detail', 'door.mindset.title', 'door.mindset.detail']) {
        const hit = find(xml, t[key]);
        if (hit && !seen[key]) seen[key] = { page, top: hit.box[1], bottom: hit.box[3] };
      }
      swipeUp();
      await sleep(1500);
    }
    // A card's own label is its title, so where the second card starts is read from that node's top.
    log(`${id}: screens ${files.length}; ${Object.entries(seen).map(([k, v]) => `${k.slice(5)}@screen${v.page} y${v.top}-${v.bottom}`).join('; ')}`);
    shots[id] = files;
  }
}

// Normal size: the two builds must draw the same pixels. The top 60 px hold the phone's clock.
for (const size of ['normal', 'large']) for (const lang of ['en', 'es']) {
  const a = shots[`before-${lang}-${size}`];
  const b = shots[`after-${lang}-${size}`];
  if (a.length !== b.length) { log(`${size} ${lang}: DIFFERENT screen count ${a.length} and ${b.length}`); continue; }
  const counts = a.map((file, i) => {
    const crop = (from, to) => execFileSync('convert', [from, '-crop', `640x${HEIGHT - 60}+0+60`, '+repage', to]);
    crop(file, join(all, 'a.png'));
    crop(b[i], join(all, 'b.png'));
    return spawnSync('compare', ['-metric', 'AE', join(all, 'a.png'), join(all, 'b.png'), join(all, `diff-${size}-${lang}-${i}.png`)], { encoding: 'utf8' }).stderr.trim();
  });
  log(`${size} ${lang}: ${a.length} screens, different pixels per screen: ${counts.join(', ')}`);
}

const column = (file, label, pictures) => {
  execFileSync('convert', ['-background', '#fff', '-fill', '#000', '-pointsize', '17', '-size', '286x30', '-gravity', 'center', `label:${label}`,
    ...pictures.flatMap(f => ['(', f, '-resize', '280x', '-bordercolor', '#d00', '-border', '3x3', ')']), '-background', '#888', '-append', file]);
  return file;
};
const rowOf = (file, columns) => {
  execFileSync('convert', ['-background', '#444', '-gravity', 'north', ...columns.flatMap(f => ['(', f, '-bordercolor', '#000', '-border', '5x5', ')']), '+append', file]);
  return file;
};

// The first screen's sheet: a row a text size; before and after, EN then ES; a column's screenfuls top to bottom.
const names = { normal: 'normal text', large: '1.3x text', largest: 'largest text' };
const rows = Object.keys(names).map(size => rowOf(join(all, `row-${size}.png`), ['en', 'es'].flatMap(lang => ['before', 'after'].map(tag =>
  column(join(all, `col-${tag}-${lang}-${size}.png`), `${tag.toUpperCase()} ${lang.toUpperCase()}, ${names[size]}`, shots[`${tag}-${lang}-${size}`])))));
execFileSync('convert', ['-background', '#444', ...rows, '-append', '-quality', '80', join(out, 'sheet-door.jpg')]);
log('door sheet made');

// A Short that cannot load: onboard online, let Today load its Short cards, cut the network, tap one.
const RETRY_WAIT_MS = 12000;
const columns = [];
for (const [lang, font, size] of [['en', '1.0', 'normal'], ['en', '2.0', 'largest'], ['es', '2.0', 'largest']]) {
  const t = words(lang);
  const id = `short-${lang}-${size}`;
  shell('cmd connectivity airplane-mode disable');
  fresh(lang, '1.0');
  tap((await until(`${id}-door`, xml => find(xml, t['door.faith.title']))).found);
  tap((await until(`${id}-age`, xml => find(xml, t['age.year']))).found);
  await sleep(1500);
  shell('input text 1990');
  await sleep(1000);
  shell('input keyevent 66');
  const radio = xml => nodes(xml).find(n => n.cls.endsWith('RadioButton'));
  tap((await until(`${id}-journeys`, radio)).found);
  const start = t['journeys.start'].split('%')[0];
  tap((await until(`${id}-start`, xml => has(xml, start))).found);
  await sleep(5000);
  // The text size is set now, so onboarding is walked the same way for every size.
  shell(`settings put system font_scale ${font}`);
  shell(`am force-stop ${PKG}`);
  shell(`am start -W -n ${PKG}/.MainActivity`);
  await sleep(6000);
  let card = null;
  for (let page = 0; page < 30 && !card; page++) {
    const hit = byId(screen(), 'story-short-card-');
    if (hit && hit.box[3] - hit.box[1] > 160) card = hit;
    else swipeUp();
    await sleep(1500);
  }
  if (!card) failed(`${id}-no-short`);
  await sleep(8000);
  shell('cmd connectivity airplane-mode enable');
  await sleep(3000);
  const asked = Date.now();
  tap((byId(screen(), 'story-short-card-')) ?? card);
  const message = t['shorts.cantPlay'].slice(0, 24);
  const { xml } = await until(`${id}-message`, x => has(x, message), 60);
  const took = Math.round((Date.now() - asked) / 1000);
  await sleep(2000);
  const retry = find(xml, t['listen.retry']);
  log(`${id}: message after about ${took} s; message ${where(has(xml, message))}; Try again ${where(retry)}; Close ${where(byId(xml, 'shorts-close'))}; Read full story ${where(has(xml, t['shorts.readFull']))}; Mute ${byId(xml, 'shorts-mute') ? 'SHOWN' : 'hidden'}; screen 640x1136`);
  columns.push(column(join(all, `col-${id}.png`), `NO NETWORK ${lang.toUpperCase()}, ${names[size]}`, [picture(id)]));
  if (!retry) failed(`${id}-no-retry`);
  shell('cmd connectivity airplane-mode disable');
  await sleep(10000);
  tap(retry);
  await sleep(RETRY_WAIT_MS);
  const one = picture(`${id}-retried`);
  const first = bytes();
  await sleep(2000);
  const moving = !first.equals(bytes());
  const after = screen();
  log(`${id}: network back, Try again tapped, ${RETRY_WAIT_MS / 1000} s later the screen is ${moving ? 'moving' : 'still'}; message ${after.includes('<node ') ? (has(after, message) ? 'STILL SHOWN' : 'gone') : 'not read (the screen would not dump)'}`);
  if (size === 'largest' && lang === 'en') columns.push(column(join(all, `col-${id}-retried.png`), 'NETWORK BACK, Try again', [one]));
}
execFileSync('convert', [rowOf(join(all, 'row-short.png'), columns), '-quality', '82', join(out, 'sheet-short.jpg')]);
log('DONE');
