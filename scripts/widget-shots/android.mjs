// Pictures of the Android widget on an emulator, and proof of what its storage holds (.github/workflows/wish-widget.yml).
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const [apk, out] = process.argv.slice(2);
const PKG = 'com.peacebestillapp.mobile';
const PREFS = `/data/data/${PKG}/shared_prefs/expo.modules.widgets.xml`;
const WORDS = { en: 'a quiet house for my children', es: 'una casa tranquila para mis hijos' };
mkdirSync(out, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const shell = command => { try { return adb('shell', command); } catch (error) { return String(error.stdout ?? ''); } };
const picture = name => { writeFileSync(join(out, `${name}.png`), execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 })); console.log(`picture ${name}`); };
const home = () => shell('input keyevent KEYCODE_HOME');
const open = query => shell(`am start -a android.intent.action.VIEW -d 'peacebestill://wish?${query}' -p ${PKG}`);
const stored = () => shell(`cat ${PREFS} 2>/dev/null`);
const screen = () => { shell('uiautomator dump /sdcard/ui.xml'); return shell('cat /sdcard/ui.xml'); };

async function until(what, test, seconds = 90) {
  for (let i = 0; i < seconds / 2; i++) {
    if (test()) return;
    await sleep(2000);
  }
  picture(`FAILED-${what}`);
  writeFileSync(join(out, 'FAILED-screen.xml'), screen());
  writeFileSync(join(out, 'FAILED-log.txt'), shell('logcat -d -t 600 *:W ReactNativeJS:V'));
  throw new Error(`NAMED STOP SHOT_TIMEOUT: ${what}`);
}

// What the storage must say for each state: her words only when she chose to show them.
function holds(lang, state) {
  const text = stored();
  const words = Object.values(WORDS).some(line => text.includes(line));
  if (state === 'shown') return text.includes(WORDS[lang]);
  // The long wish begins with the short one, so only its own words prove it arrived.
  if (state === 'long') return text.includes('sin prisa');
  return text.length > 0 && !words;
}

async function tapText(pattern, what) {
  let at;
  await until(what, () => {
    for (const node of screen().split('<node ')) {
      const label = /(?:text|content-desc)="([^"]*)"/g;
      const bounds = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node);
      if (bounds && [...node.matchAll(label)].some(match => pattern.test(match[1]))) {
        at = [(+bounds[1] + +bounds[3]) >> 1, (+bounds[2] + +bounds[4]) >> 1];
        return true;
      }
    }
    return false;
  }, 40);
  shell(`input tap ${at[0]} ${at[1]}`);
}

// The one line the widget was last given (an update writes _props; _initial_props stays the quiet line).
const storedLine = () => /PBSWish_props">\{&quot;line&quot;:&quot;(.*?)&quot;\}/.exec(stored())?.[1] ?? '';

// Turn to the home screen page that carries the widget and read its words off the glass: a picture of a
// page without the widget proves nothing, so it is a stop.
async function onWidget(lang, state) {
  const line = storedLine();
  if (!line) throw new Error(`NAMED STOP SHOT_STORAGE: no stored line for ${lang} ${state}`);
  await until(`${lang}-${state}-on-screen`, () => {
    for (let page = 0; page < 3; page++) {
      if (screen().includes(line)) return true;
      shell('input swipe 900 1200 150 1200 200');
    }
    home();
    return false;
  }, 30);
  const text = screen();
  if (state !== 'shown' && state !== 'long' && Object.values(WORDS).some(words => text.includes(words))) {
    throw new Error(`NAMED STOP SHOT_SCREEN_HOLDS_HER_WORDS: ${lang} ${state}`);
  }
}

async function show(lang, state) {
  open(`shot=${lang}-${state}`);
  await until(`${lang}-${state}-stored`, () => holds(lang, state));
  await sleep(2000);
  home();
  await sleep(5000);
}

adb('root');
adb('wait-for-device');
adb('install', '-r', apk);
shell('cmd uimode night no');
await show('en', 'shown');
shell(`am force-stop ${PKG}`);
open('pin=1');
await until('pin-dialog', () => /Add to home screen|Add automatically|>Add</i.test(screen()) || /text="Add/.test(screen()), 60);
// The picker's preview, taken while the wish is set to be shown: it must not carry her words.
picture('android-picker-preview-wish-shown');
if (Object.values(WORDS).some(words => screen().includes(words))) throw new Error('NAMED STOP SHOT_PREVIEW_HOLDS_HER_WORDS');
await tapText(/^(Add to home screen|Add automatically|Add)$/i, 'pin-button');
await sleep(4000);
home();

for (const lang of ['en', 'es']) {
  for (const state of ['hidden', 'shown']) {
    for (const theme of ['light', 'dark']) {
      shell(`cmd uimode night ${theme === 'dark' ? 'yes' : 'no'}`);
      await sleep(3000);
      await show(lang, state);
      if (!holds(lang, state)) throw new Error(`NAMED STOP SHOT_STORAGE: ${lang} ${state}`);
      await onWidget(lang, state);
      picture(`android-${lang}-${state}-${theme}`);
    }
  }
}
shell('cmd uimode night no');
// Large text and the longest wish, in Spanish: the picture is looked at for a cut line.
// A new font size rebuilds the app's screen and a link sent meanwhile is lost, so the app is closed first.
shell('settings put system font_scale 1.3');
await sleep(3000);
shell(`am force-stop ${PKG}`);
await show('es', 'long');
await onWidget('es', 'long');
picture('android-es-long-wish-large-text');
shell('settings put system font_scale 1.0');
await sleep(3000);
shell(`am force-stop ${PKG}`);
await show('en', 'shown');
await onWidget('en', 'shown');
picture('android-before-letting-go');
await show('en', 'erased');
await onWidget('en', 'erased');
picture('android-after-letting-go');
writeFileSync(join(out, 'storage-after-letting-go.xml'), stored());
console.log('OUTPUT android: hidden and shown, light and dark, en and es; her words absent from storage while hidden and after letting go');
