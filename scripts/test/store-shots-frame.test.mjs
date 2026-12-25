// Clean edges for store shots (scripts/store-shots/frame.mjs): the three cuts the PR #191 review found are caught,
// a list that scrolls on under the tab bar is not, and the nearest clean scroll position is found.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanAt, cleanScroll, cutAtEdges, halfShown, headsOf, inkOf, spanOf } from '../store-shots/frame.mjs';
import { cardSpan } from '../store-shots/day.mjs';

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
test('a chip whose border shows by 3 px at the bottom (run 46478892620) is cut, and so is its 3 px of text', () => {
  assert.deepEqual(cutAtEdges([{ top: 773, bottom: 819, clipTop: 0, clipBottom: 776, scrolls: true, box: true, text: '[control] English' }], 776, { safeBottom: 0 }).map(c => c.edge), ['bottom']);
  assert.deepEqual(cutAtEdges([{ top: 773, bottom: 795, clipTop: 0, clipBottom: 776, scrolls: true, text: 'English' }], 776, { safeBottom: 0 }).map(c => c.edge), ['bottom']);
  assert.equal(cleanScroll([[0, 30], [773, 819, true]], 0, 0, 776, true, true, { safeBottom: 0 }), null);
});
test('any text on screen at the edge is cut: 1.3 px of Hangul tops at the bottom (run 46489133699), 2 px at the top', () => {
  assert.deepEqual(cutAtEdges([{ top: 798.7, bottom: 820.7, clipTop: 0, clipBottom: 800, scrolls: true, text: '내가 너를 영화롭게 하였느니라' }], H).map(c => c.edge), ['bottom']);
  assert.deepEqual(cutAtEdges([{ top: 798.7, bottom: 820.7, clipTop: 0, clipBottom: 800, scrolls: false, text: 'not in a scroll area' }], H).map(c => c.edge), ['bottom']);
  assert.deepEqual(cutAtEdges([{ top: -30, bottom: 2, clipTop: 0, clipBottom: 720, text: '2 px of a line at the top' }], H).map(c => c.edge), ['top']);
  assert.equal(cleanAt([[776.7, 798.7], [798.7, 820.7]], 0, 800, true, true), false);
  assert.deepEqual(cutAtEdges([{ top: 800, bottom: 822, clipTop: 0, clipBottom: 800, scrolls: true, text: 'wholly below the frame' }], H), []);
});
test('the nearest clean scroll position: past the sliced line, never into another', () => {
  // A stray "Not now" at 100..130 and a title at 0..40; asked for 112 (slices "Not now").
  const lines = [[0, 40], [100, 130], [140, 170], [880, 900]];
  const s = cleanScroll(lines, 112, 200, 800, true, false);
  assert.equal(s, 94, "the nearest whole frame: the line wholly in and 6 px clear (127 left 3 px of it showing)");
  assert.equal(cleanAt(lines, 127, 800, true, false), false);
  assert.equal(cleanScroll(lines, 50, 200, 800, true, false), 50);
});
test('both edges at once, and null when no position is clean', () => {
  // Title 27..64, Save button 764..812 in an 800 view with 40 px to scroll: only 18..21 shows both whole and clear.
  const s = cleanScroll([[27, 64], [764, 812]], 0, 40, 800, true, true);
  assert.ok(s >= 18 && s <= 21, `got ${s}`);
  assert.equal(cleanScroll([[0, 900]], 0, 100, 800, true, true), null);
});
test('ink, not the line box: Hangul ink above its box is caught, Noto CJK padding under the glyphs is not counted', () => {
  // Box 798.7..820.7 (primary font ascent 17), Hangul glyphs 18.3 up from the baseline: ink starts above the box.
  const ko = inkOf(798.7, 820.7, { fontAscent: 17, inkAscent: 18.3, inkDescent: 1.5 });
  assert.ok(ko[0] < 798.7, `ink top ${ko[0]}`);
  assert.deepEqual(cutAtEdges([{ top: ko[0], bottom: ko[1], clipTop: 0, clipBottom: 800, scrolls: true, text: '하였느니라' }], 800).map(c => c.edge), ['bottom']);
  // Box 769..791 with 3.7 px of empty box under the glyphs: ink ends at 787.3, 12.7 px clear of an 800 frame.
  const zh = inkOf(769, 791, { fontAscent: 17, inkAscent: 15, inkDescent: 1.3 });
  assert.ok(Math.abs(zh[1] - 787.3) < 1e-9, `ink bottom ${zh[1]}`);
  assert.deepEqual(cutAtEdges([{ top: zh[0], bottom: zh[1], clipTop: 0, clipBottom: 800, scrolls: true, text: '哭有时' }], 800), []);
  assert.deepEqual(inkOf(10, 30, null), [10, 30], 'no measures: the box itself');
  assert.deepEqual(inkOf(10, 30, { fontAscent: 0, inkAscent: 5, inkDescent: 1 }), [10, 30], 'broken measures: the box itself');
});
test("keep: never a frame that loses the shot's own line (run 46494538895: the Father of mercies)", () => {
  // The shot's line at 24..48 and a line at 796..818 just showing at the bottom. Without keep the nearest clean frame
  // is 48: the bottom line whole, the shot's line scrolled off the top. With keep there is none, so the shot fails.
  const lines = [[24, 48], [796, 818]];
  assert.equal(cleanScroll(lines, 0, 200, 800, true, true), 48);
  assert.equal(cleanScroll(lines, 0, 200, 800, true, true, { keep: [24, 48] }), null);
  assert.equal(cleanAt(lines, 48, 800, true, true, { keep: [24, 48] }), false);
  assert.equal(cleanAt([[24, 48], [700, 722]], 0, 800, true, true, { keep: [24, 48] }), true);
  assert.equal(cleanScroll([[0, 900]], 0, 100, 800, true, true, { keep: [0, 900] }), null);
});

