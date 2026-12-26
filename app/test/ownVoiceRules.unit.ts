import assert from 'node:assert/strict';
import test from 'node:test';
import { offersOwnVoice, spokenFor, versionAtLeast } from '../src/ownVoice/rules';

test('nothing of her own voice shows before 1.1.0, to a teen, or on a phone that cannot keep it', () => {
  assert.equal(offersOwnVoice('adult', true, '1.1.0'), true);
  assert.equal(offersOwnVoice('adult', true, '2.0.0'), true);
  assert.equal(offersOwnVoice('adult', true, '1.0.4'), false);
  assert.equal(offersOwnVoice('adult', true, undefined), false);
  assert.equal(offersOwnVoice('teen', true, '1.1.0'), false);
  assert.equal(offersOwnVoice(null, true, '1.1.0'), false);
  assert.equal(offersOwnVoice('adult', false, '1.1.0'), false);
  assert.equal(versionAtLeast('1.10.0', '1.9.0'), true);
  assert.equal(versionAtLeast('next', '1.1.0'), false);
});

test('she records the words of her own language, and a prayer is never a declaration', () => {
  assert.deepEqual(spokenFor({ passage: 'PSA 4:8' }, 'I rest.', 'faith', 'en', false), { door: 'faith', words: 'I rest.', passage: 'PSA 4:8' });
  assert.deepEqual(spokenFor({}, 'I begin.', 'mindset', 'es', false), { door: 'mindset', words: 'I begin.' });
  for (const locale of ['ko', 'zh-Hans', 'zh-Hant'] as const)
    assert.equal(spokenFor({ passage: 'PSA 4:8' }, 'prayer', 'faith', locale, false).prayer, true);
  assert.deepEqual(spokenFor({ passage: 'x', dawn: { word: { prayer: 'dawn prayer', ref: 'PSA 5:3' } } }, 'title', 'faith', 'ko', false),
    { door: 'faith', words: 'dawn prayer', passage: 'PSA 5:3', prayer: true });
});
