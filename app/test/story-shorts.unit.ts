import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  FREE_SHORTS_LIMIT,
  isShortFree,
  parseShortsManifest,
  shortsForLanguage,
  END_CARD_SECONDS,
  holdAt,
  nextHeld,
  shouldShowShortPaywall,
} from '../src/shorts/logic';
import { DURATION_BOUNDS, END_CARD_SECONDS as RENDERED_END_CARD_SECONDS } from '../../scripts/shorts/render-story-shorts.mjs';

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
  assert.match(screen, /t\(offers \? 'shorts\.upgradeBody' : 'free\.shorts', \{ count: FREE_SHORTS_LIMIT \}\)/);
  const keys = ['shorts.upgradeBody', 'free.shorts'] as const;
  for (const [key, locale] of keys.flatMap(k => ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'].map(l => [k, l] as const))) {
    const body = t(key, { count: FREE_SHORTS_LIMIT, locale });
    assert.ok(body.includes(String(FREE_SHORTS_LIMIT)), `${locale}: "${body}" does not state ${FREE_SHORTS_LIMIT}`);
    // "ten" is the Spanish imperative of "tener" ("Únete y ten…"), so each number word is read in its own language.
    const word = locale === 'en' ? /\bten\b/i : locale === 'es' ? /\bdiez\b/i : /$^/;
    assert.doesNotMatch(body, /%\{|missing|\b10\b|열 편|十/, `${locale}: "${body}"`);
    assert.doesNotMatch(body, word, `${locale}: "${body}"`);
  }
});

test('the feed is the phone language only: es gets es, en gets en, a language with none gets English, never a mix', () => {
  const short = (id: string, lang?: string) => ({ id, storyId: id, posterId: id, title: id, passageRef: 'Mark 4', translation: 'KJV', durationS: 50, ...(lang ? { lang } : {}) });
  // The live order on 4 Dec 2026: English first, Spanish after.
  const all = [short('en-1', 'en'), short('en-2', 'en'), short('en-3', 'en'), short('en-4', 'en'), short('es-1', 'es'), short('es-2', 'es-MX'), short('en-5')];
  const ids = (language: string | undefined) => shortsForLanguage(all, language).map(s => s.id);
  assert.deepEqual(ids('es'), ['es-1', 'es-2']);
  assert.deepEqual(ids('es-MX'), ['es-1', 'es-2']);
  assert.deepEqual(ids('en'), ['en-1', 'en-2', 'en-3', 'en-4', 'en-5'], 'a short with no lang is English');
  for (const language of ['ko', 'zh-Hans', 'zh-Hant', undefined]) assert.deepEqual(ids(language), ['en-1', 'en-2', 'en-3', 'en-4', 'en-5'], `${language}: English only`);
  // Never mixed, for every app language.
  for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant']) {
    const langs = new Set(shortsForLanguage(all, language).map(s => (s.lang ?? 'en').split('-')[0]));
    assert.equal(langs.size, 1, `${language}: ${[...langs].join(', ')}`);
  }
  // Empty or no English: nothing to show, never someone else's language.
  assert.deepEqual(shortsForLanguage([], 'es'), []);
  assert.deepEqual(shortsForLanguage([short('es-1', 'es')], 'ko'), []);
  // The free count runs inside the filtered feed: the 3rd Spanish short is free, the 4th is not.
  const es = shortsForLanguage([...all, short('es-3', 'es'), short('es-4', 'es')], 'es');
  assert.deepEqual(es.map((s, i) => isShortFree(i, false, false)), [true, true, true, false]);
});

test('both Shorts screens read the one filtered hook, from the app language setting', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const catalog = readFileSync(join(__dirname, '../src/shorts/catalog.ts'), 'utf8');
  assert.match(catalog, /shortsForLanguage\(manifest\.items, settings\.language\)/);
  assert.match(catalog, /return \{ manifest, items, loading \}/);
  for (const screen of ['../src/shorts/ShortsRow.tsx', '../app/shorts/[id].tsx']) {
    const src = readFileSync(join(__dirname, screen), 'utf8');
    assert.match(src, /useStoryShorts\(\)/, screen);
    assert.doesNotMatch(src, /manifest\.items/, `${screen} reads the unfiltered list`);
  }
});

test('startsMuted: the web with no touch yet starts muted (autoplay policy); a phone or a touched page starts with sound', async () => {
  const { startsMuted } = await import('../src/shorts/logic');
  assert.equal(startsMuted('web', { userActivation: { hasBeenActive: false } }), true);
  assert.equal(startsMuted('web', { userActivation: { hasBeenActive: true } }), false);
  assert.equal(startsMuted('ios', { userActivation: { hasBeenActive: false } }), false);
  assert.equal(startsMuted('android', undefined), false);
  // A browser that cannot say (no userActivation) keeps sound on, as before.
  assert.equal(startsMuted('web', {}), false);
});

test('the player holds the picture before the render script\'s end card, on every length these videos are made at', () => {
  assert.equal(END_CARD_SECONDS, RENDERED_END_CARD_SECONDS, 'the app and the render script agree on the card\'s length');
  for (let d = DURATION_BOUNDS.min; d <= DURATION_BOUNDS.max; d += 0.37) {
    // The script fades the story words out 0.35 s before the card; the held picture still has them, with room for a slow phone.
    assert.ok(holdAt(d) <= d - RENDERED_END_CARD_SECONDS - 0.9, `${d}: held at ${holdAt(d)}`);
    assert.equal(nextHeld(false, holdAt(d) - 0.01, d), false);
    assert.equal(nextHeld(false, holdAt(d), d), true);
    assert.equal(nextHeld(true, d, d), true);
    assert.equal(nextHeld(true, 0, d), true, 'replay: held until the first frames are drawn');
    assert.equal(nextHeld(true, 0.2, d), false);
    assert.equal(nextHeld(false, 0, d), false);
    assert.equal(nextHeld(true, holdAt(d) - 1, d), false, 'a seek back shows the video');
  }
  assert.equal(nextHeld(false, 9.9, 10), false, 'a clip too short to be one of these plays whole');
});

test('wordsInVideo: left out means the video carries its words; only false is kept', () => {
  const item = { id: 'a', storyId: 's', title: 'T' };
  const [left, yes, no, junk] = parseShortsManifest({ version: 1, items: [item, { ...item, wordsInVideo: true }, { ...item, wordsInVideo: false }, { ...item, wordsInVideo: 'false' }] }).items;
  assert.deepEqual([left.wordsInVideo, yes.wordsInVideo, no.wordsInVideo, junk.wordsInVideo], [undefined, undefined, false, undefined]);
});
