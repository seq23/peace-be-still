import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { DatabaseSync } from 'node:sqlite';
import { parseReference } from '../src/bible/core';
import { buildChatRequest } from '../src/chat/contract';
import { MINDSET_VERSES, mindsetVerseFor } from '../src/mindsetVerses';
import { initial, migrateSettings, type Settings } from '../src/model';

// Every Mindset verse is a real verse in each bundled Bible the app shows (KJV, RV1909, 개역한글, 1919 和合本):
// the words are read from these files, so a reference that is missing would show "could not be loaded".
test('every Mindset verse is in every bundled Bible', () => {
  for (const file of ['kjv', 'rv1909', 'krv', 'cuvs', 'cuvt']) {
    const db = new DatabaseSync(`src/bible/data/${file}.db`, { readOnly: true });
    try {
      for (const ref of MINDSET_VERSES) {
        const r = parseReference(ref);
        assert.ok(r?.verse, `${ref} does not parse`);
        const row = db.prepare('SELECT text FROM verses WHERE book = ? AND chapter = ? AND verse = ?').get(r!.book, r!.chapter, r!.verse!) as { text?: string } | undefined;
        assert.ok(row?.text && row.text.length > 10, `${file}: ${ref} is not stored`);
      }
    } finally { db.close(); }
  }
});

test('the pick is steady and reaches every verse, for any whole number', () => {
  assert.equal(mindsetVerseFor(3), mindsetVerseFor(3 + MINDSET_VERSES.length));
  assert.equal(new Set(Array.from({ length: MINDSET_VERSES.length }, (_, i) => mindsetVerseFor(i))).size, MINDSET_VERSES.length);
  assert.ok(MINDSET_VERSES.includes(mindsetVerseFor(-7)));
  assert.ok(MINDSET_VERSES.includes(mindsetVerseFor(65535 + 40)));
});

test('the chat request carries the switch only from the Mindset door, and only when on', () => {
  const msg = [{ role: 'user' as const, text: 'I feel stuck.' }];
  const conv = '00000000-0000-4000-8000-000000000000';
  const mind: Settings = { ...initial, door: 'mindset', age: 'adult', journey: 'imagination-nights' };
  assert.equal(buildChatRequest({ ...mind, scripture: true }, conv, msg)?.scripture, true);
  assert.equal(buildChatRequest(mind, conv, msg)?.scripture, undefined);
  assert.equal(buildChatRequest({ ...mind, door: 'faith', journey: 'psalm-nights', scripture: true }, conv, msg)?.scripture, undefined);
});

test('a saved switch survives a relaunch; anything but true reads as off', () => {
  assert.equal(migrateSettings({ door: 'mindset', age: 'adult', scripture: true }).scripture, true);
  for (const v of [false, 'yes', 1, null, undefined]) assert.equal(migrateSettings({ door: 'mindset', age: 'adult', scripture: v }).scripture, undefined);
});
