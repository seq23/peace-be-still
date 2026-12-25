// Picture branch only (never merged): the story player on an emulator, at phone and tablet sizes, normal and
// largest text; then one full play recorded, picture and sound, to prove the hold and that the last word is heard.
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [apk, out] = process.argv.slice(2);
const PKG = 'com.peacebestillapp.mobile';
const all = join(out, 'all');
mkdirSync(all, { recursive: true });
const words = language => JSON.parse(readFileSync(new URL(`../../app/src/i18n/${language}.json`, import.meta.url), 'utf8'));
const manifest = await (await fetch('https://peacebestillapp.com/api/story-shorts/manifest.json')).json();

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const shell = command => { try { return adb('shell', command); } catch (error) { return String(error.stdout ?? ''); } };
const picture = name => writeFileSync(join(all, `${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 }));
const screen = () => { shell('rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml'); return shell('cat /sdcard/ui.xml'); };
const log = line => { console.log(line); writeFileSync(join(out, 'report.txt'), `${line}\n`, { flag: 'a' }); };

/** Every node with a label: its words and where it is. */
function nodes() {
  return screen().split('<node ').flatMap(node => {
    const bounds = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
    const labels = [...node.matchAll(/(?:text|content-desc)="([^"]*)"/g)].map(m => m[1]).filter(Boolean);
    return bounds && labels.length ? [{ labels, box: bounds.slice(1).map(Number) }] : [];
  });
}
const find = start => nodes().find(n => n.labels.some(l => l === start || l.startsWith(`${start}, `)));
async function until(what, label, seconds = 90) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const hit = find(label);
    if (hit) return hit;
    await sleep(1000);
  }
  picture(`FAILED-${what}`);
  writeFileSync(join(out, 'FAILED-screen.xml'), screen());
  writeFileSync(join(out, 'FAILED-log.txt'), shell('logcat -d -t 400 *:W ReactNativeJS:V'));
  throw new Error(`NAMED STOP SHOT_TIMEOUT: ${what}`);
}
const tap = ({ box: [x1, y1, x2, y2] }) => shell(`input tap ${(x1 + x2) >> 1} ${(y1 + y2) >> 1}`);
const open = path => { shell(`am force-stop ${PKG}`); shell(`am start -a android.intent.action.VIEW -d 'peacebestill://${path}' -p ${PKG}`); };

/** Nothing over the picture, and every bar on the screen: read off the phone's own tree. */
function layout(name, t) {
  const at = label => find(label)?.box;
  const close = at(t['shorts.close']);
  const mute = at(t['shorts.mute']) ?? at(t['shorts.unmute']);
  const read = at(t['shorts.readFull']);
  const video = (at(t['shorts.pause']) ?? at(t['shorts.play']) ?? at(t['shorts.replay']));
  if (!close || !mute || !read || !video) return log(`LAYOUT ${name}: NOT READ (close ${!!close}, mute ${!!mute}, read ${!!read}, video ${!!video})`);
  const clear = close[3] <= video[1] && mute[3] <= video[1] && read[1] >= video[3];
  log(`LAYOUT ${name}: ${clear ? 'clear' : 'OVERLAP'} close y${close[1]}-${close[3]} mute y${mute[1]}-${mute[3]} video y${video[1]}-${video[3]} read y${read[1]}-${read[3]}`);
}

adb('install', '-r', apk);
const SIZES = { '320': ['640x1136', 320], '360': ['720x1280', 320], '390': ['1170x2532', 480], pixel7: ['1080x2400', 420], tablet: ['1200x1920', 320] };
function wear(size, font) {
  shell(`wm size ${SIZES[size][0]}`);
  shell(`wm density ${SIZES[size][1]}`);
  shell(`settings put system font_scale ${font}`);
}
async function faith(language) {
  open(`wish?shot=${language}-faith`);
  await sleep(12_000);
}

async function run(size, font, language, id, tag) {
  const t = words(language);
  const name = `${tag}-${size}-${font === 1 ? 'normal' : 'largest'}`;
  wear(size, font);
  open(`shorts/${id}`);
  await until(`${name}-open`, t['shorts.pause']);
  const started = Date.now();
  await sleep(2500);
  picture(`${name}-1first`);
  layout(name, t);
  await sleep(Math.max(0, 24_000 - (Date.now() - started)));
  picture(`${name}-2middle`);
  tap(await until(`${name}-mute`, t['shorts.mute']));
  await until(`${name}-muted`, t['shorts.unmute']);
  picture(`${name}-3muted`);
  tap(await until(`${name}-unmute`, t['shorts.unmute']));
  await until(`${name}-end`, t['shorts.replay'], 120);
  await sleep(1000);
  picture(`${name}-4end`);
  layout(`${name} at the end`, t);
}

/** One whole play, recorded: the last seconds' frames, and whether the last word reached the phone's speaker. */
async function proof(language, id) {
  const t = words(language);
  const name = `proof-${language}`;
  const item = manifest.items.find(i => i.id === id);
  wear('pixel7', 1);
  shell(`am force-stop ${PKG}`);
  const raw = join(out, `${name}.pcm`);
  const file = createWriteStream(raw);
  const ear = spawn('parec', ['-d', 'emu.monitor', '--raw', '--format=s16le', '--rate=8000', '--channels=1']);
  ear.stdout.pipe(file);
  const eye = spawn('adb', ['shell', 'screenrecord', '--size', '540x1200', '--bit-rate', '2000000', '--time-limit', '150', `/sdcard/${name}.mp4`]);
  const recorded = new Promise(done => eye.on('close', done));
  open(`shorts/${id}`);
  await until(`${name}-end`, t['shorts.replay'], 140);
  await sleep(2000);
  picture(`${name}-end`);
  shell('pkill -INT screenrecord');
  await recorded;
  await sleep(1000);
  ear.kill('SIGINT');
  await new Promise(done => file.on('close', done));
  const movie = join(out, `${name}.mp4`);
  adb('pull', `/sdcard/${name}.mp4`, movie);

  const source = join(out, `${name}-source.mp4`);
  writeFileSync(source, Buffer.from(await (await fetch(`https://peacebestillapp.com/api/story-shorts/${id}.mp4?v=${manifest.version}`)).arrayBuffer()));
  const pcm = join(out, `${name}-source.pcm`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', source, '-ac', '1', '-ar', '8000', '-f', 's16le', pcm]);
  sound(name, item, readFileSync(pcm), readFileSync(raw));

  // Frames of the recording (the emulator writes one only when the screen changes), the last 14 of them.
  const frames = join(out, `${name}-frames`);
  mkdirSync(frames, { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', movie, '-vf', 'fps=2,scale=270:-1', join(frames, 'f%04d.png')]);
  const last = readdirSync(frames).sort().slice(-14).map(f => join(frames, f));
  execFileSync('montage', ['-label', '%t', ...last, '-tile', '7x', '-geometry', '270x+6+6', join(out, `sheet-${name}-lastframes.jpg`)]);
}

/** Loudness every 20 ms. */
function envelope(buffer) {
  const step = 160;
  const count = Math.floor(buffer.length / 2 / step);
  const e = new Float64Array(count);
  for (let k = 0; k < count; k++) {
    let sum = 0;
    for (let i = 0; i < step; i++) { const v = buffer.readInt16LE((k * step + i) * 2) / 32768; sum += v * v; }
    e[k] = Math.sqrt(sum / step);
  }
  return e;
}
function match(a, from, length, b, at) {
  let ma = 0, mb = 0;
  for (let i = 0; i < length; i++) { ma += a[from + i]; mb += b[at + i]; }
  ma /= length; mb /= length;
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < length; i++) { const x = a[from + i] - ma, y = b[at + i] - mb; ab += x * y; aa += x * x; bb += y * y; }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}
function best(a, from, length, b, first, last) {
  let top = { r: -1, at: -1 };
  for (let at = Math.max(0, first); at <= Math.min(last, b.length - length); at++) {
    const r = match(a, from, length, b, at);
    if (r > top.r) top = { r, at };
  }
  return top;
}
function sound(name, item, sourcePcm, heardPcm) {
  const s = envelope(sourcePcm);
  const h = envelope(heardPcm);
  const peak = Math.max(...h, 0);
  if (peak < 0.005) return log(`SOUND ${name}: NOT CHECKED, the recording is silent (peak ${peak.toFixed(4)})`);
  const loud = Math.max(...s);
  let end = s.length - 1;
  while (end > 0 && s[end] < loud * 0.05) end--;
  const window = 150; // the last 3 s of the reading
  const from = end - window;
  // Line the two up on 20 s from the middle of the story, then look for the last words near where they belong.
  const middle = best(s, 500, 1000, h, 0, h.length);
  const lag = middle.at - 500;
  const tail = best(s, from, window, h, from + lag - 100, from + lag + 100);
  const card = item.durationS - 4;
  log(`SOUND ${name}: the file's last word ends at ${(end / 50).toFixed(2)} s of ${item.durationS} s (the end card starts at ${card.toFixed(2)} s); `
    + `middle match ${middle.r.toFixed(2)}; last 3 s of the reading matched ${tail.r.toFixed(2)} in what the phone played, `
    + `${tail.at < 0 ? 'NOT FOUND' : `${((tail.at - from - lag) / 50).toFixed(2)} s off the middle's timing`}`);
}

await faith('en');
for (const size of Object.keys(SIZES)) for (const font of [1, 2]) await run(size, font, 'en', 'hh-core-001-peace-be-still', 'en');
for (const [size, font] of [['320', 1], ['320', 2], ['pixel7', 1], ['tablet', 1]]) await run(size, font, 'en', 'hh-core-002-red-sea', 'nowords');
await proof('en', 'hh-core-001-peace-be-still');
await faith('es');
for (const [size, font] of [['320', 1], ['320', 2], ['pixel7', 1], ['pixel7', 2]]) await run(size, font, 'es', 'mr-core-001-peace-be-still', 'es');
await proof('es', 'mr-core-001-peace-be-still');

const shots = readdirSync(all).sort();
const sheet = (title, pick) => {
  const files = shots.filter(pick).map(f => join(all, f));
  if (files.length) execFileSync('montage', ['-label', '%t', ...files, '-tile', '4x', '-geometry', '300x660+6+6', '-quality', '82', join(out, `sheet-${title}.jpg`)]);
};
for (const tag of ['en', 'es', 'nowords']) for (const size of Object.keys(SIZES)) sheet(`${tag}-${size}`, f => f.startsWith(`${tag}-${size}-`));
log(`OUTPUT player pictures: ${shots.length}`);
