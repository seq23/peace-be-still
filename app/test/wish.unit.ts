// Her one wish and her pages: a save that fails loses nothing, a file that cannot be read is never shown as
// empty or written over, two quick saves keep both, and the wish is asked for only at a calm first run.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { asksForWish } from '../src/wish/ask';
import { HELD_LANGUAGES, release, wishHope, wishLanguage, wishOffered, wishShown } from '../src/wish/open';
import { readFileSync } from 'node:fs';
import { initial } from '../src/model';
import { PAGE_MAX, WISH_MAX, createBook, isWholeBook } from '../src/wish/book';
import { safeFile } from '../src/ownNight/shelf';
import { isBareStarter, withStarter } from '../src/wish/words';
import en from '../src/i18n/en.json';
import zh from '../src/i18n/zh-Hans.json';

/** What the app ships with, read before any test turns the hold off. */
const shipped = release.privacyWordsPublic;

/** A phone's files: `full` throws on write (no space), `cut` writes half and dies, `dead` cannot be read. */
function phone(first: Record<string, string> = {}) {
  const files = new Map(Object.entries(first));
  const fail = { full: false, cut: false, dead: false, move: false };
  const safe = safeFile({
    read(name) { if (fail.dead) throw new Error('unreadable'); return files.get(name) ?? null; },
    write(name, text) {
      if (fail.full) throw new Error('ENOSPC');
      if (fail.cut) { files.set(name, text.slice(0, text.length >> 1)); throw new Error('killed'); }
      files.set(name, text);
    },
    move(from, to) {
      if (fail.move) throw new Error('killed before the move');
      files.set(to, files.get(from)!); files.delete(from);
    },
  }, 'my-wish.json', 'my-wish.json.tmp', isWholeBook);
  let clock = 1000;
  const open = () => createBook({ read: async () => safe.read(), write: async text => safe.write(text) }, () => ++clock);
  return { files, fail, open };
}
const page = (id: string, text: string) => ({ id, prompt: 0, text });

test('nothing saved yet is an empty book; a wish and a page survive the app being closed', async () => {
  const p = phone();
  const book = p.open();
  await book.load();
  assert.deepEqual(book.state(), { book: { wish: null, pages: [], seen: [], monthly: null, letters: [], letterDraft: '' }, ready: true, failed: false });
  assert.equal(await book.keepWish('  A home with a porch  '), true);
  assert.equal(await book.savePage(page('a', 'The keys are warm.')), true);
  const again = p.open();
  await again.load();
  assert.equal(again.state().book!.wish!.text, 'A home with a porch');
  assert.equal(again.state().book!.pages[0].text, 'The keys are warm.');
  assert.equal(again.state().book!.pages[0].wishId, again.state().book!.wish!.id);
});

for (const [name, key] of [['a full phone', 'full'], ['a write cut off half way', 'cut'], ['a kill before the move', 'move']] as const) {
  test(`${name}: the save says no, and everything saved before is still there`, async () => {
    const p = phone();
    const book = p.open();
    await book.keepWish('My own studio');
    await book.savePage(page('a', 'First page'));
    p.fail[key] = true;
    assert.equal(await book.savePage(page('a', 'First page, longer')), false);
    assert.equal(await book.savePage(page('b', 'Second page')), false);
    assert.equal(await book.keepWish('Something else'), false);
    p.fail[key] = false;
    const after = p.open();
    await after.load();
    // A kill before the move leaves the finished copy beside the file: the file itself is still the one read.
    assert.equal(after.state().book!.wish!.text, 'My own studio');
    assert.deepEqual(after.state().book!.pages.map(x => x.text), ['First page']);
    assert.equal(await after.savePage(page('b', 'Second page')), true);
    assert.deepEqual(after.state().book!.pages.map(x => x.text), ['Second page', 'First page']);
  });
}

