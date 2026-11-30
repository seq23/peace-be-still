// The store pictures are one proven run's bytes (scripts/store-shots/proof.mjs): each way a picture can drift from
// the proof run fails the check, and the one file that is not a capture (the Play icon) is left out by name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { checkLocal, PROOF } from '../store-shots/proof.mjs';

const FILES = {
  'store/app-store/en-US/APP_IPHONE_67/01-night.png': 'png-a',
  'store/app-store/custom/saebyeok/ko/APP_IPHONE_65/01-dawn.png': 'png-b',
  'store/app-store/shots.json': '{"log":[]}',
  'store/google-play/main/en-US/phone/01-night.png': 'png-c',
  'store/google-play/main/en-US/feature-graphic.png': 'png-d',
  'store/google-play/custom/grief/en-US/phone/08-today.png': 'png-e',
  'store/google-play/custom/shots.json': '{"log":[1]}',
};
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'proof-test-'));
  const files = {};
  for (const [p, body] of Object.entries(FILES)) { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), body); files[p] = createHash('sha256').update(body).digest('hex'); }
  // Not captured: the icon and the listing text never count.
  writeFileSync(join(root, 'store/google-play/custom/icon-512.png'), 'icon');
  writeFileSync(join(root, 'store/google-play/custom/grief.md'), '# grief');
  writeFileSync(join(root, PROOF), JSON.stringify({ run: 46464852422, sha: 'a'.repeat(40), workflow: '.github/workflows/store-shots.yml', files }));
  return root;
}
const withRoot = (fn) => { const root = fixture(); try { fn(root); } finally { rmSync(root, { recursive: true, force: true }); } };

test('the exact bytes of the proof run pass', () => withRoot((root) => assert.deepEqual(checkLocal(root), [])));
test('a picture re-made after the proof run fails', () => withRoot((root) => {
  writeFileSync(join(root, 'store/google-play/custom/grief/en-US/phone/08-today.png'), 'png-e2');
  assert.deepEqual(checkLocal(root), ["store/google-play/custom/grief/en-US/phone/08-today.png differs from the proof run's picture"]);
}));
test('a picture the run never made fails', () => withRoot((root) => {
  writeFileSync(join(root, 'store/app-store/en-US/APP_IPHONE_67/11-extra.png'), 'x');
  assert.deepEqual(checkLocal(root), ["store/app-store/en-US/APP_IPHONE_67/11-extra.png is not in the proof run's output"]);
}));
test('a picture the run made but the PR dropped fails', () => withRoot((root) => {
  unlinkSync(join(root, 'store/app-store/custom/saebyeok/ko/APP_IPHONE_65/01-dawn.png'));
  assert.deepEqual(checkLocal(root), ["store/app-store/custom/saebyeok/ko/APP_IPHONE_65/01-dawn.png is in the proof run's output but not committed"]);
}));
test('an edited capture record (shots.json) fails like a picture', () => withRoot((root) => {
  writeFileSync(join(root, 'store/app-store/shots.json'), '{"log":["edited"]}');
  assert.equal(checkLocal(root).length, 1);
}));
test('a proof with no run or commit fails, and no proof at all fails', () => withRoot((root) => {
  writeFileSync(join(root, PROOF), JSON.stringify({ files: {} }));
  assert.ok(checkLocal(root).some(p => /no run id or commit/.test(p)));
  unlinkSync(join(root, PROOF));
  assert.deepEqual(checkLocal(root), [`${PROOF} is missing`]);
}));
test('the Play icon is not a capture: changing it does not fail', () => withRoot((root) => {
  writeFileSync(join(root, 'store/google-play/custom/icon-512.png'), 'icon2');
  assert.deepEqual(checkLocal(root), []);
}));
