// Picture branch only (never merged): the first screen on a 320 pt wide emulator, EN and ES, at normal and largest
// text, built from main ("before") and from the fix ("after"). Normal size is compared pixel for pixel.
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
const picture = name => { const file = join(all, `${name}.png`); writeFileSync(file, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 })); return file; };
const screen = () => { shell('rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml'); return shell('cat /sdcard/ui.xml'); };
const log = line => { console.log(line); writeFileSync(join(out, 'report.txt'), `${line}\n`, { flag: 'a' }); };
const plain = text => text.replace(/&#10;/g, ' ').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const nodes = xml => xml.split('<node ').flatMap(node => {
  const bounds = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
  const labels = [...node.matchAll(/(?:text|content-desc)="([^"]*)"/g)].map(m => plain(m[1])).filter(Boolean);
  return bounds && labels.length ? [{ labels, box: bounds.slice(1).map(Number) }] : [];
});
const find = (xml, words) => nodes(xml).find(n => n.labels.some(l => l === plain(words)));

async function until(what, words, seconds = 150) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const xml = screen();
    if (find(xml, words)) return xml;
    const wait = nodes(xml).find(n => n.labels.includes('Wait'));
    if (wait) shell(`input tap ${(wait.box[0] + wait.box[2]) >> 1} ${(wait.box[1] + wait.box[3]) >> 1}`);
    await sleep(1500);
  }
  picture(`FAILED-${what}`);
  writeFileSync(join(out, 'FAILED-log.txt'), shell('logcat -d -t 400 *:W ReactNativeJS:V'));
  throw new Error(`NAMED STOP SHOT_TIMEOUT: ${what}`);
}

const HEIGHT = 1136;
const shots = {};
for (const [tag, apk] of [['before', beforeApk], ['after', afterApk]]) {
  adb('install', '-r', apk);
  const SIZES = { '1.0': 'normal', '1.3': 'large', '2.0': 'largest' };
  for (const lang of ['en', 'es']) for (const font of Object.keys(SIZES)) {
    const t = JSON.parse(readFileSync(`app/src/i18n/${lang}.json`, 'utf8'));
    const id = `${tag}-${lang}-${SIZES[font]}`;
    shell('wm size 640x1136');
    shell('wm density 320');
    shell(`settings put system font_scale ${font}`);
    shell(`pm clear ${PKG}`);
    shell(`cmd locale set-app-locales ${PKG} --user 0 --locales ${lang === 'en' ? 'en-US' : 'es-ES'}`);
    shell(`am start -W -n ${PKG}/.MainActivity`);
    await until(id, t['door.title']);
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
      shell(`input swipe 320 ${Math.round(HEIGHT * 0.78)} 320 ${Math.round(HEIGHT * 0.3)} 900`);
      await sleep(1500);
    }
    // A card's own label is its title, so where the second card starts is read from that node's top.
    log(`${id}: screens ${files.length}; ${Object.entries(seen).map(([k, v]) => `${k.slice(5)}@screen${v.page} y${v.top}-${v.bottom}`).join('; ')}`);
    shots[id] = files;
  }
}

// Normal and 1.3x: the two builds must draw the same pixels. The top 60 px hold the phone's clock.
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

// One sheet: a row a text size; before and after, EN then ES; a column's screenfuls top to bottom.
const names = { normal: 'normal text', large: '1.3x text', largest: 'largest text' };
const rows = Object.keys(names).map(size => {
  const columns = ['en', 'es'].flatMap(lang => ['before', 'after'].map(tag => {
    const column = join(all, `col-${tag}-${lang}-${size}.png`);
    execFileSync('convert', ['-background', '#fff', '-fill', '#000', '-pointsize', '17', '-size', '286x30', '-gravity', 'center', `label:${tag.toUpperCase()} ${lang.toUpperCase()}, ${names[size]}`,
      ...shots[`${tag}-${lang}-${size}`].flatMap(f => ['(', f, '-resize', '280x', '-bordercolor', '#d00', '-border', '3x3', ')']), '-background', '#888', '-append', column]);
    return column;
  }));
  const row = join(all, `row-${size}.png`);
  execFileSync('convert', ['-background', '#444', '-gravity', 'north', ...columns.flatMap(f => ['(', f, '-bordercolor', '#000', '-border', '5x5', ')']), '+append', row]);
  return row;
});
execFileSync('convert', ['-background', '#444', ...rows, '-append', '-quality', '80', join(out, 'sheet-door.jpg')]);
log('DONE');
