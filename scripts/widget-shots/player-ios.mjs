// Picture branch only (never merged): the story player on an iPhone Simulator, on the shortest iPhone and a regular
// one, normal and largest text; then one full play recorded, to see the held picture in the last seconds and to
// listen for the last word.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [app, out] = process.argv.slice(2);
const PKG = 'com.peacebestillapp.mobile';
const all = join(out, 'all');
mkdirSync(all, { recursive: true });
const words = language => JSON.parse(readFileSync(new URL(`../../app/src/i18n/${language}.json`, import.meta.url), 'utf8'));
const manifest = await (await fetch('https://peacebestillapp.com/api/story-shorts/manifest.json')).json();

const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const sim = (...args) => run('xcrun', ['simctl', ...args]);
const quietly = fn => { try { return fn(); } catch { return ''; } };
const log = line => { console.log(line); writeFileSync(join(out, 'report.txt'), `${line}\n`, { flag: 'a' }); };
let udid;
const axe = (...args) => run('axe', [...args, '--udid', udid]);
const picture = name => sim('io', udid, 'screenshot', join(all, `${name}.png`));

/** Every element with a size: its words and its box in points. */
function elements() {
  const found = [];
  const walk = node => {
    const f = node.frame;
    const labels = [node.AXLabel, node.AXValue, node.title].filter(Boolean);
    if (f && f.width > 0 && f.height > 0 && labels.length) found.push({ labels, box: [f.x, f.y, f.x + f.width, f.y + f.height].map(Math.round) });
    (node.children ?? []).forEach(walk);
  };
  let tree = '';
  for (let tries = 1; !tree && tries <= 15; tries++) {
    if (tries > 1) run('sleep', ['2']);
    tree = quietly(() => JSON.parse(axe('describe-ui')));
  }
  [tree].flat().filter(Boolean).forEach(walk);
  return found;
}
const find = start => elements().find(n => n.labels.some(l => l === start || String(l).startsWith(`${start}, `)));
async function until(what, label, seconds = 90) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const hit = find(label);
    if (hit) return hit;
    await sleep(1000);
  }
  quietly(() => picture(`FAILED-${what}`));
  writeFileSync(join(out, `FAILED-${what}.json`), quietly(() => axe('describe-ui')) || 'describe-ui failed');
  throw new Error(`NAMED STOP SHOT_TIMEOUT: ${what}`);
}
const tap = ({ box: [x1, y1, x2, y2] }) => axe('tap', '-x', String(Math.round((x1 + x2) / 2)), '-y', String(Math.round((y1 + y2) / 2)));

async function open(path) {
  quietly(() => sim('terminate', udid, PKG));
  sim('launch', udid, PKG);
  await sleep(7000);
  sim('openurl', udid, `peacebestill://${path}`);
  await sleep(2500);
  const ask = find('Open');
  if (ask) tap(ask);
}

async function faith(language) {
  quietly(() => sim('terminate', udid, PKG));
  sim('launch', udid, PKG, '-pbsShot', `${language}-faith`);
  await sleep(12_000);
}

/** Nothing over the picture, and every bar on the screen: read off the phone's own tree. */
function layout(name, t) {
  const at = label => find(label)?.box;
  const close = at(t['shorts.close']);
  const mute = at(t['shorts.mute']) ?? at(t['shorts.unmute']);
  const read = at(t['shorts.readFull']);
  const video = at(t['shorts.pause']) ?? at(t['shorts.play']) ?? at(t['shorts.replay']);
  if (!close || !mute || !read || !video) return log(`LAYOUT ${name}: NOT READ (close ${!!close}, mute ${!!mute}, read ${!!read}, video ${!!video})`);
  const clear = close[3] <= video[1] && mute[3] <= video[1] && read[1] >= video[3];
  log(`LAYOUT ${name}: ${clear ? 'clear' : 'OVERLAP'} close y${close[1]}-${close[3]} mute y${mute[1]}-${mute[3]} video y${video[1]}-${video[3]} read y${read[1]}-${read[3]}`);
}

async function play(device, size, language, id, tag) {
  const t = words(language);
  const name = `${tag}-${device}-${size}`;
  sim('ui', udid, 'content_size', size === 'normal' ? 'large' : 'accessibility-extra-extra-extra-large');
  await open(`shorts/${id}`);
  await until(`${name}-open`, t['shorts.pause']);
  const started = Date.now();
  await sleep(2000);
  picture(`${name}-1first`);
  layout(name, t);
  await sleep(Math.max(0, 24_000 - (Date.now() - started)));
  picture(`${name}-2middle`);
  tap(await until(`${name}-mute`, t['shorts.mute']));
  await until(`${name}-muted`, t['shorts.unmute']);
  picture(`${name}-3muted`);
  tap(await until(`${name}-unmute`, t['shorts.unmute']));
  await until(`${name}-end`, t['shorts.replay'], 140);
  await sleep(1000);
  picture(`${name}-4end`);
  layout(`${name} at the end`, t);
}

