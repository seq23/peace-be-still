// domutils before 4.1.0 has published security alerts (#249), and css-select (inside react-native-svg's "/css"
// entry, which the app does not import) still asks for 3.x. package.json overrides it; these keep that true.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8')) as { packages: Record<string, { version: string }> };

test('no copy of domutils in the lockfile is older than 4.1.0', () => {
  const copies = Object.entries(lock.packages).filter(([path]) => /(^|\/)node_modules\/domutils$/.test(path));
  assert.ok(copies.length, 'no domutils in the lockfile: drop the override and this test');
  for (const [path, { version }] of copies) {
    const [major, minor] = version.split('.').map(Number);
    assert.ok(major > 4 || (major === 4 && minor >= 1), `${path} is ${version}`);
  }
});

test('css-select still selects with the domutils the override gives it', () => {
  const CSSselect = createRequire(import.meta.url)('css-select') as { selectOne: (query: string, nodes: unknown) => { name: string } | null };
  const leaf = { type: 'tag', name: 'b', attribs: { class: 'x' }, children: [] as unknown[], parent: null as unknown };
  const top = { type: 'tag', name: 'a', attribs: {}, children: [leaf], parent: null };
  leaf.parent = top;
  assert.equal(CSSselect.selectOne('a > b.x', [top])?.name, 'b');
  assert.equal(CSSselect.selectOne('a > i', [top]), null);
});
