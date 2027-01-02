// Bundles test/screens.render.tsx with the real screens and runs it under node:test. Native modules are
// replaced by HOST elements (a plain string type, as React Native's own primitives are), so each element
// exists once in the tree. expo-router is replaced by a recorder: tests assert where a screen navigates
// (push/replace/back/Redirect) and read the layouts' Stack/Tabs configuration as data.
import { build } from 'esbuild';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const host = names => names.map(name => `exports[${JSON.stringify(name)}] = ${JSON.stringify(name)};`).join('\n');
const MOCKS = {
  'react-native': `${host(['ActivityIndicator', 'FlatList', 'Image', 'KeyboardAvoidingView', 'Modal', 'Pressable', 'ScrollView', 'StatusBar', 'Switch', 'Text', 'TextInput', 'View'])}
    exports.StyleSheet = { create: x => x, flatten: function flatten(s) { return Array.isArray(s) ? Object.assign({}, ...s.map(flatten)) : s || {}; } };
    exports.Keyboard = { dismiss: () => { globalThis.__pbsKeyboardDismissed = (globalThis.__pbsKeyboardDismissed ?? 0) + 1; } };
    exports.AccessibilityInfo = { announceForAccessibility: words => globalThis.__pbsAnnounced?.push(words) };
    exports.AppState = { currentState: 'active', addEventListener: (type, fn) => { const all = (globalThis.__pbsAppState ??= new Set()); all.add(fn); return { remove() { all.delete(fn); } }; } };
    // The phone's share sheet for words: the test's fake keeps what she handed to it, or has no sheet.
    exports.Share = { share: async content => { if (!globalThis.__pbsSharing) throw new Error('no share sheet'); globalThis.__pbsSharing.shared.push(content); return { action: 'sharedAction' }; } };
    exports.Linking = { openURL: async url => globalThis.__pbsOpenURL?.(url), openSettings: async () => globalThis.__pbsOpenURL?.('app-settings:') };
    exports.Platform = { get OS() { return globalThis.__pbsPlatform ?? 'web'; }, get Version() { return globalThis.__pbsOSVersion ?? 26; }, select: o => o.web ?? o.default };
    exports.useColorScheme = () => globalThis.__pbsScheme || 'light';
    exports.useWindowDimensions = () => ({ width: globalThis.__pbsWidth ?? 390, height: 844, scale: 3, fontScale: globalThis.__pbsFontScale ?? 1 });`,
  'react-native-safe-area-context': `${host(['SafeAreaView'])}
    exports.SafeAreaProvider = ({ children }) => children;
    exports.useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });`,
  'react-native-svg': `const React = require('react');
    exports.__esModule = true;
    exports.default = React.forwardRef(({ children, ...props }, ref) => {
      React.useImperativeHandle(ref, () => ({ toDataURL: callback => globalThis.__pbsCapture(callback) }));
      return React.createElement('Svg', props, children);
    });
    ${host(['Path', 'Rect', 'Circle'])}
    exports.Text = 'SvgText';`,
  'expo-asset': `const { readFileSync } = require('node:fs');
    exports.Asset = { fromModule: name => ({
      uri: 'data:application/octet-stream;base64,' + readFileSync(name.endsWith('.wasm') ? 'node_modules/sql.js/dist/' + name : 'src/bible/data/' + name).toString('base64')
    }) };`,
  // A phone's file system in memory (globalThis.__pbsFiles, reset per test): Write your own night's folder.
  'expo-file-system': `const files = () => (globalThis.__pbsFiles ??= new Map());
    const dirs = () => (globalThis.__pbsDirs ??= new Set());
    const at = (...parts) => parts.filter(p => p !== undefined).map(p => (typeof p === 'string' ? p : p.uri)).join('/'); // as expo-file-system: any number of parts
    class Directory { constructor(...parts) { this.uri = at(...parts); } get name() { return this.uri.slice(this.uri.lastIndexOf('/') + 1); } get exists() { return dirs().has(this.uri); } create() { dirs().add(this.uri); }
      delete() { if (globalThis.__pbsNoDelete) throw new Error('NO_DELETE'); dirs().delete(this.uri); for (const k of [...files().keys()]) if (k.startsWith(this.uri + '/')) files().delete(k); }
      list() { const inside = k => k.startsWith(this.uri + '/') && !k.slice(this.uri.length + 1).includes('/');
        return [...[...dirs()].filter(inside).map(k => new Directory(k)), ...[...files().keys()].filter(inside).map(k => new File(k))]; } }
    class File {
      constructor(...parts) { this.uri = at(...parts); }
      get name() { return this.uri.slice(this.uri.lastIndexOf('/') + 1); }
      get exists() { return files().has(this.uri); }
      textSync() { if (!files().has(this.uri)) throw new Error('no file'); return files().get(this.uri); }
      writeSync(text) { files().set(this.uri, String(text)); }
      write(text) { files().set(this.uri, String(text)); }
      delete() { if (globalThis.__pbsNoDelete) throw new Error('NO_DELETE'); files().delete(this.uri); }
      moveSync(target) { files().set(target.uri, files().get(this.uri) ?? ''); files().delete(this.uri); this.uri = target.uri; }
      async move(target) { await null; this.moveSync(target); }
    }
    exports.Paths = { document: { uri: 'file:///doc' }, cache: { uri: 'file:///cache' }, get availableDiskSpace() { return globalThis.__pbsDiskFree; } };
    exports.Directory = Directory; exports.File = File;`,
  // The web Bible's real engine (src/bible/open.web.ts), with one switch: a test may make the next N reads fail,
  // like a cold start whose first open or read fails.
  'sql.js': `const real = require(require.resolve('sql.js/dist/sql-wasm.js', { paths: [process.cwd()] }));
    module.exports = async options => {
      const SQL = await real(options);
      const prepare = SQL.Database.prototype.prepare;
      SQL.Database.prototype.prepare = function (sql) {
        if (globalThis.__pbsSqlFailures > 0) { globalThis.__pbsSqlFailures--; throw new Error('cold start'); }
        return prepare.call(this, sql);
      };
      return SQL;
    };
    module.exports.default = module.exports;`,
  'expo-router': `const React = require('react');
    const r = () => globalThis.__pbsRouter;
    exports.useRouter = () => r();
    exports.useLocalSearchParams = () => globalThis.__pbsParams || {};
    exports.useIsFocused = () => globalThis.__pbsFocused ?? true;
    exports.useFocusEffect = fn => React.useEffect(() => { const focus = (globalThis.__pbsFocus ??= new Set()); focus.add(fn); const done = fn(); return () => { focus.delete(fn); done?.(); }; }, [fn]);
    exports.usePathname = () => globalThis.__pbsPathname ?? '/';
    exports.useGlobalSearchParams = () => globalThis.__pbsParams || {};
    exports.useSegments = () => globalThis.__pbsSegments || [];
    exports.Redirect = props => React.createElement('Redirect', props);
    const layout = name => { const C = props => React.createElement(name, props, props.children); C.Screen = props => React.createElement(name + '.Screen', props); C.Protected = props => React.createElement(name + '.Protected', props, props.children); return C; };
    exports.Stack = layout('Stack'); exports.Tabs = layout('Tabs');`,
  // Native modules by name: the test's fakes (globalThis.__pbsNative), none by default (as on web).
  // expo-image: a host element the tests can find by type, with the props it was given.
  'expo-image': `exports.Image = 'ExpoImage';`,
  // The phone's photo picker and picture tools (My board): the test's fake gallery, globalThis.__pbsPicker. Like the
  // real picker it leaves a copy of each chosen original in the cache.
  'expo-image-picker': `const p = () => { if (!globalThis.__pbsPicker) throw new Error('no picker'); return globalThis.__pbsPicker; };
    exports.launchImageLibraryAsync = async options => {
      const fake = p(); fake.asked.push(options);
      if (fake.fail) throw new Error('picker');
      if (fake.uris.length) (globalThis.__pbsDirs ??= new Set()).add('file:///cache/ImagePicker');
      for (const uri of fake.uris) (globalThis.__pbsFiles ??= new Map()).set(uri, 'original');
      return { canceled: !fake.uris.length, assets: fake.uris.length ? fake.uris.map(uri => ({ uri })) : null };
    };`,
  'expo-image-manipulator': `let n = 0;
    exports.SaveFormat = { JPEG: 'jpeg' };
    exports.ImageManipulator = { manipulate: (uri, size) => ({
      release() {},
      renderAsync: async () => {
        if (!globalThis.__pbsFiles?.has(uri) || uri.includes('broken')) throw new Error('decode');
        return { release() {}, saveAsync: async options => {
          (globalThis.__pbsPicker.kept ??= []).push({ uri, size, options });
          const out = 'file:///cache/ImageManipulator/' + (++n) + '.jpg';
          globalThis.__pbsFiles.set(out, 'jpeg of ' + uri);
          return { uri: out };
        } };
      },
    }) };`,
  'expo-video': `exports.VideoView = 'ExpoVideoView';
    const React = require('react');
    // One player per mounted view, as on a phone: tests read what was asked of it (p.calls) and send its events (p.emit).
    exports.useVideoPlayer = (source, setup) => {
      const [p] = React.useState(() => {
        const listeners = new Map(), calls = [];
        const p = { source, loop: false, muted: false, timeUpdateEventInterval: 0, duration: 0, currentTime: 0, status: globalThis.__pbsPlayerStatus ?? 'loading', calls,
          play() { calls.push('play'); }, pause() { calls.push('pause'); }, replay() { calls.push('replay'); },
          generateThumbnailsAsync(time) { calls.push('still@' + time); return globalThis.__pbsStill ? globalThis.__pbsStill(time) : Promise.reject(new Error('no still')); },
          on(name, fn) { (listeners.get(name) ?? listeners.set(name, new Set()).get(name)).add(fn); return () => listeners.get(name).delete(fn); },
          emit(name, event) { for (const fn of [...(listeners.get(name) ?? [])]) fn(event); } };
        setup?.(p);
        (globalThis.__pbsPlayers ??= []).push(p);
        return p;
      });
      return p;
    };`,
  'expo': `const React = require('react');
    exports.useEventListener = (emitter, name, listener) => {
      const latest = React.useRef(listener); latest.current = listener;
      React.useEffect(() => emitter.on(name, event => latest.current(event)), [emitter, name]);
    };`,
  'expo-modules-core': `exports.requireOptionalNativeModule = name => globalThis.__pbsNative?.[name] ?? null;`,
  'expo-updates': `exports.__esModule = true; exports.updateId = undefined;`,
  // The store's age range: a test answers through globalThis.__pbsAge, and sets __pbsNative.ExpoAgeRange.
  'expo-age-range': `const age = () => globalThis.__pbsAge ?? {};
    const call = name => age().calls?.push(name);
    exports.requestAgeRangeAsync = async () => { call('range'); return age().answer ? age().answer() : {}; };
    exports.requestAgeSignalsAccessAsync = async () => { call('access'); const access = age().access ?? 'SHARED'; return typeof access === 'function' ? access() : access; };
    exports.isEligibleForAgeFeaturesAsync = async () => age().eligible ?? null;`,
  'expo-font': `exports.useFonts = () => globalThis.__pbsFonts || [true, null];`,
  'expo-localization': `exports.getLocales = () => [{ languageCode: globalThis.__pbsLocale || 'en', regionCode: globalThis.__pbsRegion ?? 'US' }];`,
  '@react-native-async-storage/async-storage': `module.exports = { __esModule: true, default: globalThis.__pbsStorage };`,
  // The audio host from app.config.ts, plus whatever a test sets (the RevenueCat key).
  'expo-constants': `exports.__esModule = true; exports.default = { get expoConfig() {
    return { ...globalThis.__pbsExpoConfig, extra: { audioBaseUrl: require('./app.config').default.extra.audioBaseUrl, ...globalThis.__pbsExpoConfig?.extra } };
  } };`,
  // The recorder and players, only when a test sets globalThis.__pbsAudio; otherwise there is no audio at all.
  'expo-audio': `const audio = () => globalThis.__pbsAudio;
    exports.RecordingPresets = { HIGH_QUALITY: {} };
    exports.useAudioRecorder = () => audio()?.recorder;
    exports.requestRecordingPermissionsAsync = async () => ({ granted: !!audio()?.granted });
    exports.setAudioModeAsync = async mode => { if (!audio()) throw new Error('no audio'); audio().modes.push(mode); };
    exports.createAudioPlayer = source => { if (!audio()) throw new Error('no audio'); return audio().player(source); };`,
  // The phone voice (Write your own night): what was said, at what volume, in which language.
  'expo-speech': `exports.speak = (text, options) => globalThis.__pbsSpeech?.speak(text, options); exports.stop = async () => globalThis.__pbsSpeech?.stop();`,
  // The phone's own time picker, drawn as a host the test can turn and close.
  '@react-native-community/datetimepicker': `const React = require('react'); exports.__esModule = true; exports.default = props => React.createElement('DateTimePicker', props);`,
  // The phone's notification system: the test's fake phone (globalThis.__pbsNotifications) answers every call.
  'expo-notifications': `const n = () => globalThis.__pbsNotifications;
    exports.SchedulableTriggerInputTypes = { DAILY: 'daily', DATE: 'date' };
    exports.setNotificationHandler = () => {};
    for (const name of ['getPermissionsAsync', 'requestPermissionsAsync', 'getAllScheduledNotificationsAsync', 'cancelScheduledNotificationAsync', 'scheduleNotificationAsync'])
      exports[name] = (...args) => n()[name](...args);`,
  'expo-brightness': '',
  // The screen kept awake while she reads her story aloud: the test sees that it was asked.
  'expo-keep-awake': `exports.useKeepAwake = () => { globalThis.__pbsAwake = true; };`,
  // The phone's share sheet (a share card's picture): the test's fake records what was handed to it.
  'expo-sharing': `exports.isAvailableAsync = async () => globalThis.__pbsSharing?.available ?? true;
    exports.shareAsync = async (uri, options) => { if (!globalThis.__pbsSharing) throw new Error('no share sheet'); globalThis.__pbsSharing.shared.push([uri, options]); };`,
  'expo-store-review': `exports.isAvailableAsync = async () => globalThis.__pbsStoreReview?.available ?? false;
    exports.requestReview = async () => { globalThis.__pbsStoreReview?.requested.push(true); };`,
  // Lane 4S: the player hook reads the test's fake player.
  'player-hook': `const React = require('react');
    exports.tracks = require('./src/player/library.json');
    exports.useDimmer = () => ({ dimmed: false, touch() {} });
    exports.usePlayer = () => {
      const player = globalThis.__pbsPlayer;
      const state = React.useSyncExternalStore(player.subscribe, player.getState);
      return { player, state, stop: globalThis.__pbsAudioStop || null };
    };`,
  'expo-crypto': `const node = require('node:crypto'); let n = 0; exports.randomUUID = () => '00000000-0000-4000-8000-' + String(++n).padStart(12, '0');\n    exports.CryptoDigestAlgorithm = { SHA256: 'sha256' }; exports.getRandomBytes = size => node.randomBytes(size);\n    exports.digestStringAsync = async (name, text) => node.createHash(name).update(text).digest('hex');`,
  'react-native-purchases': `exports.__esModule = true; exports.default = globalThis.__pbsPurchases;
    exports.PURCHASES_ERROR_CODE = { PAYMENT_PENDING_ERROR: '20', PURCHASE_CANCELLED_ERROR: '1' };`,
};

