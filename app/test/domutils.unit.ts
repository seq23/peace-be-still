// domutils before 4.1.0 has published security alerts (#249). css-select (inside react-native-svg's "/css" entry,
// which the app does not import) still asks for 3.x, so package.json overrides it. css-select's OWN default tree
// adapter does not work with domutils 4 ("adapter.isTag is not a function"); react-native-svg hands it an adapter
// of its own, so that path is never taken. These keep both of those true.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8')) as { packages: Record<string, { version: string }> };
const require = createRequire(import.meta.url);

type Node = { name: string; attribs: Record<string, string>; children: Node[]; parent: Node | null };

test('no copy of domutils in the lockfile is older than 4.1.0', () => {
  const copies = Object.entries(lock.packages).filter(([path]) => /(^|\/)node_modules\/domutils$/.test(path));
  assert.ok(copies.length, 'no domutils in the lockfile: drop the override and this test');
  for (const [path, { version }] of copies) {
    const [major, minor] = version.split('.').map(Number);
    assert.ok(major > 4 || (major === 4 && minor >= 1), `${path} is ${version}`);
  }
});

test('react-native-svg gives css-select its own adapter on every call', () => {
  const source = readFileSync(require.resolve('react-native-svg/package.json').replace(/package\.json$/, 'src/css/css.tsx'), 'utf8');
  assert.match(source, /const cssSelectOpts\b[^{]*\{[^{}]*\badapter:\s*\{/);
  const calls = [...source.matchAll(/\bcssSelect\(([^()]*)\)/g)].map(([, args]) => args);
  assert.ok(calls.length, 'react-native-svg no longer calls css-select: look at what it does now');
  for (const args of calls) assert.match(args, /\bcssSelectOpts\b/);
});

test('css-select selects through such an adapter with domutils 4 installed', () => {
  const CSSselect = require('css-select') as { selectOne: (query: string, nodes: Node[], options: unknown) => Node | null };
  const findAll = (match: (n: Node) => boolean, nodes: Node[]): Node[] => nodes.flatMap((n) => [...(match(n) ? [n] : []), ...findAll(match, n.children)]);
  const adapter = {
    isTag: () => true,
    getName: (n: Node) => n.name,
    getChildren: (n: Node) => n.children,
    getParent: (n: Node) => n.parent,
    getSiblings: (n: Node) => n.parent?.children ?? [n],
    getAttributeValue: (n: Node, name: string) => n.attribs[name],
    hasAttrib: (n: Node, name: string) => name in n.attribs,
    getText: () => '',
    removeSubsets: (nodes: Node[]) => nodes,
    findAll,
    findOne: (match: (n: Node) => boolean, nodes: Node[]) => findAll(match, nodes)[0] ?? null,
    existsOne: (match: (n: Node) => boolean, nodes: Node[]) => findAll(match, nodes).length > 0,
  };
  const leaf: Node = { name: 'b', attribs: { class: 'x' }, children: [], parent: null };
  const top: Node = { name: 'a', attribs: {}, children: [leaf], parent: null };
  leaf.parent = top;
  const options = { xmlMode: true, adapter };
  assert.equal(CSSselect.selectOne('a > b.x', [top], options)?.name, 'b');
  assert.equal(CSSselect.selectOne('a > i', [top], options), null);
});
