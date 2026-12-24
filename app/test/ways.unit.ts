// The counted ways: a count survives a full phone and the app closing, a night past midnight is one day, 55x5 never
// starts over, a damaged count locks nothing else, and letting a wish go leaves no count behind.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { safeFile } from '../src/ownNight/shelf';
import { createBook, isWholeBook } from '../src/wish/book';
import {
  DAYS_55, LINE_MAX, createWays, isWholeWays, offeredDone, wishIdOf, partNow, practiceDay, runFinished, setDoneToday, todayOf, wayDoneToday,
} from '../src/wish/ways';
import { IDS_369, REMINDER_ID, has369, initialReminder, off369, parseReminder, set369, sync, turnOn, type NotificationsApi, type Permission, turnOff } from '../src/reminders/reminder';
import en from '../src/i18n/en.json';

/** A phone's two files, each kept with the safe save: `full` throws (no space), `cut` writes half and dies. */
function phone() {
  const files = new Map<string, string>();
  const fail = { full: false, cut: false, stuck: false };
  const safe = (name: string, whole: (text: string | null) => boolean) => safeFile({
    read: n => files.get(n) ?? null,
    write(n, text) {
      if (fail.full) throw new Error('ENOSPC');
      if (fail.cut) { files.set(n, text.slice(0, text.length >> 1)); throw new Error('killed'); }
      files.set(n, text);
    },
    move(from, to) { files.set(to, files.get(from)!); files.delete(from); },
  }, name, `${name}.tmp`, whole);
  /** The app opened afresh: nothing is held in memory, everything is read from the files. */
  const open = () => {
    const wishFile = safe('wish.json', isWholeBook);
    const waysFile = safe('ways.json', isWholeWays);
    let clock = 1000;
    const book = createBook({ read: async () => wishFile.read(), write: async text => wishFile.write(text) }, () => ++clock);
    const ways = createWays({
      read: async () => waysFile.read(), write: async text => waysFile.write(text),
      remove: async () => { if (fail.stuck) throw new Error('EBUSY'); files.delete('ways.json.tmp'); files.delete('ways.json'); },
    }, async () => { await book.load(); return wishIdOf(book.state()); });
    return { book, ways };
  };
  return { files, fail, open };
}

async function withWish() {
  const p = phone();
  const app = p.open();
  await app.book.load();
  assert.ok(await app.book.keepWish('I am at home in the house with the blue door'));
  const id = app.book.state().book!.wish!.id;
  await app.ways.load(id);
  return { ...p, ...app, id };
}
const at = (text: string) => new Date(text);
const DAY = '2026-12-22';

test('a count and the line being typed survive the app closing; a paper part counts in full', async () => {
  const p = await withWish();
  assert.ok(await p.ways.line369(p.id, DAY, 0));
  assert.ok(await p.ways.keepDraft(p.id, 'I am at ho'));
  assert.ok(await p.ways.paper369(p.id, DAY, 1));
  const again = p.open();
  await again.ways.load(p.id);
  const ways = again.ways.state().ways!;
  assert.deepEqual(todayOf(ways, DAY).three, [1, 6, 0]);
  assert.equal(ways.draft, 'I am at ho');
});

test('a full phone or a write cut off halfway: the save says no, and the count already saved is still there', async () => {
  const p = await withWish();
  assert.ok(await p.ways.line369(p.id, DAY, 0));
  p.fail.full = true;
  assert.equal(await p.ways.line369(p.id, DAY, 0), false);
  p.fail.full = false;
  p.fail.cut = true;
  assert.equal(await p.ways.paper55(p.id, DAY), false);
  p.fail.cut = false;
  const again = p.open();
  await again.ways.load(p.id);
  assert.equal(again.ways.state().failed, false);
  assert.deepEqual(todayOf(again.ways.state().ways!, DAY).three, [1, 0, 0]);
  assert.equal(again.ways.state().ways!.run.lines, 0);
});

test('the very first count cut off halfway is no damaged file: she just counts again', async () => {
  const p = await withWish();
  p.fail.cut = true;
  assert.equal(await p.ways.line369(p.id, DAY, 0), false);
  p.fail.cut = false;
  const again = p.open();
  await again.ways.load(p.id);
  assert.equal(again.ways.state().failed, false);
  assert.ok(await again.ways.line369(p.id, DAY, 0));
});