/** One whole play, recorded: the last seconds' frames, and whether the last word reached the Mac's speaker. */
async function proof(language, id) {
  const t = words(language);
  const name = `proof-${language}`;
  const item = manifest.items.find(i => i.id === id);
  sim('ui', udid, 'content_size', 'large');
  quietly(() => sim('terminate', udid, PKG));
  const heard = join(out, `${name}.pcm`);
  const ear = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'avfoundation', '-i', ':BlackHole 2ch', '-ac', '1', '-ar', '8000', '-f', 's16le', heard], { stdio: ['pipe', 'inherit', 'inherit'] });
  const earDone = new Promise(done => { ear.on('close', done); ear.on('error', done); });
  const movie = join(out, `${name}.mp4`);
  const eye = spawn('xcrun', ['simctl', 'io', udid, 'recordVideo', '--codec', 'h264', '--force', movie], { stdio: 'inherit' });
  const eyeDone = new Promise(done => eye.on('close', done));
  try {
    await open(`shorts/${id}`);
    await until(`${name}-end`, t['shorts.replay'], 150);
    await sleep(2000);
    picture(`${name}-end`);
    log(`PLAYED ${name}: Replay came up, which the app shows only when the player reached the end of the file`);
  } finally {
    eye.kill('SIGINT');
    await eyeDone;
    ear.kill('SIGINT');
    await Promise.race([earDone, sleep(10_000).then(() => ear.kill('SIGKILL'))]);
  }

  const source = join(out, `${name}-source.mp4`);
  writeFileSync(source, Buffer.from(await (await fetch(`https://peacebestillapp.com/api/story-shorts/${id}.mp4?v=${manifest.version}`)).arrayBuffer()));
  const pcm = join(out, `${name}-source.pcm`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', source, '-ac', '1', '-ar', '8000', '-f', 's16le', pcm]);
  sound(name, item, readFileSync(pcm), existsSync(heard) ? readFileSync(heard) : Buffer.alloc(0));

  // Frames of the recording (the Simulator writes one only when the screen changes), the last 14 of them.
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
  const peak = h.reduce((a, b) => Math.max(a, b), 0);
  if (peak < 0.005) return log(`SOUND ${name}: NOT CHECKED, the recording is silent or empty (peak ${peak.toFixed(4)})`);
  const loud = s.reduce((a, b) => Math.max(a, b), 0);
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

const runtime = JSON.parse(sim('list', 'runtimes', 'available', '-j')).runtimes
  .filter(r => r.identifier.includes('iOS')).sort((a, b) => a.version.localeCompare(b.version, undefined, { numeric: true })).pop();
const devices = JSON.parse(sim('list', 'devices', 'available', '-j')).devices[runtime.identifier] ?? [];
const regular = devices.filter(d => /^iPhone \d+$/.test(d.name)).pop();
function small() {
  for (const [type, label] of [['iPhone-SE-3rd-generation', 'se'], ['iPhone-13-mini', 'mini'], ['iPhone-16e', 'e16']]) {
    const made = quietly(() => sim('create', `pbs-${label}`, `com.apple.CoreSimulator.SimDeviceType.${type}`, runtime.identifier).trim());
    if (made) { log(`DEVICE small: ${type} on iOS ${runtime.version}`); return { udid: made, label }; }
  }
  throw new Error('NAMED STOP SHOT_NO_SMALL_PHONE');
}
log(`DEVICE regular: ${regular.name} on iOS ${runtime.version}`);

let failed = 0;
const attempt = async (what, fn) => {
  try { await fn(); } catch (error) { failed++; log(`FAILED ${what}: ${String(error.message).slice(0, 300)}`); }
};
async function boot(id) {
  udid = id;
  sim('boot', udid);
  sim('bootstatus', udid, '-b');
  sim('install', udid, app);
}

const se = small();
const phones = [
  { id: se.udid, label: se.label, en: ['normal', 'largest'], nowords: ['normal', 'largest'], es: ['normal', 'largest'], proofs: [] },
  { id: regular.udid, label: 'regular', en: ['normal', 'largest'], nowords: ['normal'], es: ['normal'], proofs: [['en', 'hh-core-001-peace-be-still'], ['es', 'mr-core-001-peace-be-still']] },
];
for (const phone of phones) {
  await attempt(`${phone.label} boot`, async () => {
    await boot(phone.id);
    await faith('en');
    for (const size of phone.en) await attempt(`en ${phone.label} ${size}`, () => play(phone.label, size, 'en', 'hh-core-001-peace-be-still', 'en'));
    for (const size of phone.nowords) await attempt(`nowords ${phone.label} ${size}`, () => play(phone.label, size, 'en', 'hh-core-002-red-sea', 'nowords'));
    for (const [language, id] of phone.proofs.filter(p => p[0] === 'en')) await attempt(`proof ${language}`, () => proof(language, id));
    await faith('es');
    for (const size of phone.es) await attempt(`es ${phone.label} ${size}`, () => play(phone.label, size, 'es', 'mr-core-001-peace-be-still', 'es'));
    for (const [language, id] of phone.proofs.filter(p => p[0] === 'es')) await attempt(`proof ${language}`, () => proof(language, id));
    sim('shutdown', phone.id);
  });
}

const shots = readdirSync(all).sort();
for (const tag of ['en', 'es', 'nowords']) for (const phone of phones) {
  const files = shots.filter(f => f.startsWith(`${tag}-${phone.label}-`) && f.endsWith('.png')).map(f => join(all, f));
  if (files.length) execFileSync('montage', ['-label', '%t', ...files, '-tile', '4x', '-geometry', '300x660+6+6', '-quality', '82', join(out, `sheet-${tag}-${phone.label}.jpg`)]);
}
log(`OUTPUT player pictures: ${shots.length}, failed plays: ${failed}`);
if (failed) process.exitCode = 1;