test('a file that cannot be read is unknown, never empty, and nothing is written over it', async () => {
  for (const bad of ['{"v":1,"pages":[', 'not json', '{"v":2,"wish":null,"pages":[{"id":"z"}]}', '[]']) {
    const p = phone({ 'my-wish.json': bad });
    const book = p.open();
    await book.load();
    assert.deepEqual(book.state(), { book: null, ready: false, failed: true }, bad);
    assert.equal(await book.keepWish('New words'), false);
    assert.equal(await book.savePage(page('a', 'text')), false);
    assert.equal(await book.letGo(), false);
    assert.equal(await book.deletePage('z'), false);
    assert.equal(p.files.get('my-wish.json'), bad);
  }
});

test('a phone that will not read its file fails, then reads again when it can', async () => {
  const p = phone();
  const book = p.open();
  await book.keepWish('Rest');
  p.fail.dead = true;
  await book.load();
  assert.equal(book.state().failed, true);
  p.fail.dead = false;
  await book.load();
  assert.equal(book.state().book!.wish!.text, 'Rest');
});

test('a file left half written by an older save is taken from the finished copy beside it', async () => {
  const good = JSON.stringify({ v: 1, wish: { id: 'w', text: 'Peace at home', at: 1 }, pages: [] });
  const p = phone({ 'my-wish.json': '{"v":1,', 'my-wish.json.tmp': good });
  const book = p.open();
  await book.load();
  assert.equal(book.state().book!.wish!.text, 'Peace at home');
  p.fail.cut = true;
  assert.equal(await book.savePage(page('a', 'x')), false);
  p.fail.cut = false;
  const after = p.open();
  await after.load();
  assert.equal(after.state().book!.wish!.text, 'Peace at home');
});

test('two quick saves keep both, without waiting for the first', async () => {
  const p = phone();
  const book = p.open();
  const all = await Promise.all([book.keepWish('A raise'), book.savePage(page('a', 'one')), book.savePage(page('b', 'two'))]);
  assert.deepEqual(all, [true, true, true]);
  assert.equal(book.state().book!.wish!.text, 'A raise');
  assert.deepEqual(book.state().book!.pages.map(x => x.id), ['b', 'a']);
});

test('empty words: no wish is made, and a page never loses its words to an emptied box', async () => {
  const p = phone();
  const book = p.open();
  assert.equal(await book.keepWish('   '), false);
  assert.equal(p.files.size, 0);
  await book.savePage(page('a', 'Kept words'));
  assert.equal(await book.savePage(page('a', '  ')), true);
  await book.load();
  assert.equal(book.state().book!.pages[0].text, 'Kept words');
});

test('lengths, emoji and saving the same page again', async () => {
  const p = phone();
  const book = p.open();
  await book.keepWish('x'.repeat(WISH_MAX + 20));
  assert.equal(book.state().book!.wish!.text.length, WISH_MAX);
  // The limit falls in the middle of an emoji: the whole emoji goes, never half of it.
  await book.keepWish(`${'x'.repeat(WISH_MAX - 1)}🏡`);
  assert.equal(book.state().book!.wish!.text, 'x'.repeat(WISH_MAX - 1));
  await book.keepWish('Soft mornings ☀️🏡');
  assert.equal(book.state().book!.wish!.text, 'Soft mornings ☀️🏡');
  await book.savePage(page('a', 'y'.repeat(PAGE_MAX + 5)));
  await book.savePage(page('a', 'shorter now'));
  assert.equal(book.state().book!.pages.length, 1);
  assert.equal(book.state().book!.pages[0].text, 'shorter now');
  assert.ok(book.state().book!.pages[0].savedAt > book.state().book!.pages[0].at, 'the first day it was written is kept');
});

