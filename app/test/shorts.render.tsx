// The Story Short player: the whole picture with nothing over it, the stop before the video's end card, and what a
// person sees while a film loads or when it cannot play.
import React from 'react';
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { create, act, ReactTestRenderer, type ReactTestInstance } from 'react-test-renderer';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const quiet = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).includes('react-test-renderer is deprecated')) quiet(...args); };
const store = new Map<string, string>();
(globalThis as any).__pbsStorage = { getItem: async (k: string) => store.get(k) ?? null, setItem: async (k: string, v: string) => { store.set(k, v); }, removeItem: async (k: string) => { store.delete(k); } };
(globalThis as any).__pbsRouter = { push() {}, replace() {}, navigate() {}, back() {}, canGoBack: () => false };
(globalThis as any).__pbsPlatform = 'ios';
(globalThis as any).fetch = async () => new Response('{}', { status: 500 });
const players: any[] = [];
(globalThis as any).__pbsPlayers = players;
const { SettingsProvider, useSettings } = require('../src/settings');
const { PurchasesProvider } = require('../src/purchases/provider');
const Shorts = require('../app/shorts/[id]').default;
const en = require('../src/i18n/en.json');

const tick = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
const all = (tree: ReactTestRenderer, type: string) => tree.root.findAll(n => (n.type as unknown) === type);
const byId = (tree: ReactTestRenderer, id: string) => tree.root.findAll(n => typeof n.type === 'string' && n.props.testID === id);
const one = (tree: ReactTestRenderer, id: string) => { const found = byId(tree, id); assert.equal(found.length, 1, id); return found[0]; };
const flat = (style: any): Record<string, any> => Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : style || {};
const words = (node: ReactTestInstance | ReactTestRenderer) => ('root' in node ? node.root : node).findAll(n => (n.type as unknown) === 'Text')
  .flatMap(n => n.children.filter((c): c is string => typeof c === 'string')).join(' | ').replace(/\u00a0/g, ' ');

const ITEM = { id: 'short-0', storyId: 'story-0', posterId: 'short-0', title: 'Peace, Be Still', passageRef: 'Mark 4:39', translation: 'KJV', durationS: 52, lang: 'en' };

/** One slide of the feed, as the list draws it, on a 320 by 568 phone's measured area. */
async function slide(extra: object = {}, options?: Parameters<typeof create>[1]) {
  store.set('peace-be-still-settings', JSON.stringify({ door: 'faith', age: 'adult', ageSetAt: 0, voice: 'church', language: 'en', journey: 'hush-harbor' }));
  store.set('peace-be-still-story-shorts-manifest', JSON.stringify({ at: Date.now(), manifest: { version: 1, items: [{ ...ITEM, ...extra }] } }));
  (globalThis as any).__pbsFocused = true;
  const Ready = () => (useSettings().ready ? <PurchasesProvider><Shorts /></PurchasesProvider> : null);
  let feed!: ReactTestRenderer;
  await act(async () => { feed = create(<SettingsProvider><Ready /></SettingsProvider>); });
  await tick();
  const list = all(feed, 'FlatList')[0];
  assert.ok(list, 'the feed');
  const item = list.props.data[0];
  const draw = () => <SettingsProvider><PurchasesProvider>{list.props.renderItem({ item, index: 0 })}</PurchasesProvider></SettingsProvider>;
  players.length = 0;
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(draw(), options); });
  await tick();
  assert.equal(players.length, 1, 'one player for the slide on screen');
  const player = players[0];
  return {
    tree, player,
    redraw: () => act(async () => tree.update(draw())),
    measure: (width: number, height: number) => act(async () => one(tree, 'short-area-short-0').props.onLayout({ nativeEvent: { layout: { width, height } } })),
    at: async (currentTime: number) => { await act(async () => { player.emit('timeUpdate', { currentTime }); }); await tick(); },
    end: () => act(async () => { player.emit('playToEnd'); }),
    still: () => flat(one(tree, 'short-still').props.style).opacity,
    toggle: () => one(tree, 'short-toggle-short-0'),
    press: (id: string) => act(async () => one(tree, id).props.onPress()),
    done: async () => { await act(async () => tree.unmount()); await act(async () => feed.unmount()); },
  };
}

