// Apple guideline 2.3.7: no price in a screenshot. `onScreen` is what the picture shows (`text` is the whole page,
// below the fold too). Covers every page's pictures, Young Faith's (13 to 17, who is sold nothing) included. Here and
// not in app/test: that folder starts the iPhone device gate, and nothing here is about the app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const MONEY = /[$€£¥₩]\s?\d|US\$|\d\s?(?:원|元)/;
const RECORDS = ['store/app-store/shots.json', 'store/google-play/custom/shots.json', 'store/google-play/main/shots.json'];

test('no App Store or Play picture, default or custom, is a price screen or shows an amount of money', () => {
  for (const file of RECORDS) {
    const { log, art = [] } = read(file);
    assert.ok(log.length, `${file}: no pictures recorded`);
    for (const s of log) {
      assert.ok(s.onScreen?.trim(), `${file} ${s.id}: no screen text recorded`);
      assert.doesNotMatch(new URL(s.url ?? '').pathname, /^\/paid/, `${s.id}: a price screen`);
      assert.doesNotMatch(`${s.caption}\n${s.sub ?? ''}\n${s.onScreen}`, MONEY, `${s.id}: an amount of money is in the picture`);
    }
    for (const a of art) assert.doesNotMatch(`${a.title ?? ''}\n${a.line ?? ''}`, MONEY, `${a.id}: an amount of money is in the picture`);
  }
});

// A picture with no capture record was never checked: every Apple custom product page PNG has one.
test('every Apple custom page picture has a capture record', () => {
  const ids = new Set(read('store/app-store/shots.json').log.map((l) => l.id));
  const custom = fileURLToPath(new URL('store/app-store/custom', root));
  const files = readdirSync(custom, { recursive: true }).filter((f) => f.endsWith('.png'));
  assert.ok(files.length, 'no custom page pictures');
  for (const f of files) {
    const [page, locale, , name] = f.split('/');
    assert.ok(ids.has(`${page}-${locale}-${name.replace(/\.png$/, '')}`), `store/app-store/custom/${f} has no capture record`);
  }
});
