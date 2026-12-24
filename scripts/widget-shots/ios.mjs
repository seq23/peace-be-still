// Pictures of the iPhone widget on a Simulator, and proof of what the App Group holds (.github/workflows/wish-widget.yml).
// The widget is added through the home screen's own gallery, driven with AXe (github.com/cameroncooke/AXe).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const [app, out, udid] = process.argv.slice(2);
const PKG = 'com.peacebestillapp.mobile';
const GROUP = 'group.com.peacebestillapp.mobile';
const WORDS = { en: 'a quiet house for my children', es: 'una casa tranquila para mis hijos' };
// A few of her words, as they would read on a widget even when the line wraps.
const GLIMPSE = /quiet house|casa tranquila|my children|mis hijos/i;
mkdirSync(out, { recursive: true });

const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const sim = (...args) => run('xcrun', ['simctl', ...args]);
const quietly = fn => { try { return fn(); } catch { return ''; } };
const axe = (...args) => run('axe', [...args, '--udid', udid]);
const picture = name => { sim('io', udid, 'screenshot', join(out, `${name}.png`)); console.log(`picture ${name}`); };
const home = () => axe('button', 'home');

const OCR = join(tmpdir(), 'pbs-ocr');
run('xcrun', ['swiftc', '-o', OCR, fileURLToPath(new URL('ocr.swift', import.meta.url))]);

function stored() {
  const folder = quietly(() => sim('get_app_container', udid, PKG, GROUP).trim());
  const prefs = folder && join(folder, 'Library/Preferences');
  if (!prefs || !existsSync(prefs)) return '';
  return readdirSync(prefs).filter(file => file.endsWith('.plist'))
    .map(file => quietly(() => run('plutil', ['-p', join(prefs, file)]))).join('\n');
}

function holds(lang, state) {
  const text = stored();
  const words = Object.values(WORDS).some(line => text.includes(line));
  if (state === 'shown') return text.includes(WORDS[lang]);
  // The long wish begins with the short one, so only its own words prove it arrived.
  if (state === 'long') return text.includes('sin prisa');
  return text.includes('PBSWish') && !words;
}

/** Every element on screen with a size: its words and its centre, in points. */
function elements() {
  const found = [];
  const walk = node => {
    const frame = node.frame;
    const words = [node.AXLabel, node.AXValue, node.title].filter(Boolean);
    if (frame && frame.width > 0 && frame.height > 0) found.push({ words, x: Math.round(frame.x + frame.width / 2), y: Math.round(frame.y + frame.height / 2), width: frame.width, height: frame.height });
    (node.children ?? []).forEach(walk);
  };
  const tree = quietly(() => JSON.parse(axe('describe-ui')));
  [tree].flat().filter(Boolean).forEach(walk);
  // Icons on the other home screen pages are listed too: keep only what is on the glass.
  const glass = found[0];
  return glass ? found.filter(element => element.x >= 0 && element.x <= glass.width && element.y >= 0 && element.y <= glass.height) : found;
}

const says = (element, pattern) => element.words.some(word => pattern.test(word.trim()));

/** The words drawn on the glass, placed in points. */
function read() {
  const shot = join(tmpdir(), 'pbs-read.png');
  sim('io', udid, 'screenshot', shot);
  const glass = elements()[0];
  if (!glass) fail('screen-unreadable');
  return JSON.parse(run(OCR, [shot])).map(found => ({ words: [found.text], x: Math.round(found.x * glass.width), y: Math.round(found.y * glass.height) }));
}

// The accessibility tree first; the home screen's edit buttons are only on the glass.
const find = pattern => elements().find(element => says(element, pattern)) ?? read().find(element => says(element, pattern));

// The widget's own frame on the glass (an app icon carries the same name but is small).
const widgetOnGlass = () => elements().some(element => element.width > 100 && element.height > 100 && element.words.some(word => /^Peace Be Still/.test(word)));