test('the whole video is fitted to the space the bars leave, and nothing is drawn over it', async () => {
  const s = await slide();
  try {
    for (const [width, height] of [[320, 420], [390, 640], [412, 700], [600, 800], [320, 300]]) {
      await s.measure(width, height);
      const box = flat(one(s.tree, 'short-video-short-0').props.style);
      assert.ok(box.width <= width && box.height <= height + 0.01, `${width}x${height}: ${box.width}x${box.height}`);
      assert.ok(Math.abs(box.width / box.height - 9 / 16) < 0.001, `the video's own shape at ${width}x${height}`);
      assert.ok(box.width === width || Math.abs(box.height - height) < 0.01, 'as large as it fits');
    }
    assert.equal(one(s.tree, 'short-video-short-0').findAll(n => ['Text', 'Pressable'].includes(n.type as any)).length, 0, 'no words or buttons on the picture');
    assert.equal(all(s.tree, 'ExpoVideoView')[0].props.contentFit, 'contain', 'never cropped');
    // Close, Mute and Read full story are in bars of their own, outside the space the picture has.
    const area = one(s.tree, 'short-area-short-0');
    assert.deepEqual(area.findAll(n => (n.type as unknown) === 'Pressable').map(n => n.props.testID), ['short-toggle-short-0']);
    for (const node of [one(s.tree, 'shorts-close'), one(s.tree, 'shorts-mute')]) assert.notEqual(flat(node.parent!.props.style).position, 'absolute');
    assert.ok(words(s.tree).includes(en['shorts.readFull']));
  } finally { await s.done(); }
});

test('the app writes no title or verse the video already shows; a screen reader still hears them', async () => {
  const s = await slide();
  try {
    assert.ok(!words(s.tree).includes('Peace, Be Still') && !words(s.tree).includes('Mark 4:39'), words(s.tree));
    assert.equal(s.toggle().props.accessibilityLabel, `${en['shorts.pause']}, Peace, Be Still, Mark 4:39 · KJV`);
  } finally { await s.done(); }
});

test('a video the data says has no words of its own keeps the app title and reference, below the picture', async () => {
  const s = await slide({ wordsInVideo: false });
  try {
    assert.ok(words(s.tree).includes('Peace, Be Still') && words(s.tree).includes('Mark 4:39 · KJV'), words(s.tree));
    assert.ok(!words(one(s.tree, 'short-area-short-0')).includes('Peace, Be Still'));
  } finally { await s.done(); }
});

test('the picture is held before the end card while the reading finishes, then Replay plays it again', async () => {
  (globalThis as any).__pbsStill = async (time: number) => [{ frameAt: time }];
  const s = await slide();
  try {
    assert.equal(s.player.loop, false, 'the video stops at its end');
    assert.ok(s.player.timeUpdateEventInterval > 0 && s.player.timeUpdateEventInterval <= 0.25, 'the player says where it is');
    s.player.duration = 52;
    await s.at(0.1);
    assert.deepEqual(s.player.calls.filter((c: string) => c.startsWith('still@')), ['still@47'], 'the still is made at the start');
    assert.deepEqual(one(s.tree, 'short-still').props.source, { frameAt: 47 });
    assert.equal(s.still(), 0);
    await s.at(46.9);
    assert.equal(s.still(), 0);
    await s.at(47);
    assert.equal(s.still(), 1, 'held a full second before the card at 48');
    assert.equal(s.player.calls.filter((c: string) => c === 'pause').length, 0, 'the reading plays on');

    // Pause, mute, leaving the screen and coming back, during the held picture.
    await s.press('short-toggle-short-0');
    assert.equal(s.player.calls.at(-1), 'pause');
    assert.equal(s.still(), 1);
    assert.ok(s.toggle().props.accessibilityLabel.startsWith(en['shorts.play']));
    await s.press('short-toggle-short-0');
    assert.equal(s.player.calls.at(-1), 'play');
    await s.press('shorts-mute');
    (globalThis as any).__pbsFocused = false;
    await s.redraw();
    assert.equal(s.player.calls.at(-1), 'pause', 'no sound from behind the story page');
    assert.equal(s.still(), 1);
    (globalThis as any).__pbsFocused = true;
    await s.redraw();
    assert.equal(s.player.calls.at(-1), 'play');
    assert.equal(s.still(), 1);

    await s.at(52);
    await s.end();
    assert.equal(s.still(), 1);
    assert.ok(s.toggle().props.accessibilityLabel.startsWith(en['shorts.replay']), s.toggle().props.accessibilityLabel);
    assert.ok(words(s.tree).includes(en['shorts.replay']) && words(s.tree).includes(en['shorts.readFull']));

    await s.press('short-toggle-short-0');
    assert.deepEqual(s.player.calls.slice(-2), ['replay', 'play']);
    assert.ok(!words(s.tree).includes(en['shorts.replay']));
    await s.at(0);
    assert.equal(s.still(), 1, 'the end card is still on the video surface until the first frames are drawn');
    await s.at(0.3);
    assert.equal(s.still(), 0);
    // A second time round, and a seek back from the held picture.
    await s.at(48);
    assert.equal(s.still(), 1);
    await s.at(20);
    assert.equal(s.still(), 0);
  } finally { delete (globalThis as any).__pbsStill; await s.done(); }
});