test('changing a word keeps the same wish; letting it go deletes the wish and keeps her pages', async () => {
  const p = phone();
  const book = p.open();
  await book.keepWish('A porch');
  const id = book.state().book!.wish!.id;
  await book.savePage(page('a', 'page'));
  await book.keepWish('A wide porch');
  assert.equal(book.state().book!.wish!.id, id);
  assert.equal(await book.letGo(), true);
  assert.equal(book.state().book!.wish, null);
  assert.equal(book.state().book!.pages.length, 1);
  assert.ok(![...p.files.values()].some(text => /porch/i.test(text)), 'a wish let go is in no file');
  await book.keepWish('A garden');
  assert.notEqual(book.state().book!.wish!.id, id);
  assert.equal(book.state().book!.pages[0].wishId, id);
  assert.equal(await book.deletePage('a'), true);
  assert.equal(book.state().book!.pages.length, 0);
});

test('letting go deletes a wish set aside before it too, and a failed save keeps the one she has', async () => {
  const p = phone({ 'my-wish.json': JSON.stringify({ v: 1, wish: { id: 'w1', text: 'A wide porch', at: 2 }, past: [{ id: 'w0', text: 'An old porch', at: 1 }], pages: [] }) });
  const book = p.open();
  p.fail.full = true;
  assert.equal(await book.letGo(), false);
  assert.match(p.files.get('my-wish.json')!, /A wide porch/);
  p.fail.full = false;
  assert.equal(await book.letGo(), true);
  assert.ok(![...p.files.values()].some(text => /porch/i.test(text)), 'neither wish is left in any file');
});

test('rows this build does not understand are written back untouched', async () => {
  const odd = { kind: 'something newer' };
  const p = phone({ 'my-wish.json': JSON.stringify({ v: 1, wish: { shape: 'new' }, pages: [odd], extra: 1 }) });
  const book = p.open();
  await book.keepWish('Home');
  await book.savePage(page('a', 'words'));
  const saved = JSON.parse(p.files.get('my-wish.json')!);
  assert.deepEqual(saved.pages[0], odd);
  assert.deepEqual(saved.past, [{ shape: 'new' }]);
  assert.equal(saved.extra, 1);
});

test('the wish is asked on a Mindset first run only, and never in the small hours', () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 22, h, m);
  assert.equal(asksForWish('mindset', true, at(22, 40)), true);
  assert.equal(asksForWish('mindset', true, at(23, 59)), true);
  assert.equal(asksForWish('mindset', true, at(0, 0)), false);
  assert.equal(asksForWish('mindset', true, at(3, 0)), false);
  assert.equal(asksForWish('mindset', true, at(4, 59)), false);
  assert.equal(asksForWish('mindset', true, at(5, 0)), true);
  assert.equal(asksForWish('mindset', false, at(22, 40)), false, 'changing journeys in Settings never asks');
  assert.equal(asksForWish('faith', true, at(22, 40)), false);
});

test('a starter swaps the opening words and keeps hers; a starter alone is not a line', () => {
  const list = (words: object) => ['have', 'am', 'love', 'thanks', 'learning', 'allowed', 'ready'].map(k => (words as Record<string, string>)[`wish.now.${k}`]);
  const starters = list(en);
  assert.equal(withStarter('', 'I have…', starters), 'I have ');
  assert.equal(withStarter('a blue door', 'I have…', starters), 'I have a blue door');
  assert.equal(withStarter('I have a blue door', 'I am…', starters), 'I am a blue door');
  // "I am" opens "I am allowed" only as a whole word.
  assert.equal(withStarter('Iceland in June', 'I am…', starters), 'I am Iceland in June');
  assert.equal(isBareStarter('', starters), true);
  assert.equal(isBareStarter('I have ', starters), true);
  assert.equal(isBareStarter('I have a blue door', starters), false);
  // Chinese takes no space after the opening words.
  const han = list(zh);
  const first = han[0].replace(/…$/, '');
  assert.equal(withStarter('蓝色的门', han[0], han), `${first}蓝色的门`);
  assert.equal(isBareStarter(first, han), true);
});