// Hold an empty part of the home screen until the icons jiggle and Edit is drawn.
async function editHomeScreen() {
  const glass = elements()[0];
  if (!glass) fail('home-screen-unreadable');
  const x = String(Math.round(glass.width / 2));
  const y = String(Math.round(glass.height * 0.68));
  for (let tries = 1; tries <= 4; tries++) {
    home();
    await sleep(2000);
    axe('touch', '-x', x, '-y', y, '--down', '--up', '--delay', String(2 + tries / 2));
    await sleep(3000);
    picture(`ios-step-edit-${tries}`);
    if (find(/^Edit$/)) return;
  }
  fail('edit-mode');
}

function fail(what) {
  quietly(() => picture(`FAILED-${what}`));
  writeFileSync(join(out, 'FAILED-screen.json'), quietly(() => axe('describe-ui')) || 'describe-ui failed');
  writeFileSync(join(out, 'FAILED-storage.txt'), stored() || 'nothing stored');
  throw new Error(`NAMED STOP SHOT_TIMEOUT: ${what}`);
}

async function until(what, test, seconds = 90) {
  for (let i = 0; i < seconds / 2; i++) {
    if (test()) return;
    await sleep(2000);
  }
  fail(what);
}

async function tap(pattern, what) {
  let hit;
  await until(what, () => (hit = find(pattern)) !== undefined, 40);
  axe('tap', '-x', String(hit.x), '-y', String(hit.y));
  await sleep(2500);
}

async function show(lang, state) {
  quietly(() => sim('terminate', udid, PKG));
  sim('launch', udid, PKG, '-pbsShot', `${lang}-${state}`);
  await until(`${lang}-${state}-stored`, () => holds(lang, state));
  await sleep(3000);
  home();
  await sleep(6000);
}

sim('install', udid, app);
sim('ui', udid, 'appearance', 'light');
await show('en', 'shown');

// Add the widget the way she would: hold the home screen, Edit, Add Widget, search, add.
await editHomeScreen();
await tap(/^Edit$/, 'edit-button');
picture('ios-step-edit-menu');
if (!find(/Search Widgets/)) await tap(/Add Widget$/, 'add-widget-menu');
await tap(/Search Widgets/, 'search-field');
axe('type', 'Peace');
await sleep(3000);
await tap(/^Peace Be Still/, 'app-row');
// The gallery's preview, taken while the wish is set to be shown: it must not carry her words.
picture('ios-gallery-preview-wish-shown');
const drawn = () => [...elements(), ...read()].flatMap(element => element.words).join(' ');
if (GLIMPSE.test(drawn())) throw new Error('NAMED STOP SHOT_PREVIEW_HOLDS_HER_WORDS');
await tap(/Add Widget$/, 'add-button');
if (find(/^Done$/)) await tap(/^Done$/, 'done-button');
home();
await sleep(3000);
picture('ios-step-added');
if (!widgetOnGlass()) fail('widget-not-added');

for (const lang of ['en', 'es']) {
  for (const state of ['hidden', 'shown']) {
    for (const theme of ['light', 'dark']) {
      sim('ui', udid, 'appearance', theme);
      await show(lang, state);
      if (!holds(lang, state)) fail(`storage-${lang}-${state}`);
      if (!widgetOnGlass()) fail(`widget-gone-${lang}-${state}`);
      // The widget itself must show her words when she chose to, and never otherwise.
      await until(`${lang}-${state}-${theme}-drawn`, () => GLIMPSE.test(drawn()) === (state === 'shown'), 30);
      picture(`ios-${lang}-${state}-${theme}`);
    }
  }
}
sim('ui', udid, 'appearance', 'light');
// Large text and the longest wish, in Spanish: the picture is looked at for a cut line.
sim('ui', udid, 'content_size', 'accessibility-large');
await show('es', 'long');
await until('es-long-drawn', () => GLIMPSE.test(drawn()), 30);
picture('ios-es-long-wish-large-text');
sim('ui', udid, 'content_size', 'large');
await show('en', 'shown');
picture('ios-before-letting-go');
await show('en', 'erased');
if (!widgetOnGlass()) fail('widget-gone-after-letting-go');
await until('after-letting-go-drawn', () => !GLIMPSE.test(drawn()), 30);
picture('ios-after-letting-go');
writeFileSync(join(out, 'storage-after-letting-go.txt'), stored());
console.log('OUTPUT ios: hidden and shown, light and dark, en and es; her words absent from the App Group while hidden and after letting go');