test('past midnight is still the same day; 4 a.m. starts a new one; a clock change neither skips nor repeats a day', () => {
  assert.equal(practiceDay(at('2026-12-22T23:59:00')), '2026-12-22');
  assert.equal(practiceDay(at('2026-12-23T00:30:00')), '2026-12-22');
  assert.equal(practiceDay(at('2026-12-23T03:59:00')), '2026-12-22');
  assert.equal(practiceDay(at('2026-12-23T04:00:00')), '2026-12-23');
  assert.equal(practiceDay(at('2027-01-01T01:00:00')), '2026-12-31');
  const before = process.env.TZ;
  process.env.TZ = 'America/Chicago';
  try {
    // Clocks jump forward on 14 March 2027 and fall back on 1 November 2026.
    assert.equal(practiceDay(at('2027-03-14T03:30:00')), '2027-03-13');
    assert.equal(practiceDay(at('2027-03-15T00:30:00')), '2027-03-14');
    assert.equal(practiceDay(at('2027-03-15T12:00:00')), '2027-03-15');
    assert.equal(practiceDay(at('2026-11-02T00:30:00')), '2026-11-01');
  } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; }
  assert.deepEqual([0, 3, 4, 11, 12, 16, 17, 23].map(h => partNow(new Date(2026, 11, 22, h))), [2, 2, 0, 0, 1, 1, 2, 2]);
});

test('3-6-9 offers each part of the day in turn: a full morning is not a finished day', async () => {
  const p = await withWish();
  assert.ok(await p.ways.paper369(p.id, DAY, 0));
  const ways = p.ways.state().ways!;
  assert.equal(offeredDone(ways, '369', at(`${DAY}T08:00:00`)), true);
  assert.equal(offeredDone(ways, '369', at(`${DAY}T12:00:00`)), false);
  assert.ok(await p.ways.paper369(p.id, DAY, 2));
  // One in the morning still belongs to that night.
  assert.equal(offeredDone(p.ways.state().ways!, '369', at('2026-12-23T01:00:00')), true);
  assert.equal(offeredDone(p.ways.state().ways!, '369', at('2026-12-23T08:00:00')), false);
  // More lines than the part asks for never overflow it.
  assert.ok(await p.ways.line369(p.id, DAY, 0));
  assert.equal(todayOf(p.ways.state().ways!, DAY).three[0], 3);
});

test('55x5: one set a day, days missed change nothing, and the fifth set finishes it', async () => {
  const p = await withWish();
  const days = ['2026-12-01', '2026-12-02', '2026-12-09', '2026-12-30', '2027-01-15'];
  for (const [n, day] of days.entries()) {
    // Eleven rounds of five on paper is one set of 55.
    for (let round = 0; round < 10; round++) assert.ok(await p.ways.paper55(p.id, day));
    assert.ok(await p.ways.line55(p.id, day));
    assert.equal(p.ways.state().ways!.run.sets, n);
    assert.ok(await p.ways.paper55(p.id, day));
    const { run } = p.ways.state().ways!;
    assert.deepEqual([run.sets, run.lines, setDoneToday(run, day)], [n + 1, 0, true]);
    // The next set opens tomorrow: nothing more counts today.
    assert.ok(await p.ways.line55(p.id, day));
    assert.equal(p.ways.state().ways!.run.lines, 0);
  }
  const { run } = p.ways.state().ways!;
  assert.equal(run.sets, DAYS_55);
  assert.equal(runFinished(run), true);
  assert.ok(await p.ways.line55(p.id, '2027-02-01'));
  assert.equal(p.ways.state().ways!.run.lines, 0);
  assert.ok(await p.ways.restart55(p.id));
  assert.equal(p.ways.state().ways!.run.sets, 0);
});

test('saying it three times makes the day done; twice does not', async () => {
  const p = await withWish();
  for (let n = 0; n < 2; n++) await p.ways.tap(p.id, DAY, 'mirror');
  assert.equal(wayDoneToday(p.ways.state().ways!, DAY), false);
  await p.ways.tap(p.id, DAY, 'mirror');
  assert.equal(wayDoneToday(p.ways.state().ways!, DAY), true);
});

