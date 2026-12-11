// The device gate (.github/workflows/device-gate.yml) runs when the app changes, never on a timer (her ruling 10 Dec
// 2026). "The app" is every file that ends up in the build: what the app imports, as TypeScript resolves it (.ios/
// .native files, JSON such as content/bible/books.json and the Worker's crisis replies), every relative require()
// (images, fonts), every local file app.config.ts names (plugins, locales, icons), and what the gate's before-prebuild
// step (npm run library) reads to make the bundled library: the content folder and the audio manifest. Each must sit
// under the gate's build-paths (both triggers listing them is harness.test.ts), or a change to it ships unproven.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from '../../../app/node_modules/typescript/lib/typescript.js';

const ROOT = resolve(import.meta.dirname, '../../..');
const APP = join(ROOT, 'app');
const WF = readFileSync(join(ROOT, '.github/workflows/device-gate.yml'), 'utf8');
const BUILD_PATHS = WF.match(/^\s+build-paths: (.+)$/m)![1]!.split(/\s+/);

/** Every repo file the app's build reads: what its route files and app.config.ts import, followed through the repo. */
function bundled(): string[] {
  const parsed = ts.getParsedCommandLineOfConfigFile(join(APP, 'tsconfig.json'), {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: d => { throw new Error(String(d.messageText)); } })!;
  const walk = (d: string): string[] => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
  const entries = [...walk(join(APP, 'app')).filter(f => /\.[jt]sx?$/.test(f)), join(APP, 'app.config.ts')];
  const program = ts.createProgram(entries, { ...parsed.options, noEmit: true, allowJs: true, resolveJsonModule: true, moduleSuffixes: ['.ios', '.native', ''] });
  const out = new Set<string>();
  const local = (from: string, spec: string) => {
    const p = resolve(dirname(from), spec);
    const hit = [p, `${p}.js`, `${p}.ts`, join(p, 'index.js')].find(f => existsSync(f) && statSync(f).isFile());
    if (hit) out.add(hit);
  };
  for (const sf of program.getSourceFiles()) {
    if (sf.fileName.includes('/node_modules/')) continue;
    out.add(sf.fileName);
    const config = sf.fileName === join(APP, 'app.config.ts');
    const visit = (n: ts.Node) => {
      if (config && ts.isStringLiteralLike(n) && /^\.\.?\//.test(n.text)) local(sf.fileName, n.text);
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'require' && n.arguments[0] && ts.isStringLiteral(n.arguments[0]) && /^\.\.?\//.test(n.arguments[0].text)) local(sf.fileName, n.arguments[0].text);
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return [...out].map(f => relative(ROOT, f)).sort();
}
const under = (f: string, paths: string[]) => paths.some(p => f === p || f.startsWith(`${p}/`));
const load = (p: string) => import(join(ROOT, p)) as Promise<Record<string, unknown>>;

test('every file the app build imports is under the device gate\'s build-paths', () => {
  const files = bundled();
  // Rule 0: the walk must have seen the app, never pass on an empty list.
  for (const f of ['app/app/_layout.tsx', 'app/app.config.ts', 'content/bible/books.json', 'worker/src/replies.ko.json', 'app/locales/ko.json'])
    assert.ok(files.includes(f), `the walk never reached ${f}`);
  assert.deepEqual(files.filter(f => !under(f, BUILD_PATHS)), [], 'bundled files outside build-paths');
});

test('what the before-prebuild library step reads is under build-paths', async () => {
  assert.match(WF, /^\s+before-prebuild: npm run -s library$/m);
  assert.match(JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')).scripts.library, /^tsx src\/player\/build-library\.ts && tsx src\/content\/build\.ts$/);
  const { CONTENT } = await load('app/src/content/build.ts'), { MANIFEST } = await load('app/src/player/build-library.ts');
  for (const p of [CONTENT, MANIFEST]) {
    assert.equal(typeof p, 'string');
    const rel = relative(ROOT, p as string);
    assert.ok(existsSync(p as string) && !rel.startsWith('..'), `${rel} is not in the repo`);
    assert.ok(under(rel, BUILD_PATHS), `the library step reads ${rel}, outside build-paths`);
  }
});
