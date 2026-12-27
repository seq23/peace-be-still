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
  // describe-ui now and then answers "No translation object" for a moment (run 51641731278): ask again, and only
  // after half a minute of that is the screen unreadable.
  let tree = '';
  for (let tries = 1; !tree && tries <= 15; tries++) {
    if (tries > 1) run('sleep', ['2']);
    tree = quietly(() => JSON.parse(axe('describe-ui')));
  }
  [tree].flat().filter(Boolean).forEach(walk);
  // Icons on the other home screen pages are listed too: keep only what is on the glass.
  const glass = found[0];
  return glass ? found.filter(element => element.x >= 0 && element.x <= glass.width && element.y >= 0 && element.y <= glass.height) : found;
}

const says = (element, pattern) => element.words.some(word => pattern.test(word.trim()));

/** The words drawn on the glass, placed in points. */
let glassSize;
function read() {
  // The screen's size never changes, so it is asked once: describe-ui is slow on a runner.
  const glass = (glassSize ??= elements()[0]);
  if (!glass) fail('screen-unreadable');
  const shot = join(tmpdir(), 'pbs-read.png');
  sim('io', udid, 'screenshot', shot);
  return JSON.parse(run(OCR, [shot])).map(found => ({ words: [found.text], x: Math.round(found.x * glass.width), y: Math.round(found.y * glass.height) }));
}

// The accessibility tree first; the home screen's edit buttons are only on the glass.
const find = pattern => elements().find(element => says(element, pattern)) ?? read().find(element => says(element, pattern));

// The widget's own frame on the glass (an app icon carries the same name but is small).
const widget = () => elements().find(element => element.width > 100 && element.height > 100 && element.words.some(word => /^Peace Be Still/.test(word)));
const widgetOnGlass = () => widget() !== undefined;
// The accessibility tree lags behind the glass on a runner: a widget already drawn can be missing from one look.
const widgetSeen = what => until(what, widgetOnGlass, 30);

async function press(hit) {
  axe('tap', '-x', String(hit.x), '-y', String(hit.y));
  await sleep(2500);
}

// Hold an empty part of the home screen until the icons jiggle, then Edit, Add Widget. Edit is tapped at its own
// place (top left) straight after the hold, with no look in between: the text reader misses the pale word on the
// light wallpaper, and iOS leaves this mode on its own while it reads (run 51648297885). Outside this mode a tap
// there lands on the clock and does nothing.
async function openWidgetGallery() {
  read(); // The first text recognition loads slowly; take that hit before the icons jiggle.
  const x = String(Math.round(glassSize.width / 2));
  const y = String(Math.round(glassSize.height * 0.68));
  const edit = { x: Math.round(glassSize.width * 0.175), y: Math.round(glassSize.height * 0.037) };
  for (let tries = 1; tries <= 5; tries++) {
    home();
    await sleep(2000);
    axe('touch', '-x', x, '-y', y, '--down', '--up', '--delay', String(2 + Math.min(tries, 4) / 2));
    await sleep(500);
    await press(edit);
    picture(`ios-step-edit-menu-${tries}`);
    const menu = read();
    if (menu.some(element => says(element, /Search Widgets/))) return;
    const add = menu.find(element => says(element, /Add Widget$/));
    if (!add) continue;
    await press(add);
    return;
  }
  fail('widget-gallery');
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
  await press(hit);
}

async function show(lang, state) {
  quietly(() => sim('terminate', udid, PKG));
  sim('launch', udid, PKG, '-pbsShot', `${lang}-${state}`);
  await until(`${lang}-${state}-stored`, () => holds(lang, state));
  await sleep(3000);
  home();
  await sleep(6000);
  // Opening the app can leave her on the page that holds its icon; Home again goes to the first
  // page, where the widget is.
  if (!widgetOnGlass()) {
    home();
    await sleep(3000);
  }
}

sim('install', udid, app);
sim('ui', udid, 'appearance', 'light');
await show('en', 'shown');

