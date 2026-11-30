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
test('a line running on under a scroll area that ends above the tab bar is not cut; neither is a hidden line or one clear of the edge', () => {
  assert.deepEqual(cutAtEdges([
    { top: 700, bottom: 740, clipTop: 0, clipBottom: 720, text: 'under the tab bar' },
    { top: -60, bottom: -20, clipTop: 0, clipBottom: 720, text: 'scrolled away' },
    { top: 8, bottom: 30, clipTop: 0, clipBottom: 720, scrolls: true, text: 'clear of the top' },
    { top: -30, bottom: 2, clipTop: 0, clipBottom: 720, text: 'a 2 px sliver no one can read' },
    { top: 10, bottom: 40, clipTop: 60, clipBottom: 720, text: 'under a header' },
  ], H), []);
});
test('a last line whose descenders touch the frame (Psalm 4, run 46473754948) is cut', () => {
  assert.deepEqual(cutAtEdges([{ top: 781, bottom: 801, clipTop: 0, clipBottom: 800, scrolls: true, text: 'Downloads are included with a subscription.' }], H).map(c => c.edge), ['bottom']);
  assert.deepEqual(cutAtEdges([{ top: 772, bottom: 796, clipTop: 0, clipBottom: 800, scrolls: true, text: 'flush, 4 px from the border' }], H).map(c => c.edge), ['bottom']);
});
test('a tab bar pinned to the bottom edge is not cut, and a flush last line over a home-indicator band is not cut', () => {
  assert.deepEqual(cutAtEdges([{ top: 780, bottom: 798, clipTop: 0, clipBottom: 800, scrolls: false, text: 'Today' }], H), []);
  assert.deepEqual(cutAtEdges([{ top: 756, bottom: 776, clipTop: 0, clipBottom: 776, scrolls: true, text: 'last line' }], 776, { safeBottom: 0 }), []);
});
test('a chip whose border shows by 3 px at the bottom (run 46478892620) is cut; a 3 px text sliver is not', () => {
  assert.deepEqual(cutAtEdges([{ top: 773, bottom: 819, clipTop: 0, clipBottom: 776, scrolls: true, box: true, text: '[control] English' }], 776, { safeBottom: 0 }).map(c => c.edge), ['bottom']);
  assert.deepEqual(cutAtEdges([{ top: 773, bottom: 795, clipTop: 0, clipBottom: 776, scrolls: true, text: 'English' }], 776, { safeBottom: 0 }), []);
  assert.equal(cleanScroll([[0, 30], [773, 819, true]], 0, 0, 776, true, true, { safeBottom: 0 }), null);
});
test('the nearest clean scroll position: past the sliced line, never into another', () => {
  // A stray "Not now" at 100..130 and a title at 0..40; asked for 112 (slices "Not now").
  const lines = [[0, 40], [100, 130], [140, 170], [880, 900]];
  const s = cleanScroll(lines, 112, 200, 800, true, false);
  assert.equal(s, 127, "past the stray line, never flush against it");
  assert.equal(cleanScroll(lines, 50, 200, 800, true, false), 50);
});
test('both edges at once, and null when no position is clean', () => {
  // Title 27..64, Save button 764..812 in an 800 view with 40 px to scroll: only 18..21 shows both whole and clear.
  const s = cleanScroll([[27, 64], [764, 812]], 0, 40, 800, true, true);
  assert.ok(s >= 18 && s <= 21, `got ${s}`);
  assert.equal(cleanScroll([[0, 900]], 0, 100, 800, true, true), null);
});
