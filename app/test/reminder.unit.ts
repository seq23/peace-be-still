// The daily reminder's promises, proven on a fake phone that keeps a real schedule (an id books one entry, a
// second booking with the same id replaces it, entries with other ids stay until cleared).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import en from '../src/i18n/en.json';
import es from '../src/i18n/es.json';
import {
  ASK_AGAIN_MS, DEFAULT_TIMES, REMINDER_ID, reminderKind, timeOf, initialReminder, markFirstValue, notNow, parseReminder, shouldOffer, withTime,
  sync, turnOff, turnOn, set369, off369, IDS_369, type NotificationsApi, type Permission,
} from '../src/reminders/reminder';

const content = { title: 'Peace Be Still', body: en['reminder.body.evening'], body369: en['reminder.body.369'], kind: 'evening' as const, may369: true };
const DAY = 86_400_000;

function fakePhone(permission: Permission = 'undetermined', answer: Permission = 'granted') {
  const schedule = new Map<string, { hour: number; minute: number; body: string }>();
  const calls = { request: 0 };
  const phone: NotificationsApi & { schedule: typeof schedule; calls: typeof calls; permission: Permission } = {
    schedule, calls, permission,
    getPermission: async () => phone.permission,
    requestPermission: async () => { calls.request++; phone.permission = answer; return answer; },
    cancelAll: async () => { schedule.clear(); },
    scheduleDaily: async (id, c, hour, minute) => { schedule.set(id, { hour, minute, body: c.body }); },
  };
  return phone;
}

test('never more than one reminder a day: reopening, a new time, a leftover from a reinstall and a time zone change all leave exactly one', async () => {
  const phone = fakePhone('granted');
  let state = await turnOn(phone, markFirstValue(initialReminder), content);
  assert.equal(state.on, true);
  assert.deepEqual([...phone.schedule.keys()], [REMINDER_ID]);
  // The app killed and reopened ten times: each open syncs from the saved record.
  for (let i = 0; i < 10; i++) state = await sync(phone, parseReminder(JSON.parse(JSON.stringify(state))), content);
  assert.equal(phone.schedule.size, 1);
  // A new time replaces the old one; it never adds a second.
  state = await sync(phone, withTime(state, 21, 0), content);
  assert.deepEqual([...phone.schedule.values()].map(e => [e.hour, e.minute]), [[21, 0]]);
  // A reinstall can leave an entry the new copy did not book (another id); the next sync clears it.
  phone.schedule.set('left-over-from-an-older-install', { hour: 7, minute: 0, body: 'old' });
  await sync(phone, state, content);
  assert.deepEqual([...phone.schedule.keys()], [REMINDER_ID]);
  // A time zone change: the booking is a local daily time (hour and minute), so the phone rings once in the new zone.
  const before = process.env.TZ;
  process.env.TZ = 'Asia/Tokyo';
  try { await sync(phone, state, content); } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; }
  assert.equal(phone.schedule.size, 1);
  assert.deepEqual(phone.schedule.get(REMINDER_ID), { hour: 21, minute: 0, body: content.body });
});

test('turning it off clears every scheduled notification at once, and a reopen keeps it clear', async () => {
  const phone = fakePhone('granted');
  let state = await turnOn(phone, initialReminder, content);
  phone.schedule.set('another', { hour: 9, minute: 0, body: 'x' });
  state = await turnOff(phone, state, content);
  assert.equal(state.on, false);
  assert.equal(phone.schedule.size, 0);
  await sync(phone, state, content);
  assert.equal(phone.schedule.size, 0);
});

test('a phone that says no: no crash, nothing booked, never prompted again, the offer never returns', async () => {
  const phone = fakePhone('undetermined', 'denied');
  let state = await turnOn(phone, markFirstValue(initialReminder), content);
  assert.deepEqual([state.on, state.osDenied, phone.schedule.size, phone.calls.request], [false, true, 0, 1]);
  assert.equal(shouldOffer(state, Date.now() + 365 * DAY), false);
  // The Settings switch tapped again: the permission is re-read, the phone's prompt is not shown again.
  state = await turnOn(phone, state, content);
  assert.equal(phone.calls.request, 1);
  assert.equal(state.on, false);
  // Allowed later in the phone's Settings: the next tap turns it on without a prompt.
  phone.permission = 'granted';
  state = await turnOn(phone, state, content);
  assert.deepEqual([state.on, state.osDenied, phone.schedule.size, phone.calls.request], [true, undefined, 1, 1]);
  // Revoked in the phone's Settings while on: the next open turns it off quietly, without asking.
  phone.permission = 'denied';
  state = await sync(phone, state, content);
  assert.deepEqual([state.on, state.osDenied, phone.schedule.size, phone.calls.request], [false, true, 0, 1]);
});

