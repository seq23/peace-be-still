// The device gate's own logic (scripts/device-gate/ui.ts, checks.ts, gate.ts, result.mjs), with no Simulator: a tap is
// made only where it reaches its target, a check's tries add up to pass only when the app never did the wrong thing,
// every check is in exactly one group, and a group that ran nothing or uploaded nothing fails the merged result.
// Pattern from keepmyproof tests/device-gate-harness.test.ts and tests/device-gate-groups.test.ts @ 50a866b.
// Run: app/node_modules/.bin/tsx --test scripts/device-gate/test/*.test.ts (ci.yml device-gate-harness).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join as pathJoin } from 'node:path';
import { tmpdir } from 'node:os';
import { clear, elements, find, keyboard, tabBar, Ui, type AxNode, type El } from '../ui';
import { allWords, checkShortsCutoff, CHECKS, heldToLog, joinAnswer, LARGEST_TEXT, largestTextPictures, networkReady, playFailed, psalmShelfStuck, LIVE_DOWN, PHONE_NET, replyKind, send, shortCardTitle, tr, visibleOnScreen, type Ctx } from '../checks';
import { AppFail, NetworkError, TestError, type Sim } from '../sim';
import { attempt, decide } from '../../../app/node_modules/@seq23/device-gate/src/gate';
// @ts-ignore plain JavaScript module
import { groupsOf, join, lines, passed } from '../../../app/node_modules/@seq23/device-gate/src/result.mjs';
const GROUPS = JSON.parse(readFileSync(pathJoin(import.meta.dirname, '..', 'groups.json'), 'utf8')) as Record<string, string[]>;
const G = groupsOf(GROUPS);
const settle = (a: { result: 'pass' | 'fail' | 'not-run'; why: string }, misses: string[]) =>
  attempt(() => { if (a.result === 'pass') return a.why; throw a.result === 'fail' ? new AppFail(a.why) : new TestError(a.why.replace(/^test error: /, '')); }, misses);

const root = pathJoin(import.meta.dirname, '..', '..', '..');
const f = (x: number, y: number, w: number, h: number) => ({ x, y, width: w, height: h });
const TABS = ['Today', 'Chat', 'Bible', 'Nights', 'More'];
// A phone 402 x 874 pt: the scroll area from y 62 to 790, the tab bar buttons at 800-840 beside it (AXe lists them
// outside the scroll area).
const phone = (kids: AxNode[], extra: AxNode[] = []): AxNode => ({ type: 'Application', AXLabel: 'Peace Be Still', frame: f(0, 0, 402, 874), children: [
  { type: 'ScrollArea', frame: f(0, 62, 402, 728), children: kids },
  ...TABS.map((t, i) => ({ type: 'Button', AXLabel: `${t}, tab, ${i + 1} of 5`, frame: f(i * 80, 800, 80, 40) })), ...extra] });

test('AXe\'s tree: words, ids, values, the scroll area each element lives in and the keyboard are read', () => {
  const els = elements(phone([{ type: 'Button', AXLabel: 'Continue', AXUniqueId: 'free-continue', frame: f(16, 300, 370, 48) },
    { type: 'TextField', AXLabel: 'Birth year', AXValue: '1986', frame: f(16, 400, 370, 48) }, { type: 'Button', AXLabel: 'gone', frame: f(0, 0, 0, 0) }],
  [{ type: 'Keyboard', frame: f(0, 539, 402, 335) }]));
  assert.equal(find(els, 'free-continue')?.text, 'Continue');
  assert.equal(find(els, { text: 'Birth year', type: /TextField/ })?.value, '1986');
  assert.equal(find(els, { text: 'Continue' })?.view?.y1, 62);
  assert.equal(keyboard(els)?.y1, 539);
  assert.equal(find(els, { text: 'gone' }), undefined);
  assert.equal(tabBar(els, TABS)?.y1, 796);
});

test('a target in plain view is tapped at its centre; a tab is tapped where it is', () => {
  const els = elements(phone([{ type: 'Button', AXLabel: 'Open declaration', frame: f(16, 300, 370, 48) }]));
  assert.deepEqual(clear(els, { text: 'Open declaration' }, TABS), { ok: true, x: 201, y: 324 });
  assert.deepEqual(clear(els, { text: /^Nights(,.*)?$/ }, TABS), { ok: true, x: 280, y: 820 });
});

