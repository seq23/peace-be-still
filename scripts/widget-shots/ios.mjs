// Pictures of the iPhone widget on a Simulator, and proof of what the App Group holds (.github/workflows/wish-widget.yml).
// The widget is added through the home screen's own gallery, driven with AXe (github.com/cameroncooke/AXe).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [app, out, udid] = process.argv.slice(2);
const PKG = 'com.peacebestillapp.mobile';
const GROUP = 'group.com.peacebestillapp.mobile';
const WORDS = { en: 'a quiet house for my children', es: 'una casa tranquila para mis hijos' };
mkdirSync(out, { recursive: true });

const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const sim = (...args) => run('xcrun', ['simctl', ...args]);
const quietly = fn => { try { return fn(); } catch { return ''; } };
const axe = (...args) => run('axe', [...args, '--udid', udid]);
const picture = name => { sim('io', udid, 'screenshot', join(out, `${name}.png`)); console.log(`picture ${name}`); };
const home = () => axe('button', 'home');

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
  return found;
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
  await until(what, () => (hit = elements().find(element => element.words.some(word => pattern.test(word.trim())))) !== undefined, 40);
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
home();
await sleep(2000);
const screen = elements()[0];
if (!screen) fail('home-screen-unreadable');
axe('touch', '-x', String(Math.round(screen.width / 2)), '-y', String(Math.round(screen.height * 0.68)), '--down', '--up', '--delay', '2.5');
await sleep(3000);
picture('ios-step-edit-mode');
await tap(/^(Edit|Add Widget)$/, 'edit-button');
if (!elements().some(element => element.words.some(word => /Search Widgets/.test(word)))) await tap(/^Add Widget$/, 'add-widget-menu');
await tap(/Search Widgets/, 'search-field');
axe('type', 'Peace');
await sleep(3000);
await tap(/^Peace Be Still/, 'app-row');
// The gallery's preview, taken while the wish is set to be shown: it must not carry her words.
picture('ios-gallery-preview-wish-shown');
const preview = elements().flatMap(element => element.words).join(' | ');
if (Object.values(WORDS).some(line => preview.includes(line))) throw new Error('NAMED STOP SHOT_PREVIEW_HOLDS_HER_WORDS');
await tap(/Add Widget$/, 'add-button');
await tap(/^Done$/, 'done-button').catch(() => undefined);
home();
await sleep(3000);
picture('ios-step-added');

for (const lang of ['en', 'es']) {
  for (const state of ['hidden', 'shown']) {
    for (const theme of ['light', 'dark']) {
      sim('ui', udid, 'appearance', theme);
      await show(lang, state);
      if (!holds(lang, state)) fail(`storage-${lang}-${state}`);
      picture(`ios-${lang}-${state}-${theme}`);
    }
  }
}
sim('ui', udid, 'appearance', 'light');
await show('en', 'shown');
picture('ios-before-letting-go');
await show('en', 'erased');
picture('ios-after-letting-go');
writeFileSync(join(out, 'storage-after-letting-go.txt'), stored());
console.log('OUTPUT ios: hidden and shown, light and dark, en and es; her words absent from the App Group while hidden and after letting go');
