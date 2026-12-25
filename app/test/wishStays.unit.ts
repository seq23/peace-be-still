// Owner ruling, 23 Dec 2026: Korean and Chinese are offered My wish while the privacy page their readers are sent to is
// in English only, on one condition: those languages close again if a wish could ever be sent off the phone from them
// without a notice in that language. These tests hold the condition.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import ts from 'typescript';
import { LANGUAGES, type Language } from '../src/i18n';
import { mayWriteOwnNight } from '../src/model';
import { HELD_LANGUAGES } from '../src/wish/open';

/** Told, in their own language, before a wish is sent: the privacy page and own night's one-time yes are in these. */
const TOLD: Language[] = ['en', 'es'];

test('a language with no notice in it cannot reach the one screen that sends a saved wish, or My wish is held there', () => {
  const untold = LANGUAGES.filter(language => !TOLD.includes(language) && !HELD_LANGUAGES.includes(language));
  for (const language of untold) {
    assert.equal(mayWriteOwnNight({ age: 'adult', door: 'mindset', language }), false,
      `A wish could be sent from a ${language} phone with no notice in ${language}: hold ${language} (src/wish/open.ts), or write the notice and add it to TOLD.`);
  }
  // The same rule does let a told language in, so a "no" above means something.
  assert.equal(mayWriteOwnNight({ age: 'adult', door: 'mindset', language: 'en' }), true);
  // A copy of a letter leaves only by her own share sheet, and every language says so in its own words first.
  const notice = (language: Language) => JSON.parse(readFileSync(`src/i18n/${language}.json`, 'utf8'))['quiet.letter.leaves'] as string;
  for (const language of LANGUAGES.filter(language => language !== 'en')) {
    assert.ok(notice(language) && notice(language) !== notice('en'), `${language}: no notice in ${language} before a letter's copy leaves`);
  }
});

const files = ['app', 'src'].flatMap(root => (readdirSync(root, { recursive: true }) as string[])
  .filter(name => /\.tsx?$/.test(name)).map(name => `${root}/${name}`));
/** Every module a file pulls in (import, export from, require, import()), as a path from app/ or a package name. */
const imports = (file: string) => ts.preProcessFile(readFileSync(file, 'utf8'), true, true).importedFiles
  .map(({ fileName }) => fileName.startsWith('.') ? posix.join(posix.dirname(file), fileName) : fileName);