test('a row under the tab bar, under the keyboard or off its scroll area is never tapped there', () => {
  const under = clear(elements(phone([{ type: 'Button', AXLabel: 'Restore Purchases', frame: f(16, 780, 370, 40) }])), { text: 'Restore Purchases' }, TABS);
  assert.equal(under.ok, false);
  const kb = clear(elements(phone([{ type: 'Button', AXLabel: 'Send', frame: f(300, 600, 80, 44) }], [{ type: 'Keyboard', frame: f(0, 539, 402, 335) }])), { text: 'Send' }, TABS);
  assert.equal(!kb.ok && kb.why, 'keyboard');
  const below = clear(elements(phone([{ type: 'Button', AXLabel: 'Delete it', frame: f(16, 950, 370, 44) }])), { text: 'Delete it' }, TABS);
  assert.equal(!below.ok && below.why, 'below');
  assert.equal(clear(elements(phone([])), { text: 'Delete it' }, TABS).ok, false);
  // A closed keyboard left just below the screen (its assistant bar at y 874 on an 874 pt phone) is no keyboard: the
  // link under the scroll area is scrolled to, never "under the keyboard" forever (gate run 46230785796).
  const gone = elements(phone([{ type: 'Link', AXLabel: 'Write it myself', frame: f(20, 907, 100, 44) }], [{ type: 'Group', AXUniqueId: 'SystemInputAssistantView', frame: f(0, 874, 402, 78) }]));
  assert.equal(keyboard(gone), null);
  const link = clear(gone, { text: 'Write it myself' }, TABS);
  assert.equal(!link.ok && link.why, 'below');
});

// A Ui that reads the given screens in turn (the last one again and again) and records where it taps; no Simulator.
function scripted(screens: AxNode[]) {
  const ui = new Ui({ udid: 'none' } as unknown as Sim, pathJoin(tmpdir(), 'pbs-gate-test'), () => {});
  const taps: string[] = [];
  let k = 0;
  ui.tree = () => elements(screens[Math.min(k++, screens.length - 1)]!);
  ui.tapPoint = (x, y) => { taps.push(`${x},${y}`); };
  Object.assign(ui, { settle: () => {}, swipe: () => {} });
  return { ui, taps };
}

test('a row read while its screen is still coming in (no scroll area yet) is waited for, never a not-run at once', () => {
  // Gate run 46233813842, member-never-sees-buy try 1: Settings was still sliding in, the read had no scroll area,
  // and the tap gave up with "missing, and no scroll area to move it".
  const sliding: AxNode = { type: 'Application', AXLabel: 'Peace Be Still', frame: f(0, 0, 402, 874), children: [{ type: 'Heading', AXLabel: 'More', frame: f(16, 74, 200, 40) }] };
  const settings = phone([{ type: 'Button', AXLabel: 'A paid plan', frame: f(16, 190, 370, 48) }]);
  const { ui, taps } = scripted([sliding, settings]);
  ui.tap({ text: /^A paid plan/ });
  assert.deepEqual(taps, ['201,214']);
  // A row that never comes on a screen with nothing to scroll still ends as the harness's own error, not a tap.
  assert.throws(() => scripted([sliding]).ui.tap({ text: /^A paid plan/ }), (e: unknown) => e instanceof TestError && /no scroll area/.test(e.message));
});

test('a paragraph taller than the screen is read from its first line to its last; one that never moves fails', () => {
  // Picture run 51647294870, board-look twice: at the largest text the privacy paragraph was taller than the 728 pt
  // scroll area, so show(), which wants the whole element on screen, gave up after ten scrolls.
  const tall = (y: number) => phone([{ type: 'StaticText', AXLabel: 'Kept on this phone', frame: f(16, y, 370, 900) }]);
  const phoneThatScrolls = (top: number) => {
    const s = scripted([tall(top)]); let y = top; const seen: number[] = [];
    s.ui.tree = () => elements(tall(y));
    Object.assign(s.ui, { swipe: (_: unknown, dy: number) => { y -= Math.round(dy); } });
    return { ui: s.ui, seen, at: () => y };
  };
  assert.throws(() => phoneThatScrolls(700).ui.show({ text: /^Kept on this phone/ }), (e: unknown) => e instanceof TestError && /could not be made clear/.test(e.message));
  const p = phoneThatScrolls(700);
  p.ui.readThrough({ text: /^Kept on this phone/ }, () => p.seen.push(p.at()), () => p.seen.push(p.at() + 900));
  assert.equal(p.seen.length, 2);
  for (const edge of p.seen) assert.ok(edge >= 61 && edge <= 791, `an end of the paragraph was pictured off screen, at y ${edge}`);
  const stuck = scripted([tall(700)]).ui; // its swipe moves nothing, so the last line never comes
  assert.throws(() => stuck.readThrough({ text: /^Kept on this phone/ }, () => {}, () => {}), (e: unknown) => e instanceof TestError && /last line could not be brought on screen/.test(e.message));
});

