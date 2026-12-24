// The six quiet ways keep their promises: a letter from later opens on its own day and never before, is
// never lost or sealed twice, and is gone from the phone when she deletes it.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { PAGE_MAX, createBook, isSealed, isWholeBook, lettersReady, opensOn, type Letter } from '../src/wish/book';
import { release, wishShown } from '../src/wish/open';
import { practiceDay } from '../src/clock';
import { safeFile } from '../src/ownNight/shelf';
import { initial } from '../src/model';
import { WAY_IDS, createWays, isQuiet, wayDoneToday } from '../src/wish/ways';

/** A phone's files: `full` throws on write (no space), `cut` writes half and dies. */
function phone() {
  const files = new Map<string, string>();
  const fail = { full: false, cut: false };
  const safe = safeFile({
    read(name) { return files.get(name) ?? null; },
    write(name, text) {
      if (fail.full) throw new Error('ENOSPC');
      if (fail.cut) { files.set(name, text.slice(0, text.length >> 1)); throw new Error('killed'); }
      files.set(name, text);
    },
    move(from, to) { files.set(to, files.get(from)!); files.delete(from); },
  }, 'my-wish.json', 'my-wish.json.tmp', isWholeBook);
  let clock = 1000;
  const open = () => createBook({ read: async () => safe.read(), write: async text => safe.write(text) }, () => ++clock);
  return { files, fail, open };
}

test('a letter opens a week, a month, three months or a year later; a short month ends on its last day', () => {
  assert.equal(opensOn('2026-12-24', 'week'), '2026-12-31');
  assert.equal(opensOn('2026-12-24', 'month'), '2027-01-24');
  assert.equal(opensOn('2026-12-24', 'quarter'), '2027-03-24');
  assert.equal(opensOn('2026-12-24', 'year'), '2027-12-24');
  assert.equal(opensOn('2027-01-31', 'month'), '2027-02-28');
  assert.equal(opensOn('2028-01-31', 'month'), '2028-02-29');
  assert.equal(opensOn('2028-02-29', 'year'), '2029-02-28');
  assert.equal(opensOn('2026-11-30', 'quarter'), '2027-02-28');
});

test('a letter stays closed until its day, then waits after the app was closed, and opens once', async () => {
  const p = phone();
  const book = p.open();
  await book.load();
  assert.equal(await book.sealLetter('a', 'TEST hold on', 'week', '2026-12-24'), true);
  const at = () => { const again = p.open(); return again.load().then(() => again); };
  const letter = (b: ReturnType<typeof p.open>) => b.state().book!.letters[0];

  const eve = await at();
  assert.equal(isSealed(letter(eve), '2026-12-30'), true);
  assert.deepEqual(lettersReady(eve.state().book!.letters, '2026-12-30'), []);
  assert.equal(await eve.openLetter('a', '2026-12-30'), true);
  assert.equal(letter(eve).openedAt, undefined, 'asked a day early, it stays closed');

  // The phone was off on the day itself: it is still ready a month later.
  assert.equal(lettersReady(eve.state().book!.letters, '2027-01-30').length, 1);
  assert.equal(lettersReady(eve.state().book!.letters, '2026-12-31').length, 1);
  await eve.openLetter('a', '2026-12-31');
  const opened = letter(eve).openedAt!;
  assert.ok(opened > 0);

  // Travel or a clock set back after it was opened never closes it, and it is never "ready" a second time.
  const later = await at();
  assert.equal(isSealed(letter(later), '2026-12-25'), false);
  assert.deepEqual(lettersReady(later.state().book!.letters, '2027-12-31'), []);
  await later.openLetter('a', '2027-12-31');
  assert.equal(letter(later).openedAt, opened);
});

test('the day turns at 4 in the morning, so a letter does not open while she is still up the night before', () => {
  const letters: Letter[] = [{ id: 'a', wishId: null, text: 'TEST', at: 1, opensOn: opensOn('2026-12-24', 'week') }];
  assert.equal(lettersReady(letters, practiceDay(new Date(2026, 11, 31, 3, 59))).length, 0);
  assert.equal(lettersReady(letters, practiceDay(new Date(2026, 11, 31, 4, 0))).length, 1);
});