test('if the still cannot be made, the story art is held instead; a clip too short to be one of these plays whole', async () => {
  const s = await slide();
  try {
    s.player.duration = 52;
    await s.at(0.1);
    await s.at(47.05);
    assert.equal(s.still(), 1);
    assert.match(one(s.tree, 'short-still').props.source.uri, /story-art\/short-0\.webp/);
    s.player.duration = 8;
    await s.at(7.9);
    assert.equal(s.still(), 0);
  } finally { await s.done(); }
});

const announced: string[] = [];
(globalThis as any).__pbsAnnounced = announced;

type Waits = { armed: () => number; elapse: () => Promise<void>; holding: () => number; release: () => Promise<void> };

/** The 20 second wait for a film to start, and the 1 second "Try again" shows it loading, held so a test can let
 *  each run out. */
async function withWaits(run: (waits: Waits) => Promise<void>) {
  const real = { set: globalThis.setTimeout, clear: globalThis.clearTimeout };
  const held = new Map<unknown, { fn: () => void; ms: number }>();
  globalThis.setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) => {
    if (ms !== 20_000 && ms !== 1_000) return (real.set as any)(fn, ms, ...rest);
    const id = {};
    held.set(id, { fn, ms });
    return id;
  }) as any;
  globalThis.clearTimeout = ((id: any) => { if (!held.delete(id)) real.clear(id); }) as any;
  const waiting = (ms: number) => [...held].filter(([, wait]) => wait.ms === ms);
  const fire = (ms: number) => act(async () => { for (const [id, { fn }] of waiting(ms)) { held.delete(id); fn(); } });
  try {
    await run({
      armed: () => waiting(20_000).length,
      elapse: () => fire(20_000),
      holding: () => waiting(1_000).length,
      release: () => fire(1_000),
    });
  } finally { globalThis.setTimeout = real.set; globalThis.clearTimeout = real.clear; }
}

type Slide = Awaited<ReturnType<typeof slide>>;
const says = (s: Slide) => words(s.tree).includes(en['shorts.cantPlay']);
const covered = (s: Slide) => byId(s.tree, 'short-cover').length === 1;
const status = (player: any, value: string) => act(async () => { player.emit('statusChange', { status: value }); });
const retry = (s: Slide) => act(async () => s.tree.root
  .find(n => (n.type as unknown) === 'Pressable' && n.props.accessibilityLabel === en['listen.retry']).props.onPress());