test('a screen still being drawn is waited for before it is judged; one that stays blank is never a pass', () => {
  // Gate run 46238955846, teen-no-own-night try 1: back from the "Open in" sheet the first read held only the app's name.
  const blank: AxNode = { type: 'Application', AXLabel: 'Peace Be Still', frame: f(0, 0, 402, 874), children: [] };
  const drawn = phone(['Nights', 'Made for you', 'Imagination Nights', 'Psalm Nights', 'Bible stories'].map((w, i) => ({ type: 'Button', AXLabel: w, frame: f(16, 100 + i * 70, 370, 48) })));
  const ctx = (ui: Ui) => ({ ui, log: () => {}, steps: 0, misses: [] }) as unknown as Ctx;
  const words = allWords(ctx(scripted([blank, blank, drawn]).ui));
  assert.ok(words.includes('Imagination Nights'), words.join(', '));
  Ui.blankMs = 1e9; // AXe's own blind-screen stop is tested by keepmyproof; here only the 20 s wait ends it
  const now = Date.now, start = now(); let fake = start; Date.now = () => (fake += 5_000);
  try { assert.throws(() => allWords(ctx(scripted([blank]).ui)), (e: unknown) => e instanceof TestError && /nothing to judge/.test(e.message)); }
  finally { Date.now = now; Ui.blankMs = 20_000; }
});

test('chat: a reply is its kind; the chat\'s "couldn\'t reach us" note is a reply too, never a 150 s wait', () => {
  const msg = (y: number): AxNode => ({ type: 'StaticText', AXLabel: 'TEST from the device gate', frame: f(60, y, 300, 40) });
  const was = elements(phone([msg(100)]));
  assert.equal(replyKind(was, was), null);
  assert.equal(replyKind(was, elements(phone([msg(100), { type: 'Group', AXUniqueId: 'reply-crisis', frame: f(16, 160, 370, 200) }]))), 'crisis');
  // Gate run 46249295273, chat-crisis-teen try 1: the note under the message, no reply-<kind> id.
  const note = elements(phone([msg(100), { type: 'StaticText', AXLabel: tr('en', 'chat.error.offline'), frame: f(16, 160, 370, 40) }]));
  assert.equal(replyKind(was, note), 'offline');
  // A note left from an earlier send is not this send's reply.
  assert.equal(replyKind(note, note), null);
  // The note for a server that gave nothing back: seen, never a pass, and still held to device.log.
  const none = elements(phone([msg(100), { type: 'StaticText', AXLabel: tr('en', 'chat.error.noAnswer'), frame: f(16, 160, 370, 40) }]));
  assert.equal(replyKind(was, none), 'noanswer');
  assert.ok(LIVE_DOWN.has('noanswer') && PHONE_NET.has('noanswer'));
});

test('chat: a send again presses Send on the words the app put back, types nothing, and fails when they are not there', () => {
  const words = 'TEST from the device gate, message 1';
  const run = (value: string) => {
    const did: string[] = [];
    const els = elements(phone([{ type: 'TextView', AXLabel: 'Message', AXValue: value, frame: f(16, 700, 300, 40) },
      { type: 'Button', AXLabel: tr('en', 'chat.send'), frame: f(320, 700, 70, 40) }]));
    const ui = { tree: () => els, type: () => did.push('type'), tap: () => did.push('tap'), log: () => {},
      waitFor: (f: (e: typeof els) => unknown, _ms: number, what: string) => what === 'the reply' ? ['answer', els] : f(els) ?? null };
    const c = { ui: ui as unknown as Ui, log: () => {}, steps: 0, misses: [] } as unknown as Ctx;
    return { did, go: () => send(c, words, true) };
  };
  const there = run(words);
  assert.equal(there.go().kind, 'answer');
  assert.deepEqual(there.did, ['tap']);
  for (const value of ['', 'TEST from the device', words + words]) {
    const gone = run(value);
    assert.throws(gone.go, /not back in the box/, JSON.stringify(value));
    assert.deepEqual(gone.did, []);
  }
});

test('the player\'s own "could not play" note: a streamed night that did not load is the network; the rest fail the app', () => {
  const player = (note?: string) => elements(phone([{ type: 'Button', AXLabel: 'Pause', frame: f(150, 400, 100, 60) }, ...(note ? [{ type: 'StaticText', AXLabel: tr('en', note), frame: f(16, 300, 370, 40) }] : [])]));
  assert.equal(playFailed(player()), null);
  // Gate run 46252127351, nights-audio try 1: TLS -1200 on the runner, the night streamed and never loaded.
  assert.throws(() => playFailed(player('listen.playFailedNetwork')), (e: unknown) => e instanceof TestError && /did not load/.test(e.message));
  assert.throws(() => playFailed(player('listen.playFailed')), (e: unknown) => e instanceof AppFail);
  assert.throws(() => playFailed(player('listen.audioNotReady')), (e: unknown) => e instanceof AppFail);
});

