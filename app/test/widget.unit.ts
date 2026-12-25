// The home-screen widget: her words reach it only when she chose to show them, leave it when she lets the wish go, and
// a phone without the widget part runs the app as before. The phone's parts are stood in for here; the pictures of the
// real widget on both phones come from .github/workflows/wish-widget.yml.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import Module from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initial, migrateSettings, type Settings } from '../src/model';
import { widgetContent } from '../src/widget/content';

const HERS = 'TEST my own words about home';
const QUIET = 'A quiet moment.';

/** The phone under the app: which native parts it has, and everything written to the widget. */
const phone = { os: 'ios', widgets: true, mark: true as boolean | 'missing', group: true, broken: false, loaded: 0, written: [] as string[], marked: [] as string[] };

class Directory {
  uri: string;
  exists = false;
  constructor(...parts: Array<string | { uri: string }>) { this.uri = parts.map(p => typeof p === 'string' ? p : p.uri).join('/'); }
  create() {}
}

const stubs: Record<string, unknown> = {
  'react-native': { Platform: { get OS() { return phone.os; } } },
  'expo-modules-core': {
    requireOptionalNativeModule: (name: string) => {
      if (name === 'ExpoWidgets') return phone.widgets ? {} : null;
      if (name === 'PBSBackupExclude') return phone.mark === 'missing' ? null : { exclude: (uri: string) => { phone.marked.push(uri); return phone.mark; } };
      return null;
    },
  },
  'expo-file-system': {
    Directory, File: class { exists = false; },
    Paths: { document: new Directory('file:/documents'), get appleSharedContainers() { return phone.group ? { 'group.com.peacebestillapp.mobile': new Directory('file:/group') } : {}; } },
  },
  '@react-native-async-storage/async-storage': { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
  '@expo/ui/jetpack-compose': {}, '@expo/ui/jetpack-compose/modifiers': {},
  'expo-widgets': {
    createWidget: (name: string) => {
      assert.equal(name, 'PBSWish');
      return { updateSnapshot(props: { line: string }) { if (phone.broken) throw new Error('TEST no widget'); phone.written.push(props.line); } };
    },
  },
};
const loader = Module as unknown as { _load(request: string, ...rest: unknown[]): unknown };
const load = loader._load;
loader._load = function (request: string, ...rest: unknown[]) {
  if (request === 'expo-widgets') phone.loaded++;
  if (request in stubs) return stubs[request];
  return load.call(this, request, ...rest);
};

/** A fresh launch of the widget door on a phone with these parts. */
function door(parts: Partial<typeof phone> = {}) {
  Object.assign(phone, { os: 'ios', widgets: true, mark: true, group: true, broken: false, loaded: 0, written: [], marked: [] }, parts);
  for (const key of Object.keys(require.cache)) if (/[\\/]src[\\/](widget|wish|ownNight)[\\/]/.test(key)) delete require.cache[key];
  return require('../src/widget/native') as typeof import('../src/widget/native');
}

const wish = { id: 'w1', text: HERS, at: 1 };
const saved = (over: object | null = {}) => ({ failed: false, book: { wish: over && { ...wish, ...over }, pages: [], seen: [], monthly: null, letters: [], letterDraft: '' } });
const mindset: Settings = { ...initial, door: 'mindset', age: 'adult', language: 'en' };
const chose: Settings = { ...mindset, widgetWish: 'w1' };

test('her wish is hidden unless she chose to show this wish', () => {
  assert.equal(initial.widgetWish, undefined, 'off until she turns it on');
  assert.deepEqual(widgetContent(mindset, saved(), QUIET), { line: QUIET });
  // Not chosen: the quiet line is written at once. Her book is not loaded just to hide it.
  assert.deepEqual(widgetContent(mindset, { failed: false, book: null }, QUIET), { line: QUIET });
  assert.deepEqual(widgetContent(chose, saved(), QUIET), { line: HERS });
  // Her choice was for one wish: a new wish starts hidden again.
  assert.deepEqual(widgetContent(chose, saved({ id: 'w2' }), QUIET), { line: QUIET });
});

test('a wish that is gone, arrived, unread or on the other door never reaches the widget', () => {
  const hidden = { line: QUIET };
  assert.deepEqual(widgetContent(chose, saved(null), QUIET), hidden, 'let go');
  assert.deepEqual(widgetContent(chose, saved({ arrivedAt: 2 }), QUIET), hidden, 'arrived');
  assert.deepEqual(widgetContent(chose, { ...saved(), failed: true }, QUIET), hidden, 'her book cannot be read');
  assert.deepEqual(widgetContent(chose, saved(), QUIET, true), hidden, 'her choices cannot be read');
  assert.deepEqual(widgetContent({ ...chose, door: 'faith' }, saved(), QUIET), hidden, 'the other door');
  assert.equal(widgetContent(chose, { book: null, failed: false }, QUIET), null, 'not read yet: the widget is left as it is');
});

test('her choice survives a restart, and a saved value that is not a wish id is dropped', () => {
  assert.equal(migrateSettings({ ...chose }).widgetWish, 'w1');
  for (const bad of [true, 7, '', null]) assert.equal(migrateSettings({ ...chose, widgetWish: bad }).widgetWish, undefined, String(bad));
});

test('while hidden, the shared storage the widget reads never holds her words', () => {
  const widget = door();
  const shown = widgetContent(mindset, saved(), QUIET)!;
  assert.equal(widget.showOnWidget(shown, { line: QUIET }), true);
  assert.deepEqual(phone.written, [QUIET]);
});

test('letting the wish go clears the widget at once, before anything that can fail', async () => {
  const widget = door();
  widget.showOnWidget({ line: HERS }, { line: QUIET });
  const { letWishGo } = require('../src/wish/phone') as typeof import('../src/wish/phone');
  const going = letWishGo();
  assert.deepEqual(phone.written, [HERS, ''], 'cleared as the call is made, not after her files are deleted');
  await going.catch(() => {});
});

test('a phone without the widget part runs the app and never loads expo-widgets', () => {
  const widget = door({ widgets: false });
  assert.equal(widget.widgetAvailable(), false);
  assert.equal(widget.showOnWidget({ line: HERS }, { line: QUIET }), false);
  assert.equal(widget.hushWidget(), false);
  assert.equal(phone.loaded, 0, 'expo-widgets throws on import where its native part is missing');
  assert.equal(door({ os: 'web' }).showOnWidget({ line: QUIET }), false);
});

test('a widget that cannot be written never stops the app', () => {
  assert.equal(door({ broken: true }).showOnWidget({ line: QUIET }), false);
});

test('iPhone: her words go to the widget only when its copy is marked out of backups', () => {
  door().showOnWidget({ line: HERS }, { line: QUIET });
  assert.deepEqual(phone.written, [HERS]);
  assert.deepEqual(phone.marked, ['file:/group/Library/Preferences']);
  for (const parts of [{ mark: false }, { mark: 'missing' as const }, { group: false }]) {
    door(parts).showOnWidget({ line: HERS }, { line: QUIET });
    assert.deepEqual(phone.written, [QUIET], JSON.stringify(parts));
  }
});

test('Android: the widget copy is left out of Google backup and device transfer', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { FILES } = require('../plugins/own-night-backup.js') as { FILES: Record<string, string> };
  const rule = /<exclude domain="sharedpref" path="expo\.modules\.widgets\.xml" \/>/g;
  assert.equal(FILES['pbs_backup_rules.xml'].match(rule)?.length, 1);
  assert.equal(FILES['pbs_data_extraction_rules.xml'].match(rule)?.length, 2);
});

