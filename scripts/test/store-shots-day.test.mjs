// The pictures' day, and the rule that a story picture without its painting fails the run (day.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { SHOT_DAY, SHOT_NOW, CARD_DAY, liveArt, readLive, artProblem, cardProblem } from '../store-shots/day.mjs';

const onScreen = { natural: 1200, top: 150, bottom: 430, screen: 800 };

test('a painting on screen passes', () => assert.equal(artProblem(onScreen), null));

test('a story page with no painting fails', () => assert.match(artProblem(null), /no story painting/));

test('a painting that never loaded fails', () => assert.match(artProblem({ ...onScreen, natural: 0 }), /did not load/));

test('a painting scrolled or pushed off the screen fails', () => {
  assert.match(artProblem({ ...onScreen, top: -200, bottom: 80 }), /off the screen/);
  assert.match(artProblem({ ...onScreen, top: 700, bottom: 980 }), /off the screen/);
  assert.match(artProblem({ ...onScreen, bottom: onScreen.top }), /off the screen/);
});

test('the painting is asked of the live Worker, whatever Worker the preview names', () =>
  assert.equal(liveArt('https://chat-staging.example.workers.dev/api/story-art/mr-x.webp?v=3'), 'https://peacebestillapp.com/api/story-art/mr-x.webp?v=3'));

test('the pictures are taken on an ordinary day, and the dawn journey starts on it', () => {
  assert.equal(SHOT_NOW.toISOString().slice(0, 10), SHOT_DAY);
  assert.ok(!['12-24', '12-25'].includes(SHOT_DAY.slice(5)));
  const shots = readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8');
  assert.match(shots, /dawnStart: SHOT_DAY/);
  assert.match(shots, /clock\.setFixedTime\(shot\.day \? noonOn\(shot\.day\) : SHOT_NOW\)/);
});

const seen = { label: { top: 560, bottom: 578 }, say: { top: 610, bottom: 634 }, top: 0, bottom: 760 };

test('a story with the card and its line to say back on screen passes', () => assert.equal(cardProblem(seen), null));

test('a story page with no card, or a card with no line to say back, fails', () => {
  assert.match(cardProblem({ ...seen, label: null }), /no call-and-response card/);
  assert.match(cardProblem({ ...seen, say: null }), /no call-and-response card/);
});

test('a card under the tab bar or above the screen fails', () => {
  assert.match(cardProblem({ ...seen, say: { top: 750, bottom: 774 } }), /off the screen/);
  assert.match(cardProblem({ ...seen, label: { top: -10, bottom: 8 } }), /off the screen/);
});

test('every story picture that promises call and response is checked for it, on a day whose story has it', () => {
  const rows = readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8').split('\n')
    .filter((l) => l.includes("'/today/story'") && /call and response|llamada y respuesta/.test(l));
  assert.equal(rows.length >= 4, true);
  for (const row of rows) assert.match(row, /day: CARD_DAY\.(es|hush), sayCard: true/);
  for (const [telling, day] of [['mi-refugio', CARD_DAY.es], ['hush-harbor', CARD_DAY.hush]]) {
    const dir = new URL(`../../content/stories/${telling}/`, import.meta.url);
    const files = readdirSync(dir).sort();
    const file = files[Math.round((Date.parse(day) - Date.UTC(2026, 0, 1)) / 86400000) % files.length];
    assert.ok(JSON.parse(readFileSync(new URL(file, dir), 'utf8')).blocks.some((b) => b.type === 'call_response'), `${telling} ${day} ${file}`);
    assert.ok(!['12-24', '12-25'].includes(day.slice(5)));
  }
});

test("Today's shorts row and the paintings are read from the live Worker, and a short list that fails fails the shot", async () => {
  const routes = new Map();
  const errors = [];
  await readLive({ route: async (pattern, handler) => routes.set(pattern, handler) }, errors);
  const call = async (pattern, ok) => {
    const got = {};
    await routes.get(pattern)({
      request: () => ({ url: () => 'https://chat-staging.example.workers.dev/api/story-shorts/manifest.json' }),
      fetch: async ({ url }) => { got.url = url; return ok ? { ok: () => true, headers: () => ({}) } : Promise.reject(new Error('down')); },
      fulfill: async () => { got.did = 'fulfill'; },
      abort: async () => { got.did = 'abort'; },
    });
    return got;
  };
  assert.deepEqual(await call('**/api/story-shorts/manifest.json', true), { url: 'https://peacebestillapp.com/api/story-shorts/manifest.json', did: 'fulfill' });
  assert.deepEqual(errors, []);
  assert.equal((await call('**/api/story-art/**', false)).did, 'abort');
  assert.deepEqual(errors, []);
  assert.equal((await call('**/api/story-shorts/manifest.json', false)).did, 'abort');
  assert.deepEqual(errors, ['the live Story Shorts list did not load']);
  assert.match(readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8'), /await readLive\(ctx, errors\);/);
});