test('a fast double tap never takes the mirror or the whisper past three; repeating has no ceiling', async () => {
  const p = await withWish();
  for (const way of ['mirror', 'whisper', 'repeat'] as const) await Promise.all([1, 2, 3, 4, 5].map(() => p.ways.tap(p.id, DAY, way)));
  const counts = JSON.parse(p.files.get('ways.json')!).days[DAY];
  assert.deepEqual([counts.mirror, counts.whisper, counts.repeat], [3, 3, 5]);
});

test('a damaged count never locks her wish or pages, is never written over, and can be started again', async () => {
  const p = await withWish();
  assert.ok(await p.ways.paper369(p.id, DAY, 0));
  p.files.set('ways.json', '{"v":1,"wishId":');
  const again = p.open();
  await again.ways.load(p.id);
  assert.equal(again.ways.state().failed, true);
  assert.equal(again.ways.state().ways, null);
  assert.equal(await again.ways.line369(p.id, DAY, 0), false);
  assert.equal(p.files.get('ways.json'), '{"v":1,"wishId":');
  assert.equal(again.book.state().book!.wish!.id, p.id);
  assert.ok(await again.book.savePage({ id: 'p1', prompt: 0, text: 'The door is open.' }));
  assert.equal(await again.ways.clear(), true);
  assert.ok(await again.ways.line369(p.id, DAY, 0));
  assert.equal(again.book.state().book!.pages.length, 1);
});

test('letting the wish go while a count is running leaves no count and no typed line behind', async () => {
  const p = await withWish();
  assert.ok(await p.ways.keepDraft(p.id, 'my half written line'));
  const going = p.ways.clear(() => p.book.letGo());
  // A tap and a draft save already on their way when she let go.
  const late = [p.ways.line55(p.id, DAY), p.ways.keepDraft(p.id, 'my half written line')];
  assert.equal(await going, true);
  assert.deepEqual(await Promise.all(late), [false, false]);
  assert.equal(p.files.has('ways.json'), false);
  assert.equal(p.files.has('ways.json.tmp'), false);
  assert.ok(await p.book.keepWish('A new one'));
  await p.ways.load(p.book.state().book!.wish!.id);
  assert.equal(p.ways.state().ways!.run.lines, 0);
  assert.equal(p.ways.state().ways!.draft, '');
});

test('a counts file that would not delete on let-go goes at the next load, and only for a wish known to be gone', async () => {
  const p = await withWish();
  assert.ok(await p.ways.keepDraft(p.id, 'my half written line'));
  p.fail.stuck = true;
  assert.equal(await p.ways.clear(() => p.book.letGo()), true);
  assert.equal(p.files.has('ways.json'), true);
  p.fail.stuck = false;
  await p.open().ways.sweep();
  assert.equal(p.files.has('ways.json'), false);

  // A wish book that cannot be read says nothing about her wish: every count stays.
  const q = await withWish();
  assert.ok(await q.ways.keepDraft(q.id, 'still mine'));
  q.files.set('wish.json', '{"broken');
  q.files.delete('wish.json.tmp');
  const unread = q.open();
  await unread.book.load();
  assert.equal(unread.book.state().failed, true);
  await unread.ways.sweep();
  assert.equal(q.files.has('ways.json'), true);
  // Nor does a wish that is still there.
  const r = await withWish();
  assert.ok(await r.ways.keepDraft(r.id, 'still mine'));
  await r.open().ways.sweep();
  assert.equal(r.files.has('ways.json'), true);
});

test('a let-go that cannot be saved keeps the wish and every count', async () => {
  const p = await withWish();
  assert.ok(await p.ways.paper369(p.id, DAY, 0));
  p.fail.full = true;
  assert.equal(await p.ways.clear(() => p.book.letGo()), false);
  p.fail.full = false;
  const again = p.open();
  await again.book.load();
  await again.ways.load(p.id);
  assert.equal(again.book.state().book!.wish!.id, p.id);
  assert.equal(todayOf(again.ways.state().ways!, DAY).three[0], 3);
});