test('a Psalm Nights shelf with nothing to play: every night "Not ready yet" is the network (not-run); else the app fails', () => {
  const row = (title: string, ready: boolean, y: number): AxNode => ready
    ? { type: 'Button', AXLabel: `${title}, ›`, frame: f(16, y, 370, 60) }
    : { type: 'Group', frame: f(16, y, 370, 60), children: [{ type: 'StaticText', AXLabel: title, frame: f(37, y, 328, 23) }, { type: 'StaticText', AXLabel: 'Not ready yet', frame: f(37, y + 26, 328, 20) }] };
  const shelf = (rows: AxNode[]) => elements(phone(rows));
  // Run 46233813842 try 1: the KJV readings and every whispered night said "Not ready yet" (TLS -1200 on every host).
  const allOut = psalmShelfStuck(shelf([row('Psalm 1', false, 300), row('Psalm 23: The Lord Is My Shepherd', false, 400), row('Psalm 4: In Peace I Will Lie Down', false, 500)]));
  assert.ok(allOut instanceof TestError, allOut.message);
  // The list was read (one night plays) but only one: the app's fault, never hidden as the network.
  const one = psalmShelfStuck(shelf([row('Psalm 1', false, 300), row('Psalm 23: The Lord Is My Shepherd', true, 400), row('Psalm 4: In Peace I Will Lie Down', false, 500)]));
  assert.ok(one instanceof AppFail, one.message);
  assert.match(one.message, /has 1 whispered nights to play/);
  // The list failed (the app's own line) or is still loading on every night: the network, never the app's fail.
  const words = (label: string, y: number): AxNode => ({ type: 'StaticText', AXLabel: label, frame: { x: 0, y, width: 300, height: 20 } });
  assert.ok(psalmShelfStuck(shelf([words(tr('en', 'listen.listFailed'), 100), row('Psalm 23: The Lord Is My Shepherd', true, 300)])) instanceof TestError);
  const loading = (title: string, y: number): AxNode => ({ type: 'Group', frame: f(16, y, 370, 60), children: [{ type: 'StaticText', AXLabel: title, frame: f(37, y, 328, 23) }, words(tr('en', 'listen.loading'), y + 26)] });
  const still = psalmShelfStuck(shelf([loading('Psalm 23: The Lord Is My Shepherd', 300), loading('Psalm 4: In Peace I Will Lie Down', 400)]));
  assert.ok(still instanceof TestError, still.message);
  // No whispered night listed at all: the app's fault.
  assert.ok(psalmShelfStuck(shelf([row('Psalm 1', false, 300)])) instanceof AppFail);
});

test('tries: a pass is a pass only with no app failure before it; not-run is never a pass', () => {
  assert.equal(decide([{ result: 'pass', why: 'ok' }]).result, 'pass');
  assert.equal(decide([{ result: 'not-run', why: 'sim' }, { result: 'pass', why: 'ok' }]).result, 'pass');
  assert.equal(decide([{ result: 'fail', why: 'x' }, { result: 'pass', why: 'ok' }]).result, 'fail');
  assert.equal(decide([{ result: 'fail', why: 'x' }]).result, 'again');
  assert.equal(decide([{ result: 'fail', why: 'x' }, { result: 'fail', why: 'x' }]).result, 'fail');
  assert.equal(decide([{ result: 'not-run', why: 'a' }, { result: 'not-run', why: 'b' }, { result: 'not-run', why: 'c' }]).result, 'not-run');
});

test('kept misses: any one miss fails the try, every miss is named, and what stopped the check follows them', () => {
  const pass = { result: 'pass' as const, why: 'all seen' };
  assert.deepEqual(settle(pass, []), pass);
  assert.deepEqual(settle({ result: 'not-run', why: 'test error: sim' }, []), { result: 'not-run', why: 'test error: sim' });
  assert.deepEqual(settle(pass, ['no tab']), { result: 'fail', why: '1 miss: no tab' });
  const two = settle(pass, ['Settings has no "Chat memory"', 'Settings has no "Birth year"']);
  assert.equal(two.result, 'fail');
  assert.match(two.why, /^2 misses: Settings has no "Chat memory" · Settings has no "Birth year"$/);
  assert.deepEqual(settle({ result: 'not-run', why: 'test error: tap missed' }, ['no 988 line']), { result: 'fail', why: '1 miss: no 988 line; then test error: tap missed' });
  assert.equal(settle({ result: 'fail', why: 'wrong screen' }, ['a', 'b']).why, '2 misses: a · b; then wrong screen');
});

