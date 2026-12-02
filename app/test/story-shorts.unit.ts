import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  FREE_SHORTS_LIMIT,
  isShortFree,
  parseShortsManifest,
  shouldShowShortPaywall,
} from '../src/shorts/logic';

test('isShortFree: today is always free, first 10 are free, 11th is locked unpaid and unlocked paid', () => {
  assert.equal(FREE_SHORTS_LIMIT, 10);
  // First 10 Shorts (indices 0..9) are free for unpaid adults
  for (let i = 0; i < 10; i++) {
    assert.equal(isShortFree(i, false, false, false), true, `index ${i} should be free`);
  }
  // 11th Short (index 10) is locked for unpaid adults when not today's short
  assert.equal(isShortFree(10, false, false, false), false);
  assert.equal(isShortFree(25, false, false, false), false);
  // Today's Short is always free, even past index 9
  assert.equal(isShortFree(10, true, false, false), true);
  assert.equal(isShortFree(42, true, false, false), true);
  // Paid members unlock all Shorts
  assert.equal(isShortFree(10, false, true, false), true);
  assert.equal(isShortFree(99, false, true, false), true);
});

test('teens and crisis sessions are never shown a paywall upsell on Story Shorts', () => {
  // Teen: isShortFree returns true and shouldShowShortPaywall returns false even past index 9
  assert.equal(isShortFree(10, false, false, true), true);
  assert.equal(shouldShowShortPaywall(10, false, false, true, false), false);
  assert.equal(shouldShowShortPaywall(25, false, false, true, false), false);
  // Crisis: never show paywall upsell even for an unpaid adult past index 9
  assert.equal(shouldShowShortPaywall(10, false, false, false, true), false);
  // Unpaid adult, not today, not teen, not in crisis, index >= 10 -> paywall shown
  assert.equal(shouldShowShortPaywall(10, false, false, false, false), true);
  // Paid adult -> no paywall
  assert.equal(shouldShowShortPaywall(10, false, true, false, false), false);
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