test('a very long line is cut to the limit, on the way in and when read back', async () => {
  const p = await withWish();
  assert.ok(await p.ways.keepDraft(p.id, 'a'.repeat(LINE_MAX * 4)));
  assert.equal(p.ways.state().ways!.draft.length, LINE_MAX);
  p.files.set('ways.json', JSON.stringify({ v: 1, wishId: p.id, days: {}, run: { sets: 99, lines: 999, last: null }, draft: 'b'.repeat(LINE_MAX * 4) }));
  const again = p.open();
  await again.ways.load(p.id);
  const ways = again.ways.state().ways!;
  assert.equal(ways.draft.length, LINE_MAX);
  assert.deepEqual([ways.run.sets, ways.run.lines], [DAYS_55, 54]);
});

const content = { title: 'Peace Be Still', body: en['reminder.body.evening'], body369: en['reminder.body.369'], kind: 'evening' as const, may369: true };
function fakePhone(permission: Permission, answer: Permission = 'granted') {
  const schedule = new Map<string, string>();
  const api: NotificationsApi & { schedule: typeof schedule; permission: Permission } = {
    schedule, permission,
    getPermission: async () => api.permission,
    requestPermission: async () => { api.permission = answer; return answer; },
    cancelAll: async () => { schedule.clear(); },
    scheduleDaily: async (id, c, hour, minute) => { schedule.set(id, `${hour}:${minute} ${c.body}`); },
  };
  return api;
}

test('3-6-9 reminders: only the parts she turns on, instead of the daily one, never more than three, never her words', async () => {
  const api = fakePhone('granted');
  let state = await turnOn(api, initialReminder, content);
  assert.deepEqual([...api.schedule.keys()], [REMINDER_ID]);
  state = await set369(api, state, content, 2, true);
  assert.deepEqual([...api.schedule.entries()], [[IDS_369[2], `21:0 ${en['reminder.body.369']}`]]);
  state = await set369(api, state, content, 0, true);
  state = await set369(api, state, content, 1, true);
  state = await sync(api, parseReminder(JSON.parse(JSON.stringify(state))), content);
  assert.deepEqual([...api.schedule.keys()], [...IDS_369]);
  assert.ok([...api.schedule.values()].every(v => v.endsWith(en['reminder.body.369'])));
  // Letting the wish go: they stop, and the daily one she had on comes back.
  state = await off369(api, state, content);
  assert.equal(has369(state), false);
  assert.deepEqual([...api.schedule.keys()], [REMINDER_ID]);
});

test('the daily switch off stops the 3-6-9 reminders too, and one the phone cannot clear still reads on', async () => {
  const api = fakePhone('granted');
  let state = await turnOn(api, initialReminder, content);
  state = await set369(api, state, content, 2, true);
  state = await turnOff(api, state, content);
  assert.equal(api.schedule.size, 0);
  assert.equal(state.on, false);
  assert.equal(has369(state), false);
  // 3-6-9 alone, no daily one.
  state = await set369(api, state, content, 0, true);
  state = await turnOff(api, state, content);
  assert.equal(api.schedule.size, 0);
  assert.equal(has369(state), false);
  state = await set369(api, state, content, 0, true);
  api.cancelAll = async () => { throw new Error('notifications unavailable'); };
  assert.deepEqual(await turnOff(api, state, content), state);
  assert.deepEqual(await set369(api, state, content, 0, false), state);
});

test('off the Mindset door no 3-6-9 reminder stays booked, and the daily one is kept', async () => {
  const faith = { ...content, may369: false };
  for (const daily of [false, true]) {
    const api = fakePhone('granted');
    let state = daily ? await turnOn(api, initialReminder, content) : initialReminder;
    state = await set369(api, state, content, 2, true);
    state = await sync(api, state, faith);
    assert.equal(has369(state), false);
    assert.deepEqual([...api.schedule.keys()], daily ? [REMINDER_ID] : []);
  }
});

test('reminders denied: nothing is booked and the switch stays off', async () => {
  const api = fakePhone('undetermined', 'denied');
  const state = await set369(api, initialReminder, content, 0, true);
  assert.equal(has369(state), false);
  assert.equal(state.osDenied, true);
  assert.equal(api.schedule.size, 0);
  // Turned on, then refused in the phone's Settings: the next open turns them off.
  const later = fakePhone('granted');
  let on = await set369(later, initialReminder, content, 0, true);
  later.permission = 'denied';
  on = await sync(later, on, content);
  assert.equal(has369(on), false);
  assert.equal(later.schedule.size, 0);
});
