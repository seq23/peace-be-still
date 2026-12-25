// The pictures' day, and the rule that a story picture without its painting fails the run (day.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SHOT_DAY, SHOT_NOW, liveArt, artProblem } from '../store-shots/day.mjs';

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
  assert.match(shots, /clock\.setFixedTime\(SHOT_NOW\)/);
});