test('the gallery preview never reads storage, and Android keeps the widget off the lock screen', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { previewSafe, homeScreenOnly } = require('../plugins/wish-widget.js') as { previewSafe(s: string): string; homeScreenOnly(s: string): string };
  // Both guards edit what expo-widgets writes: if a new version writes something else, this fails before a build does.
  const made = (file: string) => readFileSync(new URL(`../node_modules/expo-widgets/plugin/build/${file}`, import.meta.url), 'utf8');
  const call = 'StaticConfiguration(kind: name, provider: WidgetsTimelineProvider(name: name))';
  assert.ok(made('ios/withWidgetSourceFiles.js').includes(call));
  assert.ok(made('android/withAndroidWidgetFiles.js').includes('android:widgetCategory="home_screen" />'));
  assert.ok(made('android/withAndroidWidgetFiles.js').includes('android:initialLayout="@layout/expo_widgets_initial_layout"'));
  const swift = previewSafe(`struct PBSWish: Widget {\n  var body: some WidgetConfiguration {\n    ${call} { entry in }\n  }\n}`);
  assert.match(swift, /PBSPreviewSafeProvider\(base: WidgetsTimelineProvider\(name: name\)\)/);
  assert.match(swift, /if context\.isPreview \{ completion\(base\.placeholder\(in: context\)\) \}/);
  assert.equal(homeScreenOnly('<appwidget-provider android:widgetCategory="home_screen" />'), '<appwidget-provider android:widgetCategory="home_screen|not_keyguard" />');
  assert.throws(() => previewSafe('struct Other {}'), /preview guard/);
  assert.throws(() => homeScreenOnly('<appwidget-provider />'), /lock-screen guard/);
});

