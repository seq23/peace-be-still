import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BATCH_01_SPECS,
  DURATION_BOUNDS,
  artIdForStory,
  buildCaption,
  chooseTrimDuration,
  formatPassageShort,
  pickKeyScripture,
  validateDuration,
  validateShortCopy,
} from '../shorts/render-story-shorts.mjs';

const ROOT = path.resolve(new URL('../../', import.meta.url).pathname);

test('artIdForStory enforces owner art mapping (hh- for Hush Harbor, mr- for Mi Refugio and Plain)', () => {
  assert.equal(artIdForStory('hush-harbor', 'core-001-peace-be-still'), 'hh-core-001-peace-be-still');
  assert.equal(artIdForStory('mi-refugio', 'core-001-peace-be-still'), 'mr-core-001-peace-be-still');
  assert.equal(artIdForStory('plain', 'core-011-noah'), 'mr-core-011-noah');
  assert.throws(() => artIdForStory('unknown', 'core-001-peace-be-still'));
});

test('validateDuration enforces 45-60s target bounds', () => {
  assert.equal(validateDuration(45).ok, true);
  assert.equal(validateDuration(53.4).ok, true);
  assert.equal(validateDuration(60).ok, true);
  assert.equal(validateDuration(44.9).ok, false);
  assert.equal(validateDuration(60.1).ok, false);
  assert.equal(validateDuration(NaN).ok, false);
});

test('chooseTrimDuration selects a natural silence midpoint inside 45-60s', () => {
  const silences = [
    { start: 12.0, end: 12.6 },
    { start: 47.0, end: 47.6 },
    { start: 52.4, end: 53.2 },
    { start: 64.0, end: 64.8 },
  ];
  const d = chooseTrimDuration(silences, 240);
  assert.equal(d, 52.8);
  assert.ok(d >= DURATION_BOUNDS.min && d <= DURATION_BOUNDS.max);

  // Fallback when no silence falls in range
  const fallback = chooseTrimDuration([], 240);
  assert.ok(fallback >= DURATION_BOUNDS.min && fallback <= DURATION_BOUNDS.max);
});

test('validateShortCopy blocks banned phrases, Mindset words, and missing Made with AI', () => {
  const goodScripture = {
    label: 'Mark 4:39',
    text: 'And he arose, and rebuked the wind, and said unto the sea, Peace, be still.',
  };
  const goodCaption = buildCaption({
    lane: 'hush-harbor',
    title: 'Peace, Be Still',
    passageLabel: 'Mark 4:1; Mark 4:35-41',
    scripture: goodScripture,
  });
  assert.equal(validateShortCopy({ title: 'Peace, Be Still', passageLabel: 'Mark 4:35–41', scripture: goodScripture, caption: goodCaption }).ok, true);

  for (const bad of [
    'Black Bible Stories on Reels',
    'Speak Life over your morning',
    'Manifest peace with law of attraction',
    'Bible stories with Black faces',
    'Start a free trial today',
  ]) {
    const res = validateShortCopy({ title: bad, passageLabel: 'Mark 4:39', scripture: goodScripture, caption: goodCaption });
    assert.equal(res.ok, false, `Expected failure for: ${bad}`);
  }

  const noAi = goodCaption.replace(/\nMade with AI$/, '');
  assert.equal(validateShortCopy({ title: 'Peace, Be Still', passageLabel: 'Mark 4:39', scripture: goodScripture, caption: noAi }).ok, false);
});

test('BATCH_01_SPECS has 20 unique stories (10 HH, 5 MR, 5 Plain) that all pass copy & scripture rules', () => {
  assert.equal(BATCH_01_SPECS.length, 20);
  const slugs = new Set(BATCH_01_SPECS.map((s) => s.slug));
  assert.equal(slugs.size, 20);

  const counts = { 'hush-harbor': 0, 'mi-refugio': 0, plain: 0 };
  for (const spec of BATCH_01_SPECS) {
    counts[spec.lane] += 1;
    const storyPath = path.join(ROOT, 'content', 'stories', spec.lane, `${spec.storyId}.json`);
    assert.ok(fs.existsSync(storyPath), `Missing story JSON: ${storyPath}`);
    const doc = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
    const scripture = pickKeyScripture(doc);
    const passageRef = formatPassageShort(doc.passage?.label || scripture.label);
    const caption = buildCaption({ lane: spec.lane, title: doc.title, passageLabel: doc.passage?.label, scripture });
    const check = validateShortCopy({ title: doc.title, passageLabel: passageRef, scripture, caption });
    assert.equal(check.ok, true, `${spec.slug} failed: ${check.errors.join('; ')}`);
    assert.equal(caption.trim().split('\n').at(-1), 'Made with AI');
  }
  assert.deepEqual(counts, { 'hush-harbor': 10, 'mi-refugio': 5, plain: 5 });
});