test('nothing else takes a saved wish off the phone: who reads it is a known list, and its screens have no way out', () => {
  // A new reader of the wish book is a new place her words could be sent from: look at it, then list it here.
  assert.deepEqual(files.filter(file => imports(file).includes('src/wish/phone')).sort(),
    ['app/board.tsx', 'app/own-night/index.tsx', 'app/pages.tsx', 'app/way/[way].tsx', 'app/ways.tsx', 'app/wish.tsx',
      'src/widget/Settings.tsx', 'src/widget/Sync.tsx', 'src/wish/LetterSync.tsx', 'src/wish/TodayWish.tsx', 'src/wish/gate.tsx', 'src/wish/notice.tsx',
      'src/wish/quiet.tsx']);

  const screens = ['app/wish.tsx', 'app/pages.tsx', 'app/ways.tsx', ...files.filter(file => /^(app\/way|src\/wish)\//.test(file))];
  const modules = new Set(['react', 'react-native', 'expo-router', 'expo-file-system', '@react-native-async-storage/async-storage',
    'src/clock', 'src/model', 'src/i18n', 'src/settings', 'src/theme/tokens', 'src/ui', 'src/ui/Text', 'src/chat/HelpLine',
    'src/ownNight/folder', 'src/ownNight/shelf', 'src/purchases/provider', 'src/screens/daily/Daily',
    // Notices the phone schedules for itself: they are given a day or a time and fixed app text, never her words
    // (notify.unit.ts holds a letter's notice to that).
    'src/reminders', 'src/reminders/reminder',
    // My board's own two files; the board test below holds every src/board file to the phone.
    'src/board/open', 'src/board/phone',
    // Letting go hushes the widget; the widget's own files are held to the phone by the test below.
    'src/widget/native']);
  // react-native and expo-router also carry ways out (Share, Linking, Clipboard, Link): only these names are used.
  const names: Record<string, string[]> = {
    'react-native': ['AccessibilityInfo', 'AppState', 'KeyboardAvoidingView', 'Linking', 'Modal', 'Platform', 'Pressable', 'ScrollView', 'Text', 'TextInput', 'TextInputProps', 'View', 'useWindowDimensions'],
    'expo-router': ['Redirect', 'useLocalSearchParams', 'useRouter'],
  };
  const network = ['fetch', 'XMLHttpRequest', 'WebSocket', 'sendBeacon'];
  const routes = ['/today', '/wish', '/pages', '/ways', '/nights', '/way/[way]', '/today/[page]', '/board'];
  // The one way out: a copy of one letter, through the phone's share sheet, after she is told it leaves the app and
  // says yes (screens.render.tsx holds the order). Exactly this call, in this file; anything else that shares is found.
  const shares: string[] = [];
  const shareSheet = (node: ts.Node, file: string) => file === 'src/wish/quiet.tsx' && ts.isPropertyAccessExpression(node.parent)
    && node.parent.expression === node && node.parent.name.text === 'share' && ts.isCallExpression(node.parent.parent);
  for (const file of screens) {
    assert.deepEqual(imports(file).filter(name => !modules.has(name) && !name.startsWith('src/wish/')), [], file);
    const found: string[] = [];
    const walk = (node: ts.Node) => {
      if (ts.isImportDeclaration(node)) {
        const from = (node.moduleSpecifier as ts.StringLiteral).text;
        if (names[from]) {
          const clause = node.importClause, bound = clause?.namedBindings;
          if (bound && ts.isNamespaceImport(bound)) found.push(`* from ${from}`);
          if (bound && ts.isNamedImports(bound))
            found.push(...bound.elements.map(e => (e.propertyName ?? e.name).text)
              .filter(name => !names[from].includes(name) && !(name === 'Share' && file === 'src/wish/quiet.tsx')));
        }
      }
      if (ts.isIdentifier(node) && node.text === 'Share' && !ts.isImportSpecifier(node.parent)) {
        if (shareSheet(node, file)) shares.push(node.parent.parent.getText());
        else found.push('Share');
      }
      if (ts.isIdentifier(node) && network.includes(node.text)) found.push(node.text);
      // Linking also opens addresses that carry text: the one use allowed is the phone's own settings page for the app.
      if (ts.isIdentifier(node) && node.text === 'Linking' && !ts.isImportSpecifier(node.parent)
        && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name.text === 'openSettings')) found.push('Linking');
      // A wish handed to another screen as a route's parameter would leave with that screen (chat sends what it is given).
      if (ts.isStringLiteralLike(node) && node.text.startsWith('/') && !routes.includes(node.text)) found.push(node.text);
      ts.forEachChild(node, walk);
    };
    walk(ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    assert.deepEqual(found, [], file);
  }
  assert.deepEqual(shares, ['Share.share({ message: words })']);
});

// The home screen widget is the one other place her words may be written: storage on the phone, and nowhere else.
test('the widget keeps her words on the phone: a known set of modules, no network, one fixed link', () => {
  const widget = files.filter(file => file.startsWith('src/widget/'));
  // A new widget file is a new place her words could go: look at it, then list it here.
  assert.deepEqual(widget.slice().sort(), ['src/widget/PBSWish.ios.tsx', 'src/widget/PBSWish.tsx', 'src/widget/Settings.tsx',
    'src/widget/Sync.tsx', 'src/widget/content.ts', 'src/widget/native.ts']);
  const allowed = new Set(['react', 'react-native', 'expo-file-system', 'expo-modules-core', 'expo-widgets',
    '@expo/ui/swift-ui', '@expo/ui/swift-ui/modifiers', '@expo/ui/jetpack-compose', '@expo/ui/jetpack-compose/modifiers',
    'src/model', 'src/i18n', 'src/settings', 'src/ui', 'src/wish/book', 'src/wish/open', 'src/wish/phone', 'src/ownNight/folder']);
  for (const file of widget) {
    assert.deepEqual(imports(file).filter(name => !allowed.has(name) && !name.startsWith('src/widget/')), [], file);
    const found: string[] = [];
    const walk = (node: ts.Node) => {
      if (ts.isIdentifier(node) && ['fetch', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'Share', 'Linking', 'Clipboard'].includes(node.text)) found.push(node.text);
      // A widget's link carries no words: the one address, written out.
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && /^(openURL|widgetURL)$/.test(node.expression.text)
        && !(node.arguments[0] && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text === 'peacebestill://wish')) found.push(node.getText());
      ts.forEachChild(node, walk);
    };
    walk(ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    assert.deepEqual(found, [], file);
  }
});

// My board shows the wish above her pictures. The privacy page says a picture never reaches us: held here by the code.
test('the board shows the wish and has no way out: a known set of modules, no network, two fixed screens', () => {
  const board = ['app/board.tsx', ...files.filter(file => file.startsWith('src/board/'))].sort();
  // A new board file is a new place her words or pictures could go: look at it, then list it here.
  assert.deepEqual(board, ['app/board.tsx', 'src/board/book.ts', 'src/board/open.ts', 'src/board/phone.ts']);
  const allowed = new Set(['react', 'react-native', 'expo-router', 'expo-image', 'expo-image-picker', 'expo-image-manipulator',
    'expo-file-system', 'expo-modules-core', '@react-native-async-storage/async-storage', 'src/gates', 'src/model', 'src/i18n',
    'src/settings', 'src/theme/tokens', 'src/ui', 'src/ui/Text', 'src/purchases/provider', 'src/wish/book', 'src/wish/open', 'src/wish/phone',
    'src/wish/ui', 'src/ownNight/folder', 'src/ownNight/shelf']);
  for (const file of board) {
    assert.deepEqual(imports(file).filter(name => !allowed.has(name) && !name.startsWith('src/board/')), [], file);
    const found: string[] = [];
    const walk = (node: ts.Node) => {
      if (ts.isIdentifier(node) && ['fetch', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'Share', 'Linking', 'Clipboard', 'uploadAsync', 'createUploadTask'].includes(node.text)) found.push(node.text);
      if (ts.isStringLiteralLike(node) && node.text.startsWith('/') && !['/today', '/paid'].includes(node.text)) found.push(node.text);
      ts.forEachChild(node, walk);
    };
    walk(ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    assert.deepEqual(found, [], file);
  }
});