test('every language is offered the wish in its own words; a held one is not, and one she saved is never hidden', () => {
  release.privacyWordsPublic = true;
  const on = (language: 'en' | 'es' | 'ko' | 'zh-Hans' | 'zh-Hant') => ({ ...initial, door: 'mindset' as const, language });
  const nothing = { book: { wish: null, pages: [], seen: [], monthly: null, letters: [], letterDraft: '' }, failed: false };
  const wished = { book: { wish: { id: 'w', text: 'A porch', at: 1 }, pages: [], seen: [], monthly: null, letters: [], letterDraft: '' }, failed: false };
  const written = { book: { wish: null, pages: [{ id: 'a', wishId: null, prompt: 0, text: 'warm keys', at: 1, savedAt: 1 }], seen: [], monthly: null, letters: [], letterDraft: '' }, failed: false };
  for (const language of ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'] as const) {
    assert.equal(wishOffered(on(language)), true, language);
    assert.equal(wishShown(on(language), nothing), true, language);
    assert.equal(wishLanguage(language), language, language);
    assert.equal(wishHope(on(language), wished), 'A porch', language);
  }
  release.privacyWordsPublic = false;
  assert.equal(wishShown(on('en'), { book: null, failed: false }), null, 'not read yet is not "nothing saved"');
  assert.equal(wishShown(on('en'), { book: null, failed: true }), true, 'unreadable is never taken for empty');
  release.privacyWordsPublic = true;
  HELD_LANGUAGES.push('ko');
  try {
    assert.equal(wishOffered(on('ko')), false);
    assert.equal(wishShown(on('ko'), nothing), false);
    assert.equal(wishShown(on('ko'), wished), true);
    assert.equal(wishShown(on('ko'), written), true);
    assert.equal(wishShown(on('ko'), { book: { wish: null, pages: [], seen: [{ id: 's', wishId: null, text: 'TEST', at: 1 }], monthly: null, letters: [], letterDraft: '' }, failed: false }), true);
    // A sealed letter or an unfinished one is something of hers on the phone too: she must be able to reach it and delete it.
    assert.equal(wishShown(on('ko'), { book: { ...nothing.book, letters: [{ id: 'l', text: 'TEST', at: 1, opensOn: '2027-01-01', wishId: null }] }, failed: false }), true, 'letter');
    assert.equal(wishShown(on('ko'), { book: { ...nothing.book, letterDraft: 'TEST' }, failed: false }), true, 'draft');
    assert.equal(wishShown(on('ko'), { book: null, failed: false }), null, 'not read yet is not "nothing saved"');
    assert.equal(wishShown(on('ko'), { book: null, failed: true }), true, 'unreadable is never taken for empty');
    assert.equal(wishLanguage('ko'), 'en', 'what shows is all one language');
    assert.equal(wishHope(on('ko'), wished), undefined, 'Own night is not handed her wish from a held language');
    assert.equal(wishOffered(on('en')), true);
  } finally {
    HELD_LANGUAGES.pop();
  }
  release.privacyWordsPublic = shipped;
});

test('My wish is offered exactly when both public privacy pages cover it; with the hold on nobody is offered it, and a saved wish still shows', () => {
  const words = ['../legal/privacy.md', '../legal/es/privacidad.md'].map(path => readFileSync(path, 'utf8'));
  const covered = words.every(text => /My wish/.test(text));
  assert.equal(shipped, covered, 'release.privacyWordsPublic is on exactly when the privacy words are public in both languages');
  const english = { ...initial, door: 'mindset' as const, language: 'en' as const };
  release.privacyWordsPublic = false;
  assert.equal(wishOffered(english), false);
  assert.equal(wishShown(english, { book: { wish: null, pages: [], seen: [], monthly: null, letters: [], letterDraft: '' }, failed: false }), false);
  assert.equal(wishShown(english, { book: { wish: { id: 'w', text: 'TEST', at: 1 }, pages: [], seen: [], monthly: null, letters: [], letterDraft: '' }, failed: false }), true);
  release.privacyWordsPublic = shipped;
});