test('a message box cut by the tab bar is half shown; whole, or out of sight, is not', () => {
  assert.equal(halfShown([730, 790], 0, 760), true);
  assert.equal(halfShown([-20, 40], 0, 760), true);
  assert.equal(halfShown([700, 760], 0, 760), false);
  assert.equal(halfShown([760, 820], 0, 760), false);
  assert.equal(halfShown([-60, 0], 0, 760), false);
});

test('the frame moves until the message box is whole or gone', () => {
  const whole = [[730, 790]]; // scroll content coordinates
  assert.equal(cleanAt([], 0, 760, false, false), true);
  assert.equal(cleanAt([], 0, 760, false, false, { whole }), false);
  assert.equal(cleanAt([], 30, 760, false, false, { whole }), true);
  assert.equal(cleanScroll([], 0, 30, 760, false, false, { whole }), 30);
  assert.match(readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8'), /whole: geo\.whole[\s\S]*the message box is cut in half/);
});

test('every box that must be whole counts: a bubble sliced at the top (run 51825759034, Hush Harbor) moves the frame', () => {
  const whole = [[900, 960], [-4, 80]]; // the message box out of sight, the bubble's top 4 px above the frame
  assert.equal(cleanAt([], 0, 760, true, true, { whole }), false);
  const s = cleanScroll([], 0, 200, 760, true, true, { whole });
  assert.equal(whole.some((w) => halfShown(w, s, s + 760)), false);
  const shots = readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8');
  // Her bubble is found by the words she typed: a selector by its styling matched nothing on the real preview and passed
  // (run 51831944903, 7 px of the bubble cut). Not finding it fails the shot.
  assert.match(shots, /n\.nodeValue\.trim\(\) !== said\.trim\(\) \|\|/);
  assert.match(shots, /\(chat\?\.boxes\.length \?\? 0\) < 2\) errors\.push\('her message was not found on the screen'\)/);
  // An icon counts as a box, in the framing and in the check after it (the Home button, 6 px showing on Play zh-CN).
  assert.equal(shots.match(/const control = e\.tagName === 'svg' \|\|/g)?.length, 2);
  assert.match(shots, /a message bubble is cut in half/);
});

test('on a chat screen a line sliced above the tab bar is cut (the Korean report link, run 51825759034)', () => {
  // The list ends at 760 above the tab bar, inside an 844 frame: the link is half under the bar.
  const link = { top: 752, bottom: 768, clipTop: 0, clipBottom: 760, scrolls: true, text: 'report' };
  assert.deepEqual(cutAtEdges([link], 844), []);
  assert.deepEqual(cutAtEdges([link], 844, { listEnd: 760 }), [{ edge: 'tab bar', text: 'report', top: 752, bottom: 768 }]);
  assert.deepEqual(cutAtEdges([{ ...link, top: 730, bottom: 746 }, { ...link, top: 790, bottom: 806 }, { ...link, scrolls: false, clipBottom: Infinity }], 844, { listEnd: 760 }), []);
  // Whole and only 2 px above the bar is not sliced.
  assert.deepEqual(cutAtEdges([{ ...link, top: 742, bottom: 758 }], 844, { listEnd: 760 }), []);
  const shots = readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8');
  // Every screen with a tab bar, not only chat: a list row was sliced under it (run 51843673418, stories lists).
  assert.match(shots, /bottomEdge: true,[^\n]*listEnd: r\.bottom < H - 1 \}/);
  assert.match(shots, /listEnd: chat\?\.bottom \?\? \(geo\?\.listEnd \? geo\.top \+ geo\.view : null\)/);
});

