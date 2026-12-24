// Notice and return: what she noticed is kept, a wish that arrived is never overwritten, the monthly day is never
// skipped by a short month, the return card shows once after a week away, and a way switched off is not offered.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createVisit, daysBetween } from '../src/wish/back';
import { createBook, isMonthly, SEEN_MAX } from '../src/wish/book';
import { wayFor } from '../src/wish/go';
import { release } from '../src/wish/open';
import { createWays, todayOf, wayDoneToday } from '../src/wish/ways';

/** One file in memory; `full` makes the next writes fail. */
function file() {
  const disk: { text: string | null; full: boolean } = { text: null, full: false };
  return {
    disk,
    read: async () => disk.text,
    write: async (text: string) => { if (disk.full) throw new Error('ENOSPC'); disk.text = text; },
    remove: async () => { disk.text = null; },
  };
}

async function withWish() {
  const store = file();
  let clock = 1000;
  const book = createBook(store, () => ++clock);
  await book.load();
  assert.ok(await book.keepWish('TEST a porch with a swing'));
  return { store, book, now: () => book.state().book! };
}

test('a line she noticed is on the phone, outlives a let-go wish, and goes only when she deletes it', async () => {
  const { store, book, now } = await withWish();
  const wishId = now().wish!.id;
  assert.ok(await book.saveSeen('a', 'TEST a landlord replied'));
  assert.ok(await book.saveSeen('a', 'TEST a landlord replied about a north-facing room.'));
  assert.ok(await book.saveSeen('a', '   '), 'empty words change nothing');
  assert.ok(await book.saveSeen('b', 'x'.repeat(SEEN_MAX + 20)));
  assert.deepEqual(now().seen.map(line => [line.id, line.wishId]), [['b', wishId], ['a', wishId]], 'newest first');
  assert.equal(now().seen[0].text.length, SEEN_MAX);
  const reopened = createBook(store);
  await reopened.load();
  assert.equal(reopened.state().book!.seen[1].text, 'TEST a landlord replied about a north-facing room.');
  assert.ok(await book.letGo());
  assert.equal(now().seen.length, 2);
  assert.ok(await book.deleteSeen('a'));
  assert.deepEqual(now().seen.map(line => line.id), ['b']);
  store.disk.full = true;
  assert.equal(await book.saveSeen('c', 'TEST not kept'), false, 'a full phone is said, never shown as saved');
  assert.equal(await book.deleteSeen('b'), false);
});

test('a wish that arrived is marked once, set aside when the next is written, and deleted by letting go', async () => {
  const { store, book, now } = await withWish();
  const first = now().wish!.id;
  assert.ok(await book.arrive('some other wish'));
  assert.equal(now().wish!.arrivedAt, undefined, 'only the wish she was looking at');
  assert.ok(await book.arrive(first));
  const at = now().wish!.arrivedAt!;
  assert.ok(at > 0);
  assert.ok(await book.arrive(first));
  assert.equal(now().wish!.arrivedAt, at, 'the date does not move');
  assert.ok(await book.keepWish('TEST the next one'));
  assert.notEqual(now().wish!.id, first);
  assert.equal(now().wish!.arrivedAt, undefined);
  const kept = JSON.parse(store.disk.text!) as { past: { id: string; arrivedAt: number }[] };
  assert.deepEqual(kept.past.map(w => [w.id, w.arrivedAt]), [[first, at]], 'the one that arrived is still on the phone');
  assert.ok(await book.letGo());
  assert.ok(!store.disk.text!.includes('porch'), 'letting go deletes the earlier one too');
});

test('her monthly day is kept, and a month too short for it uses its last day', async () => {
  const { book, now } = await withWish();
  assert.equal(now().monthly, null);
  assert.ok(await book.setMonthly(31));
  assert.equal(now().monthly, 31);
  const on = (y: number, m: number, d: number) => isMonthly(now().monthly, new Date(y, m - 1, d, 12));
  assert.ok(on(2027, 1, 31));
  assert.ok(!on(2027, 1, 30));
  assert.ok(on(2027, 2, 28) && !on(2027, 2, 27));
  assert.ok(on(2028, 2, 29) && !on(2028, 2, 28), 'a leap year');
  assert.ok(on(2027, 4, 30));
  assert.ok(await book.setMonthly(null));
  assert.equal(now().monthly, null);
  assert.ok(!on(2027, 1, 31));
});

test('the return card shows after a week away, once, for the same wish', async () => {
  const store = file();
  const open = () => createVisit(store);
  const visit = async (wish: string, day: string) => { const v = open(); await v.visit(wish, day); return v.state(); };
  assert.equal(await visit('w', '2026-12-01'), null, 'the first day is not a return');
  assert.equal(await visit('w', '2026-12-07'), null, 'six days');
  assert.equal(await visit('w', '2026-12-14'), 'w', 'seven days');
  assert.equal(await visit('w', '2026-12-14'), null, 'once');
  assert.equal(await visit('next', '2026-12-28'), null, 'a wish written since is not one she left');
  assert.equal(daysBetween('2027-03-13', '2027-03-20'), 7, 'a clock change moves nothing');
  assert.ok(!/\d+ ?days|gone|missed/i.test(store.disk.text!), 'only the wish and the day');
  assert.deepEqual(Object.keys(JSON.parse(store.disk.text!) as object), ['wishId', 'day']);

  const held = open();
  await held.visit('next', '2027-01-20');
  assert.equal(held.state(), 'next');
  await held.visit('next', '2027-01-20');
  assert.equal(held.state(), 'next', 'still up while she is on the screen');
  held.dismiss();
  assert.equal(held.state(), null);

  store.disk.text = 'not json';
  assert.equal(await visit('next', '2027-03-01'), null, 'unreadable is never taken for a long absence');
});

test('one small thing and a release count for the day, and hold no words of what she let go', async () => {
  const store = file();
  const ways = createWays(store, async () => 'w');
  await ways.load('w');
  const now = () => ways.state().ways!;
  assert.ok(await ways.thing('w', '2026-12-23', 'thing', 'TEST call the landlord'));
  assert.ok(await ways.thing('w', '2026-12-23', 'then', 'TEST write instead'));
  assert.equal(wayDoneToday(now(), '2026-12-23'), false, 'writing it is not doing it');
  assert.ok(await ways.did('w', '2026-12-23'));
  assert.equal(wayDoneToday(now(), '2026-12-23'), true);
  assert.equal(todayOf(now(), '2026-12-23').thing, 'TEST call the landlord');
  assert.ok(await ways.release('w', '2026-12-24'));
  assert.equal(todayOf(now(), '2026-12-24').released, 1);
  assert.equal(wayDoneToday(now(), '2026-12-24'), true);
});

test('Today offers one way of each kind in turn, and never one switched off', () => {
  const days = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'];
  assert.deepEqual(days.map(day => wayFor(null, day)).sort(), ['one', 'pages', 'repeat', 'showing']);
  assert.equal(wayFor('letgo', days[0]), 'letgo', 'her own choice stands');
  release.off = ['letgo', 'one', 'showing'];
  try {
    assert.ok(days.map(day => wayFor('letgo', day)).every(way => way === 'pages' || way === 'repeat'));
  } finally { release.off = []; }
});