// Every test/*.render.tsx is its own bundle and process, so each file sets its own globals.
const dir = mkdtempSync(join(tmpdir(), 'pbs-render-'));
const files = readdirSync('test').filter(f => f.endsWith('.render.tsx'));
for (const file of files) await build({
  entryPoints: [join('test', file)], outfile: join(dir, file.replace(/\.tsx$/, '.cjs')), bundle: true, platform: 'node', format: 'cjs',
  define: { __DEV__: 'false' }, resolveExtensions: ['.web.tsx', '.web.ts', '.tsx', '.ts', '.jsx', '.js', '.json'], packages: 'external', external: ['react', 'react-test-renderer', 'i18n-js'], jsx: 'automatic', logLevel: 'warning',
  plugins: [{ name: 'native-mocks', setup(b) {
    b.onResolve({ filter: /\/player\/usePlayer$/ }, () => ({ path: 'player-hook', namespace: 'mock' }));
    b.onResolve({ filter: /\.(db|wasm|mp3)$/ }, args => ({ path: args.path.split('/').at(-1), namespace: 'bible-asset' }));
    b.onLoad({ filter: /.*/, namespace: 'bible-asset' }, args => ({ contents: `module.exports = ${JSON.stringify(args.path)}` }));
    b.onResolve({ filter: /^(expo|expo-image|expo-keep-awake|expo-image-picker|expo-image-manipulator|expo-video|expo-updates|expo-modules-core|expo-age-range|@react-native-community\/datetimepicker|expo-notifications|expo-audio|expo-speech|expo-brightness|expo-sharing|expo-store-review|expo-asset|expo-file-system|sql\.js|react-native|react-native-safe-area-context|react-native-svg|expo-router|expo-constants|expo-font|expo-localization|expo-crypto|@react-native-async-storage\/async-storage|react-native-purchases|@expo-google-fonts\/.*)$/ }, args => ({ path: args.path, namespace: 'mock' }));
    b.onLoad({ filter: /.*/, namespace: 'mock' }, args => ({
      contents: MOCKS[args.path] ?? `module.exports = new Proxy({}, { get: (_, key) => key === '__esModule' ? false : String(key) });`,
      loader: 'js', resolveDir: process.cwd(),
    }));
  } }],
});
// It is always 2 PM for these tests: the app turns to night between midnight and 5 AM, and on GitHub's UTC clock that
// is 6 to 11 PM Central, when every push turned main red (27 Dec 2026). A test about another hour sets it itself.
const ahead = 14 - new Date().getUTCHours();
const TZ = `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}`;
const result = spawnSync(process.execPath, ['--test', ...process.argv.slice(2), ...files.map(f => join(dir, f.replace(/\.tsx$/, '.cjs')))], { stdio: 'inherit', env: { ...process.env, TZ, NODE_PATH: join(process.cwd(), 'node_modules') } });
process.exit(result.status ?? 1);
