// "Your recording stays on this phone" (the record screen, the microphone question, the privacy policy): no code
// that can send anything off the phone takes a recording. Three ways round: the files that hold recordings send
// nothing themselves, hand nothing to a file that does, and no file that sends reaches for them.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import test from 'node:test';

const walk = (dir: string): string[] => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});
const files = [...walk('src'), ...walk('app')].filter(file => /\.tsx?$/.test(file));
const code = (file: string) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** A way off the phone: a request, a socket, an upload or the share sheet. */
const SENDS = /\bfetch\s*\(|\bfetch\b\s*[,)]|\bfetcher\s*\(|authorizedPost\s*\(|XMLHttpRequest|FormData|WebSocket|sendBeacon|shareAsync|Share\.share|uploadAsync|createUploadTask|['"]expo-sharing['"]|['"]expo\/fetch['"]/;
/** Where a recording, or the path to one, is read or written. */
const HOLDS = /^(src\/ownVoice\/|app\/own-voice\/|src\/ownNight\/(adapters|folder|shelf|saved|Recorder|PlayScreen)\b)/;

const resolve = (from: string, spec: string): string | null => {
  if (!spec.startsWith('.')) return null;
  const base = normalize(join(dirname(from), spec));
  return [base, `${base}.ts`, `${base}.tsx`, `${base}.native.ts`, `${base}.web.ts`, join(base, 'index.ts'), join(base, 'index.tsx')]
    .find(path => existsSync(path) && statSync(path).isFile()) ?? null;
};
/** Each import of another app file: its specifier and what stands between `import` and `from`. A type brings no code. */
const statements = (file: string) => [...code(file).matchAll(/(?:^(?:import\s+(?!type\b)|export\s+(?=[*{]))([^'";]*?)\s*(?:from\s*)?|\b(?:import|require)\s*\(\s*)['"]([^'"]+)['"]/gm)]
  .flatMap(found => { const path = resolve(file, found[2]); return path ? [{ path, clause: found[1] ?? '*' }] : []; });
const imports = (file: string) => [...new Set(statements(file).map(statement => statement.path))];
/** The values taken from `other`: the braced names, or the whole clause when it takes more than names. */
const names = (file: string, other: string) => statements(file).filter(statement => statement.path === other).flatMap(({ clause }) => {
  const braced = /^\{([\s\S]*)\}$/.exec(clause.trim());
  return braced ? braced[1].split(',').map(name => name.trim()).filter(name => name && !name.startsWith('type ')) : [clause.trim() || '*'];
});

const holders = files.filter(file => HOLDS.test(file));
const senders = files.filter(file => SENDS.test(code(file)));

test('the check reads the recording files and finds the app\'s real senders', () => {
  for (const file of ['src/ownVoice/declarations.ts', 'src/ownVoice/Record.tsx', 'src/ownVoice/Shelf.tsx', 'src/ownVoice/Play.tsx', 'src/ownNight/Recorder.tsx', 'src/ownNight/adapters.ts']) {
    assert.ok(holders.includes(file), `${file} is not read as a recording file`);
  }
  for (const file of ['src/chat/api.ts', 'src/ownNight/api.ts', 'src/crash/index.ts', 'src/madeForYou/api.ts', 'src/share/ShareCard.tsx']) {
    assert.ok(senders.includes(file), `${file} is not read as a sender`);
  }
});

test('a file that holds a recording has no way off the phone of its own', () => {
  assert.deepEqual(holders.filter(file => SENDS.test(code(file))), []);
});

// The one thing they take from a file that can send is a yes-or-no flag with no argument.
test('a file that holds a recording hands nothing to a file that can send', () => {
  const found = holders.flatMap(file => imports(file).filter(other => senders.includes(other)).flatMap(other =>
    names(file, other).filter(name => name !== 'isOwnNightPreview').map(name => `${file} takes ${name} from ${other}`)));
  assert.deepEqual(found, []);
});

test('no file that can send imports a recording file, or so much as names a recording', () => {
  assert.deepEqual(senders.flatMap(file => imports(file).filter(other => holders.includes(other)).map(other => `${file} -> ${other}`)), []);
  assert.deepEqual(senders.filter(file => /recording|declaration|\.m4a/i.test(code(file))), []);
});
