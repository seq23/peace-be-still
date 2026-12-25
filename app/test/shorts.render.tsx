// The Story Short player on a phone: the whole picture with nothing over it, and the stop before the video's end card.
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
async function slide(extra: object = {}) {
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
  await act(async () => { tree = create(draw()); });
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