test('a notification system that throws never crashes and never leaves the switch showing on wrongly', async () => {
  const broken: NotificationsApi = {
    getPermission: async () => { throw new Error('unavailable'); },
    requestPermission: async () => { throw new Error('unavailable'); },
    cancelAll: async () => { throw new Error('unavailable'); },
    scheduleDaily: async () => { throw new Error('unavailable'); },
  };
  const warn = console.warn; console.warn = () => undefined;
  try {
    assert.equal((await turnOn(broken, initialReminder, content)).on, false);
    assert.equal((await sync(broken, { ...initialReminder, on: true }, content)).on, true);
  } finally { console.warn = warn; }
});

test('the pre-ask is never on first launch: only after a finished session, and "Not now" waits at least 7 days', () => {
  const now = Date.UTC(2026, 10, 21);
  assert.equal(shouldOffer(initialReminder, now), false, 'first launch, nothing finished');
  const valued = markFirstValue(initialReminder, now);
  assert.equal(markFirstValue(valued, now + DAY).firstValueAt, now, 'the first value is kept, not moved');
  assert.equal(shouldOffer(valued, now), true);
  const later = notNow(valued, now);
  assert.equal(shouldOffer(later, now + ASK_AGAIN_MS - 1), false);
  assert.equal(shouldOffer(later, now + ASK_AGAIN_MS), true);
  assert.equal(shouldOffer({ ...valued, on: true }, now), false, 'never while it is on');
});

test('saved records are read safely and the default time is an evening one', () => {
  assert.deepEqual(parseReminder(null), initialReminder);
  assert.deepEqual(parseReminder({ on: true, hour: 25, minute: 0 }), { on: true }, 'an unreadable time falls back to the journey default');
  assert.deepEqual(withTime(initialReminder, 7, 15), { ...initialReminder, hour: 7, minute: 15 });
  assert.deepEqual(withTime(initialReminder, 24, 0), initialReminder, 'an impossible time from a picker changes nothing');
});

test('the reminder words are calm in both languages: no guilt, no streaks, no "you missed"', () => {
  const GUILT = /\b(?:missed|miss|streak|don'?t forget|forgot|lose|losing|behind|again\?|perdiste|olvid|racha|no te pierdas|atrasad)/i;
  for (const copy of [en, es] as unknown as Record<string, unknown>[]) {
    const lines = Object.entries(copy).filter(([key]) => key.startsWith("reminder.")).map(([, line]) => String(line));
    assert.ok(lines.length >= 10);
    for (const line of lines) assert.doesNotMatch(line, GUILT, line);
    assert.ok(!lines.some(line => line.includes('!')), 'no exclamation');
  }
});

test('local only: no code asks for a push token, so nothing leaves the phone and the privacy answers stay as they are', () => {
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
    .flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [join(dir, e.name)] : []);
  const files = [...walk('src'), ...walk('app')];
  assert.ok(files.length > 20);
  for (const f of files) assert.doesNotMatch(readFileSync(f, 'utf8'), /get(?:Expo|Device)PushTokenAsync|addPushTokenListener/, f);
  assert.match(readFileSync('app.config.ts', 'utf8'), /'expo-notifications', \{ enableRemoteNotifications: false \}/);
});

