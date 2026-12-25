// A store picture is refused for a leftover TEST label or an error line, never for the story's own words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { badOnScreen } from '../store-shots/badScreen.mjs';
import { uncounted } from '../store-shots/chatRetry.mjs';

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

test('a message count refuses the picture, in every language the app speaks', () => {
  for (const lang of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant']) {
    const words = JSON.parse(readFileSync(new URL(`../../app/src/i18n/${lang}.json`, import.meta.url), 'utf8'));
    for (const key of ['chat.left', 'ownNight.remaining']) for (const line of Object.values(words[key])) {
      const shown = line.replace('%{count}', '3').replace('%{limit}', '5');
      assert.equal(badOnScreen(`Psalm 4:8\n${shown}\nSend`), shown, `${lang} ${key}`);
    }
  }
  assert.equal(badOnScreen('49 paid chat messages left today.'), '49 paid chat messages left today.');
  assert.equal(badOnScreen('Jesus had five loaves and two fish left'), null);
});

test('a replayed answer is shown with no count, and a written night is pictured as she finds it again', () => {
  assert.deepEqual(uncounted({ kind: 'answer', text: 'x', remaining: 3, limit: 5 }), { kind: 'answer', text: 'x', remaining: null, limit: null });
  const shots = readFileSync(new URL('../store-shots/shots.mjs', import.meta.url), 'utf8');
  assert.match(shots, /json: uncounted\(recorded\)/);
  assert.match(shots, /reply\(uncounted\(CHAT\[shot\.replay\]\.response\)\)/);
  // Reloading lands on the list of nights, so the kept draft has to be opened again before the picture.
  assert.match(shots, /await page\.reload\([^\n]*\n\s*await settle\(page\);\n(?:\s*\/\/[^\n]*\n)?\s*await page\.getByRole\('button', \{ name: 'Write a new night' \}\)\.click\(\);/);
});

test('no committed store picture shows a message count, an error line or a TEST label', () => {
  for (const file of ['store/app-store/shots.json', 'store/google-play/custom/shots.json', 'store/google-play/main/shots.json']) {
    const { log } = JSON.parse(readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'));
    assert.ok(log.length, `${file}: no pictures recorded`);
    for (const s of log) assert.equal(badOnScreen(s.onScreen), null, `${file} ${s.id}`);
  }
});
