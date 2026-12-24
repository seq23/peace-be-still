// A store picture is refused for a leftover TEST label or an error line, never for the story's own words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { badOnScreen } from '../store-shots/badScreen.mjs';

test('the story of 24 December says "put to the test" and is not a TEST label', () => {
  const story = readFileSync(new URL('../../content/stories/hush-harbor/core-038-two-mothers.json', import.meta.url), 'utf8');
  assert.match(story, /put to the test/);
  assert.equal(badOnScreen(story), null);
  assert.equal(badOnScreen('The Old Testament'), null);
});

test('a TEST label, a preview mark or an error line refuses the picture', () => {
  assert.equal(badOnScreen('TEST from the device gate'), 'TEST');
  assert.equal(badOnScreen('that wisdom was put to the test'), null);
  assert.equal(badOnScreen('Join (preview)'), '(preview)');
  assert.equal(badOnScreen('This page Could Not Be Loaded'), 'Could Not Be Loaded');
  assert.equal(badOnScreen('No Está Disponible'), 'No Está Disponible');
});

test('the shot run asks this checker about every screen', () => {
  const shots = readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8');
  assert.match(shots, /badOnScreen\(onScreen\)/);
});