test('the letter she is still writing is kept, sealing clears it, one seal makes one letter and a blank is never sealed', async () => {
  const p = phone();
  const book = p.open();
  await book.keepLetterDraft('TEST dear me');
  const again = p.open();
  await again.load();
  assert.equal(again.state().book!.letterDraft, 'TEST dear me');
  assert.equal(await again.sealLetter('b', '   ', 'month', '2026-12-24'), false);
  assert.equal(again.state().book!.letterDraft, 'TEST dear me');
  assert.equal(await again.sealLetter('a', 'TEST dear me', 'month', '2026-12-24'), true);
  assert.equal(await again.sealLetter('a', 'TEST dear me', 'month', '2026-12-24'), true);
  assert.equal(again.state().book!.letters.length, 1);
  assert.equal(again.state().book!.letterDraft, '');
  await again.keepLetterDraft('TEST more');
  await again.keepLetterDraft('  ');
  assert.ok(!p.files.get('my-wish.json')!.includes('letterDraft'), 'clearing the box removes the words');
  await again.keepLetterDraft('x'.repeat(PAGE_MAX + 50));
  assert.equal(again.state().book!.letterDraft.length, PAGE_MAX);
});

for (const key of ['full', 'cut'] as const) {
  test(`a ${key} phone: the seal says no, and her words and earlier letters are still there`, async () => {
    const p = phone();
    const book = p.open();
    await book.sealLetter('a', 'TEST first', 'week', '2026-12-24');
    await book.keepLetterDraft('TEST second');
    p.fail[key] = true;
    assert.equal(await book.sealLetter('b', 'TEST second', 'week', '2026-12-24'), false);
    assert.equal(await book.openLetter('a', '2027-01-01'), false);
    assert.equal(await book.deleteLetter('a'), false);
    p.fail[key] = false;
    const after = p.open();
    await after.load();
    assert.deepEqual(after.state().book!.letters.map(l => [l.id, l.openedAt]), [['a', undefined]]);
    assert.equal(after.state().book!.letterDraft, 'TEST second');
  });
}

test('letting the wish go keeps her letters; deleting one takes its words off the phone', async () => {
  const p = phone();
  const book = p.open();
  await book.keepWish('TEST porch');
  await book.sealLetter('a', 'TEST delete these words', 'year', '2026-12-24');
  await book.sealLetter('b', 'TEST keep these words', 'year', '2026-12-24');
  await book.letGo();
  assert.equal(book.state().book!.letters.length, 2);
  assert.equal(await book.deleteLetter('a'), true);
  assert.ok(!p.files.get('my-wish.json')!.includes('delete these words'));
  assert.ok(p.files.get('my-wish.json')!.includes('keep these words'));
});

test('with My wish not offered, a letter or an unfinished one still keeps its screens showing', () => {
  const shipped = release.privacyWordsPublic;
  release.privacyWordsPublic = false;
  const none = { wish: null, pages: [], seen: [], monthly: null, letters: [], letterDraft: '' };
  const letters: Letter[] = [{ id: 'a', wishId: null, text: 'TEST', at: 1, opensOn: '2027-01-01' }];
  for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    const settings = { ...initial, language };
    assert.equal(wishShown(settings, { book: { ...none, letters }, failed: false }), true, language);
    assert.equal(wishShown(settings, { book: { ...none, letterDraft: 'TEST' }, failed: false }), true, language);
    assert.equal(wishShown(settings, { book: none, failed: false }), false, language);
  }
  release.privacyWordsPublic = shipped;
});

test('a quiet day counts once, only for the wish she still has, and survives the app closing', async () => {
  const files = new Map<string, string>();
  let wish: string | null = 'w1';
  const open = () => createWays({ read: async () => files.get('ways') ?? null, write: async text => { files.set('ways', text); }, remove: async () => { files.delete('ways'); } }, async () => wish);
  const ways = open();
  assert.equal(await ways.quiet('w1', '2026-12-24'), true);
  assert.equal(await ways.quiet('w1', '2026-12-24'), true);
  const again = open();
  await again.load('w1');
  const kept = again.state().ways!;
  assert.equal(kept.days['2026-12-24'].quiet, 1);
  assert.equal(wayDoneToday(kept, '2026-12-24'), true);
  assert.equal(wayDoneToday(kept, '2026-12-25'), false);
  wish = 'w2';
  assert.equal(await again.quiet('w1', '2026-12-25'), false, 'not saved for a wish that is gone');
  assert.ok(!JSON.parse(files.get('ways')!).days['2026-12-25']);
});

test('the six quiet ways are all ways she can choose', () => {
  const quiet = WAY_IDS.filter(isQuiet);
  assert.deepEqual(quiet, ['letter', 'rewrite', 'wheel', 'minute', 'cups', 'pillow']);
});