// Add the widget the way she would: hold the home screen, Edit, Add Widget, search, add.
await openWidgetGallery();
await tap(/Search Widgets/, 'search-field');
axe('type', 'Peace');
await sleep(3000);
await tap(/^Peace Be Still/, 'app-row');
// The gallery's preview, taken while the wish is set to be shown: it must not carry her words.
picture('ios-gallery-preview-wish-shown');
const drawn = () => [...elements(), ...read()].flatMap(element => element.words).join(' ');
if (GLIMPSE.test(drawn())) throw new Error('NAMED STOP SHOT_PREVIEW_HOLDS_HER_WORDS');
await tap(/Add Widget$/, 'add-button');
const done = find(/^Done$/);
if (done) await press(done); // Gone already when iOS left the mode by itself.
home();
await sleep(3000);
picture('ios-step-added');
await widgetSeen('widget-not-added');

for (const lang of ['en', 'es']) {
  for (const state of ['hidden', 'shown']) {
    for (const theme of ['light', 'dark']) {
      sim('ui', udid, 'appearance', theme);
      await show(lang, state);
      if (!holds(lang, state)) fail(`storage-${lang}-${state}`);
      await widgetSeen(`widget-gone-${lang}-${state}`);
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
await widgetSeen('widget-gone-after-letting-go');
await until('after-letting-go-drawn', () => !GLIMPSE.test(drawn()), 30);
picture('ios-after-letting-go');
writeFileSync(join(out, 'storage-after-letting-go.txt'), stored());
// Her tap: with the app closed, the quiet widget opens the app on her wish.
await show('en', 'hidden');
quietly(() => sim('terminate', udid, PKG));
await sleep(3000);
await until('before-tap-quiet', () => widgetOnGlass() && !GLIMPSE.test(drawn()), 30);
picture('ios-tap-before');
await press(widget() ?? fail('widget-gone-before-tap'));
await until('tap-opened-her-wish', () => GLIMPSE.test(drawn()), 60);
picture('ios-tap-opened');
console.log('OUTPUT ios: hidden and shown, light and dark, en and es; her words absent from the App Group while hidden and after letting go; a tap on the hidden widget opened her wish');

// The phone's clock and battery follow the app's own light or dark: the phone stays on its light setting
// throughout, so a light clock below can only come from the app. The pictures are looked at.
// A time zone where it is now that hour, so the app's own night (midnight to dawn) can be pictured on any runner.
const zoneAt = hour => { const offset = ((hour - new Date().getUTCHours() + 36) % 24) - 12; return offset >= 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`; };
async function openAt(hour, path) {
  quietly(() => sim('terminate', udid, PKG));
  // Xcode 26 refuses a bare "12:00" ("Invalid, non-ISO date/time string"): the clock takes a full date.
  sim('status_bar', udid, 'override', '--time', `2026-01-09T${String(hour).padStart(2, '0')}:00:00.000+00:00`);
  execFileSync('xcrun', ['simctl', 'launch', udid, PKG], { env: { ...process.env, SIMCTL_CHILD_TZ: zoneAt(hour) } });
  await sleep(8000);
  sim('openurl', udid, `peacebestill://${path}`);
  await sleep(4000);
  const ask = find(/^Open$/);
  if (ask) await press(ask);
  await sleep(5000);
}
sim('ui', udid, 'appearance', 'light');
await show('en', 'shown');
await openAt(12, 'today');
await until('status-light', () => /Nights/.test(drawn()), 30);
picture('ios-status-day');
await openAt(2, 'today');
await until('status-night', () => /Nights/.test(drawn()), 30);
picture('ios-status-after-midnight');
await openAt(12, 'way/pillow');
await tap(/Show my line in the dark/, 'pillow-button');
await until('pillow-dim', () => /Touch anywhere to come back/.test(drawn()), 30);
await sleep(2000);
picture('ios-status-pillow-dim');
await press(find(/Touch anywhere to come back/) ?? fail('pillow-gone'));
await until('pillow-closed', () => !/Touch anywhere to come back/.test(drawn()), 30);
await sleep(2000);
picture('ios-status-pillow-closed');
quietly(() => sim('terminate', udid, PKG));
sim('launch', udid, PKG, '-pbsShot', 'en-faith');
await sleep(8000);
await openAt(12, 'shorts/first');
await until('shorts-player', () => find(/^Close$/) !== undefined, 60);
await sleep(3000);
picture('ios-status-shorts-player');
sim('status_bar', udid, 'clear');
console.log('OUTPUT ios status bar: day, after midnight, the dimmed pillow and the story player, phone on light throughout');
