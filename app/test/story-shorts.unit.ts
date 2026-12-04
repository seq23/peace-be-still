import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  FREE_SHORTS_LIMIT,
  isShortFree,
  parseShortsManifest,
  shouldShowShortPaywall,
} from '../src/shorts/logic';

test('isShortFree: today is always free, first 3 are free, 4th is locked unpaid and unlocked paid', () => {
  assert.equal(FREE_SHORTS_LIMIT, 3);
  // First 3 Shorts (indices 0..2) are free for unpaid users (adults and teens)
  for (let i = 0; i < 3; i++) {
    assert.equal(isShortFree(i, false, false, false), true, `index ${i} should be free`);
    assert.equal(isShortFree(i, false, false, true), true, `index ${i} should be free for teens`);
  }
  // 4th Short (index 3) is locked unpaid when not today's short (no teen unlimited-free bypass)
  assert.equal(isShortFree(3, false, false, false), false);
  assert.equal(isShortFree(3, false, false, true), false);
  assert.equal(isShortFree(25, false, false, false), false);
  // Today's Short is always free, even past index 2
  assert.equal(isShortFree(3, true, false, false), true);
  assert.equal(isShortFree(42, true, false, true), true);
  // Paid members unlock all Shorts
  assert.equal(isShortFree(3, false, true, false), true);
  assert.equal(isShortFree(99, false, true, true), true);
});

test('crisis sessions are never shown a paywall on Story Shorts; unpaid past index 2 locks for adults and teens', () => {
  // Crisis: never show paywall even past index 2
  assert.equal(shouldShowShortPaywall(3, false, false, false, true), false);
  assert.equal(shouldShowShortPaywall(3, false, false, true, true), false);
  // Unpaid, not today, not in crisis, index >= 3 -> paywall shown for both adults and teens
  assert.equal(shouldShowShortPaywall(3, false, false, false, false), true);
  assert.equal(shouldShowShortPaywall(3, false, false, true, false), true);
  // Paid -> no paywall
  assert.equal(shouldShowShortPaywall(3, false, true, false, false), false);
});

test('parseShortsManifest: filters malformed entries and handles null/empty gracefully', () => {
  assert.deepEqual(parseShortsManifest(null), { version: 0, items: [] });
  assert.deepEqual(parseShortsManifest(undefined), { version: 0, items: [] });
  assert.deepEqual(parseShortsManifest('bad'), { version: 0, items: [] });
  assert.deepEqual(parseShortsManifest({ version: -1, items: 'nope' }), { version: 0, items: [] });

  const parsed = parseShortsManifest({
    version: 5,
    items: [
      {
        id: 'hh-core-001-peace-be-still',
        storyId: 'core-001-peace-be-still',
        posterId: 'hh-core-001-peace-be-still',
        title: 'Peace, Be Still',
        passageRef: 'Mark 4:35–41',
        translation: 'KJV',
        durationS: 55.4,
        lane: 'hush-harbor',
        lang: 'en',
      },
      { id: '../bad', storyId: 'core-001', title: 'Bad' },
      { id: 'UPPER', storyId: 'core-001', title: 'Bad' },
      { id: 'missing-title', storyId: 'core-001', title: '  ' },
    ],
  });
  assert.equal(parsed.version, 5);
  assert.equal(parsed.items.length, 1);
  assert.deepEqual(parsed.items[0], {
    id: 'hh-core-001-peace-be-still',
    storyId: 'core-001-peace-be-still',
    posterId: 'hh-core-001-peace-be-still',
    title: 'Peace, Be Still',
    passageRef: 'Mark 4:35–41',
    translation: 'KJV',
    durationS: 55.4,
    lane: 'hush-harbor',
    lang: 'en',
  });
});

test('the upgrade card states the free count the gate really uses, in every language', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { t } = await import('../src/i18n');
  // The screen fills the number from the gate itself, so the copy cannot drift from FREE_SHORTS_LIMIT again
  // (#204 cut the free Shorts from 10 to 3 and every language still said ten).
  const screen = readFileSync(join(__dirname, '../app/shorts/[id].tsx'), 'utf8');
  assert.match(screen, /t\('shorts\.upgradeBody', \{ count: FREE_SHORTS_LIMIT \}\)/);
  for (const locale of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant']) {
    const body = t('shorts.upgradeBody', { count: FREE_SHORTS_LIMIT, locale });
    assert.ok(body.includes(String(FREE_SHORTS_LIMIT)), `${locale}: "${body}" does not state ${FREE_SHORTS_LIMIT}`);
    assert.doesNotMatch(body, /%\{|missing|\b10\b|\bten\b|\bdiez\b|열 편|十/, `${locale}: "${body}"`);
  }
});
