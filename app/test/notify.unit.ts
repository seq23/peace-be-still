// The letter notices: which days get one, when, and what is cancelled.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Letter } from '../src/wish/book';
import { letterNotices, syncLetterNotices, type LetterNotifications } from '../src/wish/notify';

const letter = (id: string, opensOn: string, more: Partial<Letter> = {}): Letter => ({ id, wishId: null, text: 'TEST words', at: 1, opensOn, tell: true, ...more });
const at = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h);

test('a notice only for a closed letter she asked about, one a day, at midday, still to come', () => {
  const letters = [
    letter('a', '2027-03-14'), letter('b', '2027-03-14'), letter('c', '2027-02-01'),
    letter('off', '2027-04-01', { tell: false }), letter('old', '2027-04-02', { tell: undefined }),
    letter('opened', '2027-04-03', { openedAt: 5 }), letter('past', '2026-12-01'),
  ];
  assert.deepEqual(letterNotices(letters, at(2027, 1, 1, 9)), [
    { id: 'pbs-letter-2027-02-01', date: at(2027, 2, 1, 12) },
    { id: 'pbs-letter-2027-03-14', date: at(2027, 3, 14, 12) },
  ]);
  assert.equal(letterNotices(letters, at(2027, 2, 1, 11)).length, 2, 'the morning of its day: still to come');
  assert.equal(letterNotices(letters, at(2027, 2, 1, 12)).length, 1, 'midday itself has passed');
});

function phone() {
  const schedule = new Map<string, Date | null>([['pbs-daily-reminder', null]]);
  const api: LetterNotifications = {
    scheduled: async () => [...schedule.keys()],
    cancel: async id => { schedule.delete(id); },
    scheduleAt: async (id, _content, date) => { schedule.set(id, date); },
  };
  return { schedule, api };
}
const words = { title: 'Peace Be Still', body: 'TEST' };

test('two letters on one day share a notice until both are gone', async () => {
  const { schedule, api } = phone();
  const now = at(2027, 1, 1, 9);
  await syncLetterNotices(api, [letter('a', '2027-03-14'), letter('b', '2027-03-14')], words, now);
  await syncLetterNotices(api, [letter('b', '2027-03-14')], words, now);
  assert.ok(schedule.has('pbs-letter-2027-03-14'));
  await syncLetterNotices(api, [], words, now);
  assert.deepEqual([...schedule.keys()], ['pbs-daily-reminder']);
});

test('a slow earlier sync never brings back a deleted letter\'s notice', async () => {
  const { schedule, api } = phone();
  const slow: LetterNotifications = { ...api, scheduled: async () => { await new Promise(resolve => setTimeout(resolve, 20)); return api.scheduled(); } };
  const now = at(2027, 1, 1, 9);
  const first = syncLetterNotices(slow, [letter('a', '2027-03-14')], words, now);
  const second = syncLetterNotices(api, [], words, now);
  await Promise.all([first, second]);
  assert.ok(!schedule.has('pbs-letter-2027-03-14'));
});

test('a sync that fails does not block the next', async () => {
  const { schedule, api } = phone();
  const now = at(2027, 1, 1, 9);
  await assert.rejects(syncLetterNotices({ ...api, scheduled: async () => { throw new Error('unavailable'); } }, [], words, now));
  await syncLetterNotices(api, [letter('a', '2027-03-14')], words, now);
  assert.ok(schedule.has('pbs-letter-2027-03-14'));
});