function assertCantPlay(s: Slide) {
  assert.ok(says(s), words(s.tree));
  const message = s.tree.root.find(n => (n.type as unknown) === 'Text' && n.children.includes(en['shorts.cantPlay']));
  assert.equal(message.props.accessibilityRole, 'alert');
  assert.equal(message.props.accessibilityLiveRegion, 'polite');
  assert.ok(words(s.tree).includes(en['listen.retry']) && words(s.tree).includes(en['shorts.readFull']) && words(s.tree).includes(en['shorts.close']));
  assert.equal(byId(s.tree, 'shorts-mute').length, 0, 'nothing to mute');
  assert.equal(byId(s.tree, 'short-toggle-short-0').length, 0, 'nothing to pause');
  assert.ok(covered(s), "over the story's own picture");
  assert.match(one(s.tree, 'short-cover').props.source.uri, /story-art\/short-0\.webp/);
}

test("a film the player cannot play says so over the story's picture, and Try again loads it afresh", () => withWaits(async waits => {
  announced.length = 0;
  const s = await slide();
  try {
    assert.ok(!says(s));
    await status(s.player, 'error');
    assertCantPlay(s);
    assert.deepEqual(announced, [en['shorts.cantPlay']], 'read out on iOS');
    await retry(s);
    assert.equal(players.length, 2, 'a new player');
    assert.ok(players[1].calls.includes('play'));
    assert.ok(!says(s) && covered(s));
    assert.equal(byId(s.tree, 'shorts-mute').length, 1);
    assert.equal(waits.armed(), 1, 'the new try is waited for too');
    await waits.release();
    await status(players[1], 'error');
    assertCantPlay(s);
  } finally { await s.done(); }
}));

test('Try again shows the film loading before the message can come back, even when it fails at once', () => withWaits(async waits => {
  announced.length = 0;
  const s = await slide();
  try {
    await status(s.player, 'error');
    assert.equal(byId(s.tree, 'short-loading').length, 0);
    await retry(s);
    await status(players[1], 'error');
    assert.ok(!says(s), 'the press is seen to do something');
    assert.equal(byId(s.tree, 'short-loading').length, 1);
    assert.ok(covered(s), "the story's picture, not the broken player");
    assert.equal(waits.holding(), 1);
    await waits.release();
    assertCantPlay(s);
    assert.equal(byId(s.tree, 'short-loading').length, 0);
    assert.deepEqual(announced, [en['shorts.cantPlay'], en['shorts.cantPlay']], 'read out again');
  } finally { await s.done(); }
}));

test('a player that already failed before the screen could listen still says so', async () => {
  (globalThis as any).__pbsPlayerStatus = 'error';
  try {
    const s = await slide();
    try { assertCantPlay(s); } finally { await s.done(); }
  } finally { delete (globalThis as any).__pbsPlayerStatus; }
});

test('a film that has not started after 20 seconds says so, and the message goes when it starts after all', () => withWaits(async waits => {
  const s = await slide();
  try {
    assert.equal(waits.armed(), 1);
    assert.ok(!says(s), 'not before the wait is over');
    await waits.elapse();
    assertCantPlay(s);
    await status(s.player, 'readyToPlay');
    assert.ok(!says(s), 'late, but it started');
    assert.equal(byId(s.tree, 'shorts-mute').length, 1);
  } finally { await s.done(); }
}));

test('a film whose picture starts moving late takes the message away too', () => withWaits(async waits => {
  const s = await slide();
  try {
    await waits.elapse();
    await s.at(0);
    assert.ok(says(s), 'a clock still at nought is not a start');
    await s.at(0.2);
    assert.ok(!says(s) && !covered(s));
  } finally { await s.done(); }
}));

test('a film that started, or that the person paused or left, is never called broken', () => withWaits(async waits => {
  const s = await slide();
  try {
    await s.press('short-toggle-short-0');
    assert.equal(waits.armed(), 0, 'paused while loading');
    await s.press('short-toggle-short-0');
    assert.equal(waits.armed(), 1);
    (globalThis as any).__pbsFocused = false;
    await s.redraw();
    assert.equal(waits.armed(), 0, 'behind the story page');
    (globalThis as any).__pbsFocused = true;
    await s.redraw();
    assert.equal(waits.armed(), 1);
    await status(s.player, 'readyToPlay');
    assert.equal(waits.armed(), 0, 'it started');
    assert.ok(!says(s));
  } finally { await s.done(); }
}));

test('leaving the screen while the film is loading leaves no wait behind', () => withWaits(async waits => {
  const s = await slide();
  assert.equal(waits.armed(), 1);
  await s.done();
  assert.equal(waits.armed(), 0);
}));

