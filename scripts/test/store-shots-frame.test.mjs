// Clean edges for store shots (scripts/store-shots/frame.mjs): the three cuts the PR #191 review found are caught,
// a list that scrolls on under the tab bar is not, and the nearest clean scroll position is found.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanScroll, cutAtEdges } from '../store-shots/frame.mjs';

const H = 800;
test('a Bible line sliced by the top of the frame is cut', () => {
  assert.deepEqual(cutAtEdges([{ top: -14, bottom: 16, clipTop: 0, clipBottom: 720, text: '더할 수 있느냐' }], H).map(c => c.edge), ['top']);
});
test('a button cut by the bottom of the frame is cut', () => {
  assert.deepEqual(cutAtEdges([{ top: 764, bottom: 812, clipTop: 0, clipBottom: 800, text: '[control] Save this night' }], H).map(c => c.edge), ['bottom']);
});
test('a line running on under a scroll area that ends above the tab bar is not cut; neither is a hidden line or a 3 px sliver', () => {
  assert.deepEqual(cutAtEdges([
    { top: 700, bottom: 740, clipTop: 0, clipBottom: 720, text: 'under the tab bar' },
    { top: -60, bottom: -20, clipTop: 0, clipBottom: 720, text: 'scrolled away' },
    { top: -3, bottom: 20, clipTop: 0, clipBottom: 720, text: 'line box padding' },
    { top: 10, bottom: 40, clipTop: 60, clipBottom: 720, text: 'under a header' },
  ], H), []);
});
test('the nearest clean scroll position: past the sliced line, never into another', () => {
  // A stray "Not now" at 100..130 and a title at 0..40; asked for 112 (slices "Not now").
  const lines = [[0, 40], [100, 130], [140, 170], [880, 900]];
  const s = cleanScroll(lines, 112, 200, 800, true, false);
  assert.equal(s, 103, "3 px of line-box padding may sit past the edge, no more");
  assert.equal(cleanScroll(lines, 50, 200, 800, true, false), 50);
});
test('both edges at once, and null when no position is clean', () => {
  // Title 27..64, Save button 764..812 in an 800 view with 40 px to scroll: only 12..30 shows both whole.
  const s = cleanScroll([[27, 64], [764, 812]], 0, 40, 800, true, true);
  assert.ok(s >= 9 && s <= 33, `got ${s}`);
  assert.equal(cleanScroll([[0, 900]], 0, 100, 800, true, true), null);
});