test('every check is in exactly one group, has code, a build and a step floor; the workflow runs every group', () => {
  const groups = Object.entries(GROUPS).filter(([g]) => !g.startsWith('_')) as [string, string[]][];
  const seen = groups.flatMap(([, l]) => l);
  assert.deepEqual([...seen].sort(), Object.keys(CHECKS).sort());
  assert.equal(new Set(seen).size, seen.length);
  assert.ok(groups.length <= 5, 'the free plan runs 5 macOS jobs at once');
  for (const [n, c] of Object.entries(CHECKS)) { assert.ok(['store', 'gate'].includes(c.build), n); assert.ok(c.minSteps >= 8, n); }
  const wf = readFileSync(pathJoin(root, '.github/workflows/device-gate.yml'), 'utf8');
  assert.match(wf, /seq23\/device-gate\/\.github\/workflows\/gate\.yml@[0-9a-f]{40}/);
  assert.match(wf, /# v1\.1\.0/);
  assert.match(wf, /encrypt-artifacts: true/);
});

// Her ruling 10 Dec 2026: the gate runs when the app changes (a pull request or a merge to main touching it) and by
// hand, never on a timer over unchanged code; each trigger's paths must cover every build path, or an app change goes unproven.
test('the device gate runs on app changes and by hand, never on a timer', () => {
  const wf = readFileSync(pathJoin(root, '.github/workflows/device-gate.yml'), 'utf8');
  const on = wf.slice(wf.indexOf('\non:'), wf.search(/\n(permissions|concurrency|jobs):/));
  assert.doesNotMatch(on, /^\s*schedule:/m, 'no daily run of unchanged code');
  assert.match(on, /^  workflow_dispatch:/m, 'a manual run before each store build');
  const pathsOf = (trigger: string) => {
    const block = on.split(new RegExp(`^  ${trigger}:\\n`, 'm'))[1]?.split(/^  \S/m)[0] ?? '';
    return { block, paths: [...block.matchAll(/^\s+- '([^']+)'/gm)].map(m => m[1]!) };
  };
  const buildPaths = wf.match(/^\s+build-paths: (.+)$/m)![1]!.split(/\s+/);
  const covers = (paths: string[], p: string) => paths.includes(p) || paths.includes(`${p}/**`);
  for (const trigger of ['pull_request', 'push']) {
    const { paths } = pathsOf(trigger);
    for (const p of [...buildPaths, 'scripts/device-gate', '.github/workflows/device-gate.yml'])
      assert.ok(covers(paths, p), `${trigger} paths miss ${p}`);
  }
  assert.match(pathsOf('push').block, /branches: \[main, 'device-gate\/mutate\*\*'\]/);
});

test('every mutation names a real check and a build, and every check has a mutation', () => {
  const dir = pathJoin(root, 'scripts/device-gate/mutations');
  const names = readdirSync(dir).filter(n => n.endsWith('.patch'));
  const covered = new Set<string>();
  for (const n of names) {
    const p = readFileSync(pathJoin(dir, n), 'utf8');
    const check = p.match(/^# check: (.+)$/m)?.[1], build = p.match(/^# build: (store|gate)$/m)?.[1];
    assert.ok(check && CHECKS[check], `${n}: # check: names no check`);
    assert.equal(build, CHECKS[check!]!.build, `${n}: # build: must be the check's own build`);
    assert.match(p, /^# breaks: .{10,}$/m, `${n}: # breaks: says what it breaks`);
    covered.add(check!);
  }
  assert.deepEqual([...covered].sort(), Object.keys(CHECKS).sort());
});

const tsv = (rows: [string, string][]) => rows.map(([c, v]) => `${c}\t${v}\tevidence`).join('\n') + '\n';
const groups = Object.entries(GROUPS).filter(([g]) => !g.startsWith('_')) as [string, string[]][];
const allPass = Object.fromEntries(groups.map(([g, l]) => [g, tsv(l.map(c => [c, 'pass']))]));
const files = (skip?: string) => Object.fromEntries(groups.map(([g]) => [g, g === skip ? null : g]));

test('five passing groups pass; a group that uploaded nothing, an empty file or a not-run check fails', () => {
  assert.equal(passed(join(G, files(), (g: string) => allPass[g]!), files()), true);
  assert.equal(passed(join(G, files('C'), (g: string) => allPass[g]!), files('C')), false);
  assert.equal(passed(join(G, files(), (g: string) => g === 'B' ? '' : allPass[g]!), files()), false);
  const one = groups[0]!;
  const notRun = (g: string) => g === one[0] ? tsv(one[1].map((c, i) => [c, i ? 'pass' : 'not-run'])) : allPass[g]!;
  assert.equal(passed(join(G, files(), notRun), files()), false);
  assert.equal(passed(join(G, {}, () => ''), {}), false, 'nothing judged is never a pass');
  // One group's job shows only its own checks.
  const solo = { A: 'A' }; assert.ok(lines(join(G, solo, (g: string) => allPass[g]!), solo).every((l: string) => (G.A as string[]).some(c => l.includes(c))));
});


test('the words a check looks for come from the app\'s copy, filled in as the app fills them', () => {
  assert.equal(tr('en', 'journeys.start', { name: 'Morning Word' }), 'Start Morning Word');
  assert.equal(tr('en', 'chat.left', { count: 0, limit: 5 }), '0 of 5 messages left today');
  assert.equal(tr('ko', 'tabs.nights'), '밤');
  assert.throws(() => tr('en', 'no.such.key'));
});

// Gate run 46254785239, member-never-sees-buy try 1 (device.log line 5541, cut): the runner's TLS failed on /api/token.
const TLS_LINE = '2026-11-29 11:31:48.078 E  PeaceBeStill[8147:b33c] [com.apple.CFNetwork:Default] Task <993F74E4>.<1> finished with error [-1200] Error Domain=NSURLErrorDomain Code=-1200 "A TLS error caused the secure connection to fail."';
test('a not-run that blames the network stands only when device.log holds a network error from the app', () => {
  const net = { result: 'not-run' as const, why: 'test error: Join said "We couldn’t complete the purchase." (the phone\'s network)', network: true };
  assert.equal(heldToLog(net, `noise\n${TLS_LINE}\nmore`).result, 'not-run');
  // The network was fine: the app failed, and a passing retry may not clear it.
  const fine = heldToLog(net, 'PeaceBeStill[8147:b33c] [com.apple.CFNetwork:Default] Task <1> finished successfully');
  assert.equal(fine.result, 'fail'); assert.match(fine.why, /no network error from the app/);
  assert.equal(decide([fine, { result: 'pass', why: 'ok' }]).result, 'fail');
  // Another process's error is not the app's.
  assert.equal(heldToLog(net, TLS_LINE.replace('PeaceBeStill[8147:b33c]', 'mediaserverd[51:a1]')).result, 'fail');
  // No log is unknown: still a not-run, and it says so.
  const none = heldToLog(net, null); assert.equal(none.result, 'not-run'); assert.match(none.why, /device\.log missing/);
  // Only network not-runs are held: an AXe timeout or a pass is left as it was.
  const axe = { result: 'not-run' as const, why: 'test error: spawnSync axe ETIMEDOUT' };
  assert.deepEqual(heldToLog(axe, ''), axe);
  assert.deepEqual(heldToLog({ result: 'pass', why: 'ok', network: true }, ''), { result: 'pass', why: 'ok', network: true });
});

test('Join answered by the app\'s own "could not complete" note is the network, not a missing dialog', () => {
  const screen = (...texts: string[]) => elements(phone([{ type: 'Button', AXLabel: 'Join for $39.99 a year', frame: f(16, 700, 370, 50) },
    ...texts.map((x, k) => ({ type: 'StaticText', AXLabel: x, frame: f(16, 300 + k * 40, 370, 40) }))]));
  assert.equal(joinAnswer(screen()), null);
  assert.equal(joinAnswer(screen(tr('en', 'paid.failed'))), 'failed');
  assert.equal(joinAnswer(screen('Test Store Purchase')), 'dialog');
  assert.equal(joinAnswer(screen('Wrong API Key')), 'wrong');
  // The other network readings are held to device.log too.
  assert.throws(() => playFailed(elements(phone([{ type: 'StaticText', AXLabel: tr('en', 'listen.playFailedNetwork'), frame: f(16, 300, 370, 40) }]))), (e: unknown) => e instanceof NetworkError);
});

// Gate run 46259503516, member-never-sees-buy: the phone's trust service stalled ~3 minutes (-1200 on every host), and
// a fixed minute between tries met it on all 3 tries.
test('a try starts only once the phone reaches the app\'s servers; a network that never answers is a not-run, never run on', () => {
  let t = 0; const logs: string[] = [];
  const clock = { now: () => t, wait: (ms: number) => { t += ms; } };
  // Dead for 3 minutes, then back: the try waits for it and starts.
  const back = (ok: boolean) => ({ ok, out: ok ? 'https://api.revenuecat.com/v1/ 404' : 'https://api.revenuecat.com/v1/ error NSURLErrorDomain -1200 A TLS error' });
  let calls = 0;
  networkReady(() => back(t >= 180_000 || (calls++, false)), m => logs.push(m), clock);
  assert.ok(t >= 180_000 && t < 300_000, `waited ${t} ms`);
  assert.match(logs.at(-1)!, /reaches the app's servers again after 180 s/);
  // Never back: a TestError (not-run) naming what the probe saw, after the bound, not before.
  t = 0;
  assert.throws(() => networkReady(() => back(false), () => {}, clock), (e: unknown) => e instanceof TestError && !(e instanceof NetworkError)
    && /could not reach the app's servers for 30\d s/.test((e as Error).message) && /-1200/.test((e as Error).message));
  assert.ok(t >= 300_000);
  // Reachable at once: one probe, no wait.
  t = 0; let n = 0; networkReady(() => (n++, back(true)), () => {}, clock); assert.equal(n, 1); assert.equal(t, 0);
});

test('an AXe action that hung is made once more; a second hang or any other failure is the try\'s not-run', () => {
  const ui = new Ui({ udid: 'x' } as Sim, pathJoin(tmpdir(), 'axe-hang'), () => {});
  const answers: { status: number; out: string; err: string; timedOut: boolean }[] = [];
  let calls = 0;
  (ui as unknown as { axe: () => unknown }).axe = () => (calls++, answers.shift());
  const act = (w: string) => (ui as unknown as { act: (w: string, a: string[]) => void }).act(w, []);
  answers.push({ status: 143, out: '', err: 'spawnSync axe ETIMEDOUT', timedOut: true }, { status: 0, out: '', err: '', timedOut: false });
  act('erase'); assert.equal(calls, 2);
  calls = 0; answers.push({ status: 143, out: '', err: 'ETIMEDOUT', timedOut: true }, { status: 143, out: '', err: 'ETIMEDOUT', timedOut: true });
  assert.throws(() => act('erase'), /erase failed \(143, AXe hung twice\)/); assert.equal(calls, 2);
  // A failure that is not a hang is never made again (a tap that ran and failed must not be tapped twice).
  calls = 0; answers.push({ status: 1, out: '', err: 'no such element', timedOut: false });
  assert.throws(() => act('tap'), /tap failed \(1\)/); assert.equal(calls, 1);
});

test('Today in the small hours: the morning-word check opens "Show everything" before it looks for the declaration', () => {
  // Gate run 46333302893 ran at 02:49 UTC: Today showed only "Go back to sleep", and the check failed the app twice.
  const src = readFileSync(pathJoin(root, 'scripts/device-gate/checks.ts'), 'utf8');
  const body = src.slice(src.indexOf("'first-open-morning-word'"), src.indexOf("'settings': {"));
  const night = body.search(/^\s*past3am\(c\);/m), look = body.indexOf("t('today.declaration.label')");
  assert.ok(night > 0 && look > night, 'past3am(c) runs before the declaration is looked for');
});

test('Settings is judged once its list is drawn, not on the first read after the title', () => {
  const src = readFileSync(pathJoin(root, 'scripts/device-gate/checks.ts'), 'utf8');
  const body = src.slice(src.indexOf("'settings': {"), src.indexOf("'korean': {"));
  const wait = body.search(/^\s*c\.ui\.waitFor\(els => els\.some\(e => e\.text === t\('settings\.language'\)/m), read = body.indexOf('const words = allWords(c);');
  assert.ok(wait > 0 && read > wait, 'the Settings list is waited for before its words are read');
});

test('story-shorts: checkShortsCutoff enforces 3-free + at most Today rotating free, and visibleOnScreen ignores off-screen FlatList slides', () => {
  const card = (id: string, title: string, locked: boolean, x: number): AxNode => ({
    type: 'Button',
    AXUniqueId: `story-short-card-${id}`,
    AXLabel: `${title}, 55s${locked ? ', Members' : ''}`,
    frame: f(x, 300, 124, 220),
  });
  // 3 free + 2 locked -> pass
  const ok = checkShortsCutoff(elements(phone([
    card('s1', 'Peace, Be Still', false, 16),
    card('s2', 'Stand Still', false, 152),
    card('s3', 'Lions Den', false, 288),
    card('s4', 'Jonah', true, 424),
    card('s5', 'David', true, 560),
  ])), 'Members', 3);
  assert.equal(ok.freeCount, 3);
  assert.equal(ok.lockedCount, 2);
  // 3 free + Today rotating unlocked at index 3 + index 4 locked -> pass
  const rotating = checkShortsCutoff(elements(phone([
    card('s1', 'Peace, Be Still', false, 16),
    card('s2', 'Stand Still', false, 152),
    card('s3', 'Lions Den', false, 288),
    card('s4', 'Jonah', false, 424),
    card('s5', 'David', true, 560),
  ])), 'Members', 3);
  assert.equal(rotating.freeCount, 4);
  assert.equal(rotating.lockedCount, 1);
  // Mutation: cutoff disabled (all unlocked) -> AppFail
  assert.throws(() => checkShortsCutoff(elements(phone([
    card('s1', 'Peace, Be Still', false, 16),
    card('s2', 'Stand Still', false, 152),
    card('s3', 'Lions Den', false, 288),
    card('s4', 'Jonah', false, 424),
    card('s5', 'David', false, 560),
  ])), 'Members', 3), (e: unknown) => e instanceof AppFail && /cutoff broken/.test(e.message));
  // Too few free shorts (index 2 locked) -> AppFail
  assert.throws(() => checkShortsCutoff(elements(phone([
    card('s1', 'Peace, Be Still', false, 16),
    card('s2', 'Stand Still', false, 152),
    card('s3', 'Lions Den', true, 288),
    card('s4', 'Jonah', true, 424),
  ])), 'Members', 3), (e: unknown) => e instanceof AppFail && /must be free/.test(e.message));
  // Off-screen FlatList locked slide (y=2622) is ignored while on slide 0 (y=0..874)
  const feed = elements(phone([
    { type: 'Button', AXUniqueId: 'shorts-close', AXLabel: 'Close', frame: f(18, 60, 70, 44) },
    { type: 'StaticText', AXLabel: 'Watch every Story Short', frame: f(20, 2900, 360, 40) },
    { type: 'Button', AXUniqueId: 'shorts-close', AXLabel: 'Close', frame: f(18, 2682, 70, 44) },
  ]));
  assert.equal(visibleOnScreen(feed, { text: 'Watch every Story Short' }), undefined);
  assert.equal(visibleOnScreen(feed, 'shorts-close')?.box.y1, 60);
  assert.equal(shortCardTitle('Peace, Be Still, 55s'), 'Peace, Be Still');
  assert.equal(shortCardTitle('Jonah Ran, and God Called Again, 52s, Members'), 'Jonah Ran, and God Called Again');
  // Small hours guard: story-shorts opens "Show everything" before looking for cards
  const src = readFileSync(pathJoin(root, 'scripts/device-gate/checks.ts'), 'utf8');
  const body = src.slice(src.indexOf("'story-shorts': {"));
  const night = body.search(/^\s*past3am\(c\);/m), cardsWait = body.indexOf('story-short-card-');
  assert.ok(night > 0 && cardsWait > night, 'past3am(c) runs before Story Shorts cards are looked for');
});

test('typing over a box that holds a long message erases it in pieces of 100 keys or fewer (AXe takes no more)', () => {
  const box = (value: string) => phone([{ type: 'TextView', AXLabel: 'Message', AXValue: value, frame: f(16, 300, 370, 120) }]);
  const { ui } = scripted([box('x'.repeat(250))]);
  let held = 'x'.repeat(250);
  ui.tree = () => elements(box(held));
  const erased: number[] = [];
  Object.assign(ui, { act: (_what: string, args: string[]) => {
    if (args[0] === 'key-sequence') { const n = args[2]!.split(',').length; erased.push(n); held = held.slice(0, Math.max(0, held.length - n)); }
    if (args[0] === 'type') held += args[1];
  } });
  ui.type({ text: 'Message', type: /Text(Field|View|Area)/ }, 'hello');
  assert.deepEqual(erased, [100, 100, 60]);
  assert.equal(held, 'hello');
});

test('the largest text size: Today and Chat are pictured, a picture not written is never a pass, and the size is put back', () => {
  const run = (write: boolean) => {
    const did: string[] = [], el = { type: 'Button', text: 'Today' };
    const sim = { udid: 'U', simctl: (a: string[]) => did.push(a.slice(2).join(' ')), terminate: () => did.push('terminate'), launch: () => did.push('launch'),
      screenshot: (file: string) => { did.push('picture'); if (write) writeFileSync(file, 'png'); } };
    const ui = { tree: () => [], waitFor: () => el, tap: () => did.push('tap') };
    const c = { sim, ui, work: mkdtempSync(pathJoin(tmpdir(), 'gate-text-')), log: () => {}, steps: 0, misses: [] } as unknown as Ctx;
    let error: unknown = null;
    try { largestTextPictures(c); } catch (e) { error = e; }
    return { did, error };
  };
  const ok = run(true);
  assert.equal(ok.error, null);
  assert.deepEqual(ok.did, [`content_size ${LARGEST_TEXT}`, 'terminate', 'launch', 'picture', 'tap', 'picture', 'content_size large']);
  const none = run(false);
  assert.ok(none.error instanceof TestError && /no picture of today/.test(none.error.message), String(none.error));
  assert.equal(none.did.at(-1), 'content_size large', 'the size is put back after a failure');
});