test('a film that breaks part way says so, though its clock still reads where it stopped', async () => {
  const s = await slide();
  try {
    await s.at(12);
    assert.ok(!covered(s));
    await status(s.player, 'error');
    await s.at(12);
    assertCantPlay(s);
  } finally { await s.done(); }
});

test("while a film loads the story's picture shows, until the first frame", async () => {
  const s = await slide();
  try {
    assert.ok(covered(s), 'never a dark screen');
    await s.at(0);
    assert.ok(covered(s));
    await act(async () => { all(s.tree, 'ExpoVideoView')[0].props.onFirstFrameRender(); });
    assert.ok(!covered(s));
  } finally { await s.done(); }
});

/** The browser's video element, with each play() left open for the test to answer. */
function browser() {
  const asked: { reject: (why: Error) => void }[] = [];
  const element = { play: () => new Promise<void>((_resolve, reject) => { asked.push({ reject }); }) };
  const options = { createNodeMock: () => ({ querySelector: () => element }) };
  const refuse = async (n: number, name: string) => { await act(async () => { asked[n].reject(Object.assign(new Error(name), { name })); }); await tick(); };
  return { asked, options, refuse };
}

async function onWeb(run: () => Promise<void>) {
  (globalThis as any).__pbsPlatform = 'web';
  try { await run(); } finally { (globalThis as any).__pbsPlatform = 'ios'; }
}

test('a browser that will not start a film by itself gets a Play button, not the error', () => onWeb(() => withWaits(async waits => {
  const web = browser();
  const s = await slide({}, web.options);
  try {
    assert.equal(web.asked.length, 1, 'the element is asked to play');
    assert.ok(!s.player.calls.includes('play'), "never expo-video's play(), which drops the refusal");
    await web.refuse(0, 'NotAllowedError');
    assert.ok(!says(s));
    assert.ok(s.toggle().props.accessibilityLabel.startsWith(en['shorts.play']), s.toggle().props.accessibilityLabel);
    assert.ok(words(s.tree).includes(en['shorts.play']));
    assert.equal(waits.armed(), 0, 'waiting for the person, not for the film');
    await s.press('short-toggle-short-0');
    assert.equal(web.asked.length, 2, 'their press plays it');
    assert.equal(waits.armed(), 1);
  } finally { await s.done(); }
})));

test('a browser that cannot play the film says so, with nothing left unhandled', () => onWeb(() => withWaits(async waits => {
  const web = browser();
  const s = await slide({}, web.options);
  try {
    await web.refuse(0, 'NotSupportedError');
    assertCantPlay(s);
    await retry(s);
    assert.equal(web.asked.length, 2, 'Try again asks the new film');
    assert.ok(players.every(player => !player.calls.includes('play')));
    await web.refuse(1, 'NotSupportedError');
    await waits.release();
    assertCantPlay(s);
  } finally { await s.done(); }
})));

test('a late refusal from a film already replaced, or one only interrupted, changes nothing', () => onWeb(() => withWaits(async waits => {
  const web = browser();
  const s = await slide({}, web.options);
  try {
    await web.refuse(0, 'AbortError');
    assert.ok(!says(s), 'a pause interrupts play(); that is not a failure');
    await s.press('short-toggle-short-0');
    await s.press('short-toggle-short-0');
    await status(s.player, 'error');
    await retry(s);
    await web.refuse(1, 'NotSupportedError');
    await waits.release();
    assert.ok(!says(s), 'the old film has nothing more to say');
  } finally { await s.done(); }
})));

test('on web, Replay winds the film back and asks the element to play it', () => onWeb(async () => {
  const web = browser();
  const s = await slide({}, web.options);
  try {
    s.player.currentTime = 52;
    await s.end();
    await s.press('short-toggle-short-0');
    assert.equal(s.player.currentTime, 0);
    assert.ok(!s.player.calls.includes('replay') && !s.player.calls.includes('play'), s.player.calls.join());
    assert.equal(web.asked.length, 2, 'the first play and the replay');
  } finally { await s.done(); }
}));
