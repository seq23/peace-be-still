/** Crash reports (her ruling 24 Dec 2026): where our code broke, never what a person typed; adult phones only. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ChatError } from '../src/net';
import { buildReport, crashFrames, createCrashReporter, CRASHES_PER_RUN, PENDING_KEY, type ErrorUtilsLike } from '../src/crash/report';

const TYPED = 'my mum is sick and I cannot sleep';
const DEVICE = { appVersion: '1.0.3', update: null, model: 'iPhone15,2', os: 'ios', osVersion: '26.0' };
const NOW = new Date('2026-12-24T12:00:00Z');

/** A release-build error: Hermes writes "name: message" and then one line per place in the bundle. */
function broken(message: string, name = 'TypeError', line = 812): Error {
  const error = new TypeError(message);
  error.name = name;
  error.stack = `${name}: ${message}\n    at saveNight (address at /private/var/containers/main.jsbundle:1:${line})\n    at anonymous (main.jsbundle:1:40)`;
  return error;
}

function phone(age: 'adult' | 'teen' | 'child' | null, failing = false) {
  const kept = new Map<string, string>();
  const posts: string[] = [];
  const reporter = createCrashReporter({
    storage: { getItem: async k => kept.get(k) ?? null, setItem: async (k, v) => void kept.set(k, v), removeItem: async k => void kept.delete(k) },
    post: async body => { posts.push(body); if (failing) throw new Error('offline'); },
    device: () => DEVICE,
    now: () => NOW,
  });
  return { kept, posts, reporter, ready: reporter.setAge(age) };
}

test('what a person typed inside an error never leaves the phone', async () => {
  // The words also carry something shaped like a place in our code: it is still their words.
  const words = `${TYPED}\n    at x (main.jsbundle:7:7)`;
  const { posts, reporter, ready } = phone('adult');
  await ready;
  await reporter.report(broken(words), false);
  assert.equal(posts.length, 1);
  assert.ok(!posts[0]!.includes('mum'), posts[0]);
  assert.deepEqual(JSON.parse(posts[0]!), {
    type: 'TypeError', frames: [{ file: 'main.jsbundle', line: 1, col: 812 }, { file: 'main.jsbundle', line: 1, col: 40 }],
    appVersion: '1.0.3', update: null, model: 'iPhone15,2', os: 'ios', osVersion: '26.0', at: NOW.toISOString(),
  });
});

test('words in the name, the stack or a thrown string never leave either', async () => {
  assert.equal(buildReport(broken('x', TYPED), DEVICE, NOW)!.type, 'Error');
  // The message is not where a stack keeps it: nothing in that stack is read.
  const moved = broken('x');
  moved.message = TYPED;
  assert.deepEqual(crashFrames(moved), []);
  const named = new Error();
  named.stack = `Error\n    at ${TYPED} (${TYPED}:1:2)\n    at y (/Users/someone/diary.js:3:4)`;
  assert.deepEqual(crashFrames(named), []);
  const thrown = buildReport(TYPED, DEVICE, NOW)!;
  assert.deepEqual([thrown.type, thrown.frames], ['Error', []]);
  assert.equal(buildReport(new ChatError('timeout'), DEVICE, NOW)!.type, 'ChatError');
});

test('a teen, a child or a phone of unknown age sends nothing and keeps nothing', async () => {
  for (const age of ['teen', 'child', null] as const) {
    const { posts, kept, reporter, ready } = phone(age);
    await ready;
    await reporter.report(broken('x'), false);
    await reporter.report(broken('x', 'RangeError'), true);
    assert.deepEqual([posts.length, kept.size], [0, 0], String(age));
    // A report an adult's run left behind is thrown away, not sent.
    kept.set(PENDING_KEY, '{}');
    await reporter.setAge(age);
    assert.deepEqual([posts.length, kept.size], [0, 0], String(age));
  }
});

test('a fatal crash is kept, handed to the phone once, and sent once at the next start', async () => {
  const first = phone('adult');
  await first.ready;
  let handler: (e: unknown, f?: boolean) => void = () => {};
  const handed: unknown[] = [];
  const utils: ErrorUtilsLike = { getGlobalHandler: () => e => void handed.push(e), setGlobalHandler: h => { handler = h; } };
  first.reporter.install(utils);
  handler(broken('x'), true);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(handed.length, 1);
  assert.equal(first.posts.length, 0);
  const pending = first.kept.get(PENDING_KEY);
  assert.ok(pending);

  // The next start, offline: tried once, dropped, never again.
  const next = phone(null, true);
  next.kept.set(PENDING_KEY, pending);
  await next.reporter.setAge('adult');
  await next.reporter.setAge('adult');
  assert.equal(next.posts.length, 1);
  assert.equal(next.kept.size, 0);
});

test('one run sends the same crash once and never more than a handful', async () => {
  const { posts, reporter, ready } = phone('adult', true);
  await ready;
  await reporter.report(broken('x'), false);
  await reporter.report(broken('x'), false);
  assert.equal(posts.length, 1);
  for (let n = 0; n < 20; n++) await reporter.report(broken('x', 'TypeError', 1000 + n), false);
  assert.equal(posts.length, CRASHES_PER_RUN);
});