test('the default time and the words follow the journey: 새벽기도 at dawn, Morning Word in the morning, every other journey in the evening (EN and ES)', async () => {
  const { journeys } = await import('../src/model');
  const want: Record<string, 'dawn' | 'morning' | 'evening'> = {
    saebyeok: 'dawn', 'morning-word': 'morning', 'morning-word-mindset': 'morning',
    'bible-chat': 'evening', 'psalm-nights': 'evening', 'imagination-nights': 'evening', 'hush-harbor': 'evening', 'mi-refugio': 'evening',
    'young-faith': 'evening', 'living-in-the-end': 'evening',
  };
  assert.deepEqual(Object.fromEntries(journeys.map((j: { id: string }) => [j.id, reminderKind(j.id)])), want, 'every journey has its kind');
  assert.equal(reminderKind(undefined), 'evening');
  assert.deepEqual(timeOf(initialReminder, 'dawn'), { hour: 5, minute: 0 });
  assert.deepEqual(timeOf(initialReminder, 'morning'), { hour: 7, minute: 0 });
  assert.deepEqual(timeOf(initialReminder, 'evening'), { hour: 20, minute: 30 });
  assert.deepEqual(timeOf(withTime(initialReminder, 6, 15), 'evening'), { hour: 6, minute: 15 }, 'a picked time wins over the default');
  assert.ok(DEFAULT_TIMES.morning.hour >= 6 && DEFAULT_TIMES.morning.hour <= 8 && DEFAULT_TIMES.evening.hour >= 19 && DEFAULT_TIMES.evening.hour <= 21);
  // Morning words say morning; evening words say evening, and Spanish evening is "noche", never "tarde".
  assert.match(en['reminder.offer.title.morning'], /\bmorning\b/); assert.match(en['reminder.body.morning'], /\bmorning\b/);
  assert.match(en['reminder.offer.title.evening'], /\bevening\b/);
  assert.match(es['reminder.offer.title.morning'], /\bmañana\b/); assert.match(es['reminder.body.morning'], /\bmañana\b/);
  assert.match(es['reminder.offer.title.evening'], /\bcada noche\b/); assert.match(es['reminder.body.evening'], /\bnoche\b/);
  for (const line of [es['reminder.offer.title.evening'], es['reminder.body.evening']]) assert.doesNotMatch(line, /\btarde\b/);
  for (const line of [en['reminder.offer.title.morning'], en['reminder.body.morning'], es['reminder.offer.title.morning'], es['reminder.body.morning']]) assert.doesNotMatch(line, /evening|night|noche|tarde/i);
  // The booking uses the journey's default until a time is picked.
  const booked: number[][] = [];
  const phone = { getPermission: async () => 'granted' as const, requestPermission: async () => 'granted' as const, cancelAll: async () => { booked.length = 0; },
    scheduleDaily: async (_id: string, _c: unknown, hour: number, minute: number) => { booked.push([hour, minute]); } };
  await sync(phone, { on: true }, { ...content, kind: 'morning' });
  assert.deepEqual(booked, [[7, 0]]);
  await sync(phone, { on: true }, content);
  assert.deepEqual(booked, [[20, 30]]);
});

test('3-6-9 reminders come back after a change of door, and never ring on the God\'s Word door', async () => {
  const phone = fakePhone('granted');
  const faith = { ...content, may369: false };
  let state = await set369(phone, markFirstValue(initialReminder), content, 0, true);
  state = await set369(phone, state, content, 2, true);
  assert.deepEqual([...phone.schedule.keys()], [IDS_369[0], IDS_369[2]]);
  // Over to the other door, with the app closed and reopened there: nothing of 3-6-9 rings or shows.
  state = await sync(phone, state, faith);
  state = await sync(phone, parseReminder(JSON.parse(JSON.stringify(state))), faith);
  assert.equal(phone.schedule.size, 0);
  assert.equal(state.parts369, undefined);
  // Back again: the two she chose, as before.
  state = await sync(phone, parseReminder(JSON.parse(JSON.stringify(state))), content);
  assert.deepEqual([...phone.schedule.keys()], [IDS_369[0], IDS_369[2]]);
  // Turned off, or her wish let go, while away: they stay gone.
  for (const gone of [turnOff, off369]) {
    const away = await gone(phone, await sync(phone, state, faith), faith);
    await sync(phone, away, content);
    assert.equal(phone.schedule.size, 0, gone.name);
  }
  // The lock screen says nothing about 3-6-9.
  for (const all of [en, es]) assert.doesNotMatch(all['reminder.body.369'], /3|6|9/);
});