test('a long answer whose line gaps are under 6 px still frames: a whole line may end at the tab bar (run 51829130508)', () => {
  // Ink lines 19 px tall every 23 px, and the question must stay on screen, so the list's end can only land among them.
  const lines = Array.from({ length: 40 }, (_, i) => [600 + 23 * i, 619 + 23 * i]);
  const keep = [100, 140];
  assert.equal(cleanScroll(lines, 90, 94, 700, false, true, { keep }), null);
  const s = cleanScroll(lines, 90, 94, 700, false, true, { keep, listEnd: true });
  assert.equal(s, 84);
  assert.ok(lines.every(([a, b]) => !(a < s + 700 && b > s + 700)), 'no line is sliced by the list end');
  // Where a frame 6 px clear of the bar exists it is still the one taken, not the nearer flush one.
  assert.equal(cleanScroll([[600, 700], [720, 900]], 2, 94, 700, false, true, { listEnd: true }), 6);
  assert.match(readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8'), /listEnd: r\.bottom < H - 1 \}[\s\S]*listEnd: geo\.listEnd/);
});

test('a story is framed with its line to say back on screen, the line the shot asked for kept', () => {
  // The Play screen of run 51823241258, in scroll content coordinates: the AI note, then the card below the fold.
  const note = [413, 437], card = cardSpan({ label: { top: 727, bottom: 743 }, say: { top: 811, bottom: 835 } }, 0, 0);
  assert.deepEqual(card, [727, 835]);
  assert.deepEqual(spanOf(note, card), [413, 835]);
  assert.deepEqual(spanOf(null, card), card);
  assert.equal(spanOf(null, null), null);
  assert.equal(cardSpan({ label: { top: 1, bottom: 2 }, say: null }, 0, 0), null);
  assert.equal(cardSpan({ label: null, say: { top: 1, bottom: 2 } }, 0, 0), null);
  assert.deepEqual(cardSpan({ label: { top: 60, bottom: 76 }, say: { top: 100, bottom: 120 } }, 50, 300), [310, 370]);
  const framed = cleanScroll([], 0, 900, 800, true, true, { keep: spanOf(note, card) });
  assert.equal(cleanAt([], framed, 800, true, true, { keep: card }), true);
  assert.equal(cleanAt([], 0, 800, true, true, { keep: card }), false);
  assert.match(readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8'), /const card = geo && cardWords \? cardSpan\([\s\S]*keep: spanOf\(geo\.keep, card\)/);
});

test('a card shows its first line of words or none of itself above the tab bar (empty verse cards, run 51836779536)', () => {
  // The answer card holds a label and, lower, a verse card whose top edge is 24 px above the list's end.
  const text = [[520, 536], [600, 619], [660, 676]];
  const heads = headsOf([[500, 900], [640, 760], [780, 900]], text);
  assert.deepEqual(heads, [[500, 536], [640, 676]], 'each card with words, from its top to its first line; a card with none is left alone');
  assert.ok(halfShown(heads[1], -Infinity, 664), 'the list ending 24 px into the card shows its empty top');
  assert.ok(!halfShown(heads[1], -Infinity, 640) && !halfShown(heads[1], -Infinity, 676), 'none of it, or down to its first line, is fine');
  // As a box in the framing, the nearest clean position is past the empty top, not on it.
  const lines = [[660, 676, false], [640, 676, true]];
  assert.equal(cleanScroll(lines.slice(0, 1), 0, 200, 650, false, true, { listEnd: true }), 0);
  assert.equal(cleanScroll(lines, 0, 200, 650, false, true, { listEnd: true }), 32);
  const shots = readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8');
  assert.match(shots, /const heads = geo\.listEnd \? headsOf\(geo\.cards, geo\.lines\.filter\(\(l\) => !l\[2\]\)\)/);
  assert.match(shots, /cleanScroll\(\[\.\.\.geo\.lines, \.\.\.heads\]/);
  assert.match(shots, /headsOf\(chat\.cards, words\)\.some[\s\S]{0,80}an empty card edge shows above the tab bar/);
});
