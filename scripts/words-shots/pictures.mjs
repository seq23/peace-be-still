// Picture branch only (never merged): the first screen (door) and the price screen on an emulator, in five
// languages at 390x844 and 320x568, and EN and ES at the largest text size. Every screenful is kept, so a
// line below the fold is seen too. The same walk runs on main's words to say what moved below the fold.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [newApk, oldApk, out] = process.argv.slice(2);
const PKG = 'com.peacebestillapp.mobile';
const all = join(out, 'all');
mkdirSync(all, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const shell = command => { try { return adb('shell', command); } catch (error) { return String(error.stdout ?? ''); } };
const picture = name => { const file = join(all, `${name}.png`); writeFileSync(file, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 })); return file; };
const screen = () => { shell('rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml'); return shell('cat /sdcard/ui.xml'); };
const log = line => { console.log(line); writeFileSync(join(out, 'report.txt'), `${line}\n`, { flag: 'a' }); };
const plain = text => text.replace(/&#10;/g, ' ').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

function nodes(xml) {
  return xml.split('<node ').flatMap(node => {
    const bounds = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
    const labels = [...node.matchAll(/(?:text|content-desc)="([^"]*)"/g)].map(m => plain(m[1])).filter(Boolean);
    return bounds && labels.length ? [{ labels, box: bounds.slice(1).map(Number) }] : [];
  });
}
const has = (xml, words) => nodes(xml).find(n => n.labels.some(l => l.includes(plain(words))));
async function until(what, words, seconds = 120) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const xml = screen();
    if (has(xml, words)) return xml;
    // A system "isn't responding" box on a slow runner: wait, never close the app.
    const wait = nodes(xml).find(n => n.labels.includes('Wait'));
    if (wait) shell(`input tap ${(wait.box[0] + wait.box[2]) >> 1} ${(wait.box[1] + wait.box[3]) >> 1}`);
    await sleep(1500);
  }
  picture(`FAILED-${what}`);
  writeFileSync(join(out, 'FAILED-screen.xml'), screen());
  writeFileSync(join(out, 'FAILED-log.txt'), shell('logcat -d -t 400 *:W ReactNativeJS:V'));
  throw new Error(`NAMED STOP SHOT_TIMEOUT: ${what}`);
}

const SIZES = { '390': ['1170x2532', 480], '320': ['640x1136', 320] };
const LOCALES = { en: 'en-US', es: 'es-ES', ko: 'ko-KR', 'zh-Hans': 'zh-Hans-CN', 'zh-Hant': 'zh-Hant-TW' };
const height = size => Number(SIZES[size][0].split('x')[1]);
function wear(size, font) {
  shell(`wm size ${SIZES[size][0]}`);
  shell(`wm density ${SIZES[size][1]}`);
  shell(`settings put system font_scale ${font}`);
}
const open = url => shell(`am start -W -a android.intent.action.VIEW -d '${url}' -p ${PKG}`);

/** Every screenful from the top down. Returns the pictures and, for each wanted line, where it was first seen whole. */
async function walk(name, size, wanted, keep) {
  const seen = {};
  const files = [];
  let last = '';
  for (let page = 0; page < 14; page++) {
    const xml = screen();
    const state = JSON.stringify(nodes(xml));
    if (state === last) break;
    last = state;
    if (keep) files.push(picture(`${name}-${page}`));
    for (const [key, words] of Object.entries(wanted)) {
      const hit = has(xml, words);
      // Whole = its box ends above the bottom edge, not clipped by it.
      if (hit && !seen[key] && hit.box[3] < height(size) - 2) seen[key] = { page, box: hit.box };
    }
    const x = Number(SIZES[size][0].split('x')[0]) >> 1;
    shell(`input swipe ${x} ${Math.round(height(size) * 0.78)} ${x} ${Math.round(height(size) * 0.3)} 900`);
    await sleep(1200);
  }
  return { seen, files };
}

const sheets = {};
async function run(apk, tag, keep) {
  adb('install', '-r', apk);
  const runs = [];
  for (const size of ['390', '320']) for (const lang of Object.keys(LOCALES)) runs.push({ size, lang, font: '1.0' });
  for (const size of ['390', '320']) for (const lang of ['en', 'es']) runs.push({ size, lang, font: '2.0' });
  for (const { size, lang, font } of runs) {
    const t = JSON.parse(readFileSync(join(process.env.WORDS, tag, `${lang}.json`), 'utf8'));
    const id = `${tag}-${size}-${lang}-${font === '1.0' ? 'normal' : 'largest'}`;
    wear(size, font);

    // The first screen, as a new person sees it.
    shell(`pm clear ${PKG}`);
    shell(`cmd locale set-app-locales ${PKG} --user 0 --locales ${LOCALES[lang]}`);
    shell(`am start -W -n ${PKG}/.MainActivity`);
    await until(`${id}-door`, t['door.title']);
    await sleep(2500);
    const door = await walk(`${id}-door`, size, {
      intro: t['door.intro'], faith: t['door.faith.detail'], mindset: t['door.mindset.detail'], tagline: t['door.tagline'],
    }, keep);
    log(`${id} door: screens ${door.files.length || '-'} ${['intro', 'faith', 'mindset', 'tagline'].map(k => door.seen[k] ? `${k}@${door.seen[k].page}` : `${k}@NOT-SEEN`).join(' ')}`);

    // The price screen, for an onboarded adult. The seeding link sets the person up first.
    shell(`am force-stop ${PKG}`);
    open(`peacebestill://wish?shot=${lang}-faith`);
    await sleep(9000);
    shell(`am force-stop ${PKG}`);
    open('peacebestill://paid');
    await until(`${id}-paid`, t['paid.title']);
    // The emulator has no store account, so the plans may never load: the screen is pictured either way.
    await sleep(12000);
    await sleep(1500);
    const paid = await walk(`${id}-paid`, size, {
      intro: t['paid.intro'], chat: t['paid.chat'], nights: t['paid.nights'], stories: t['paid.stories'],
      join: t['paid.join.yearly'].split('%{')[0].trim() || '$', cancel: t['paid.cancel'], terms: t['paid.terms'], privacy: t['paid.privacy'],
    }, keep);
    log(`${id} paid: screens ${paid.files.length || '-'} ${['intro', 'chat', 'nights', 'stories', 'join', 'cancel', 'terms', 'privacy'].map(k => paid.seen[k] ? `${k}@${paid.seen[k].page}` : `${k}@NOT-SEEN`).join(' ')}`);
    if (keep) {
      (sheets[`door-${size}-${font}`] ??= []).push({ lang, files: door.files });
      (sheets[`paid-${size}-${font}`] ??= []).push({ lang, files: paid.files });
    }
  }
}

await run(newApk, 'new', true);
await run(oldApk, 'old', false);

// One sheet a screen, size and text size: a column per language, its screenfuls top to bottom.
for (const [name, columns] of Object.entries(sheets)) {
  const made = columns.map(({ lang, files }) => {
    const column = join(all, `col-${name}-${lang}.jpg`);
    execFileSync('convert', [...files.flatMap(f => ['(', f, '-resize', '390x', '-bordercolor', '#d00', '-border', '0x3', ')']), '-background', '#888', '-append', '-quality', '82', column]);
    return column;
  });
  execFileSync('convert', [...made.flatMap(f => ['(', f, '-bordercolor', '#000', '-border', '6x6', ')']), '-background', '#888', '-gravity', 'north', '+append', '-quality', '80', join(out, `sheet-${name}.jpg`)]);
}
log(`DONE sheets ${Object.keys(sheets).length}`);