test('Android has a picture of the widget before it is added: the quiet line in each app language, never a wish', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { androidWidget } = require('../plugins/wish-widget.js') as { androidWidget(res: string): void };
  const res = mkdtempSync(join(tmpdir(), 'pbs-widget-res-'));
  mkdirSync(join(res, 'xml'));
  // The two lines of expo-widgets 58's widget file that the plugin edits.
  const provider = join(res, 'xml', 'pbswish_info.xml');
  const made = '<appwidget-provider\n  android:initialLayout="@layout/expo_widgets_initial_layout"\n  android:widgetCategory="home_screen" />\n';
  writeFileSync(provider, made);
  androidWidget(res);
  const xml = readFileSync(provider, 'utf8');
  assert.match(xml, /android:previewLayout="@layout\/pbs_widget_preview"/);
  assert.match(xml, /android:previewImage="@drawable\/pbs_widget_preview"/);
  assert.match(xml, /home_screen\|not_keyguard/);
  const read = (file: string) => readFileSync(join(res, file), 'utf8');
  // The preview's only text is the quiet line: nothing in it is filled from storage.
  assert.deepEqual([...read('layout/pbs_widget_preview.xml').matchAll(/android:text="([^"]*)"/g)].map(m => m[1]), ['@string/pbs_widget_quiet']);
  for (const [suffix, language] of [['', 'en'], ['-es', 'es'], ['-ko', 'ko'], ['-b+zh+Hans', 'zh-Hans'], ['-b+zh+Hant', 'zh-Hant']]) {
    const strings = JSON.parse(readFileSync(new URL(`../src/i18n/${language}.json`, import.meta.url), 'utf8')) as Record<string, string>;
    assert.ok(read(`values${suffix}/pbs_widget_preview.xml`).includes(`<string name="pbs_widget_quiet">${strings['widget.quiet']}</string>`), language);
    assert.equal(readFileSync(join(res, `drawable${suffix}-xxhdpi/pbs_widget_preview.png`)).subarray(1, 4).toString(), 'PNG', language);
  }
  // Every app language has a preview: a new one added to the app must be added here too.
  const locales = /locales: \{([^}]*)\}/.exec(readFileSync(new URL('../app.config.ts', import.meta.url), 'utf8'))![1];
  for (const [, , language] of locales.matchAll(/(['"]?)([\w-]+)\1: '\.\/locales\//g)) assert.ok(read(`values${language.startsWith('zh') ? `-b+${language.replace('-', '+')}` : `-${language}`}/pbs_widget_preview.xml`), language);
  // A file expo-widgets writes differently, or that already has its own preview, stops the build.
  writeFileSync(provider, '<appwidget-provider android:widgetCategory="home_screen" />');
  assert.throws(() => androidWidget(res), /preview cannot be added/);
  writeFileSync(provider, made.replace('/>', 'android:previewImage="@drawable/other" />'));
  assert.throws(() => androidWidget(res), /preview cannot be added/);
});

test('the build holds the widget, its App Group and both guards, and the app keeps it in step', () => {
  const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const config = read('app.config.ts');
  for (const part of ["'expo-widgets'", "groupIdentifier: 'group.com.peacebestillapp.mobile'", "bundleIdentifier: 'com.peacebestillapp.mobile.ExpoWidgetsTarget'",
    'enableAndroid: true', "name: 'PBSWish'", "'./plugins/wish-widget'"]) assert.ok(config.includes(part), part);
  assert.match(read('app/_layout.tsx'), /<WidgetSync \/>/);
  assert.match(read('app/settings.tsx'), /<WidgetSettings \/>/);
  assert.ok(read('src/widget/Sync.tsx').includes('widgetContent(settings, saved, quiet, readFailed)'), 'choices that cannot be read hide her words');
});

test('the iPhone store build checks the widget and its App Group before anything is uploaded', () => {
  const build = readFileSync(new URL('../../.github/workflows/ios-store-build.yml', import.meta.url), 'utf8');
  const check = build.indexOf('sh scripts/ios/check-widget.sh "$P"');
  assert.ok(check > 0 && check < build.indexOf('Upload to App Store Connect'));
  const script = readFileSync(new URL('../scripts/ios/check-widget.sh', import.meta.url), 'utf8');
  for (const stop of ['IPA_WIDGET_MISSING', 'IPA_WIDGET_BUNDLE_ID', 'IPA_WIDGET_GROUP_MISSING']) assert.ok(script.includes(`NAMED STOP ${stop}`), stop);
});
