// My board's list (../src/board/book.ts) on a fake phone, and who sees it (../src/board/open.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBoard, FREE_BOARD, type BoardStorage } from '../src/board/book';
import { boardOffered, boardRelease, boardShown } from '../src/board/open';
import { canUse } from '../src/gates';
import type { Settings } from '../src/model';
import { release } from '../src/wish/open';

function fakePhone(start: { list?: string | null; files?: string[] } = {}) {
  const phone = {
    list: start.list ?? null as string | null,
    files: new Set(start.files ?? []),
    readFails: false, writeFails: false, listFails: false, prepareFails: false,
    badPictures: new Set<string>(),
  };
  const storage: BoardStorage = {
    async read() { if (phone.readFails) throw new Error('READ'); return phone.list; },
    async write(text) { if (phone.writeFails) throw new Error('WRITE'); phone.list = text; },
    async prepare() { if (phone.prepareFails) throw new Error('BACKUP_EXCLUDE_FAILED'); },
    async keep(uri, name) { phone.files.add(name); if (phone.badPictures.has(uri)) throw new Error('DECODE'); },
    async files() { if (phone.listFails) throw new Error('LIST'); return [...phone.files]; },
    async remove(name) { phone.files.delete(name); },
  };
  let n = 0;
  const board = createBoard(storage, () => 1000, () => `p-${++n}.jpg`);
  const named = () => (phone.list ? (JSON.parse(phone.list).photos as { file: string }[]).map(p => p.file) : []);
  return { phone, board, named };
}
const list = (...files: string[]) => JSON.stringify({ v: 1, photos: files.map(file => ({ file, at: 1 })) });
const picked = (n: number) => Array.from({ length: n }, (_, i) => `file:///picked/${i + 1}`);
const shown = (board: ReturnType<typeof fakePhone>['board']) => board.state().photos?.map(p => p.file);

test('six pictures go on in the order picked, and no more than the room there is', async () => {
  const { board, named, phone } = fakePhone();
  assert.equal(FREE_BOARD, 6);
  assert.deepEqual(await board.add(picked(8), FREE_BOARD), { added: 6, missed: 0, saved: true });
  assert.deepEqual(named(), [1, 2, 3, 4, 5, 6].map(i => `p-${i}.jpg`));
  assert.equal(phone.files.size, 6);
  assert.deepEqual(await board.add(picked(1), FREE_BOARD), { added: 0, missed: 0, saved: true });
  assert.equal(named().length, 6);
});

test('a plan holds more than six, and pictures past six stay after it ends', async () => {
  const { board, named } = fakePhone();
  await board.add(picked(9), Infinity);
  assert.equal(named().length, 9);
  await board.add(picked(1), FREE_BOARD);
  await board.load();
  assert.equal(shown(board)?.length, 9);
  assert.equal(await board.remove('p-1.jpg'), true);
  assert.equal(named().length, 8);
});

test('a picture the phone cannot copy is counted, its half copy deleted, and the rest still go on', async () => {
  const { board, named, phone } = fakePhone();
  phone.badPictures.add('file:///picked/2');
  assert.deepEqual(await board.add(picked(3), FREE_BOARD), { added: 2, missed: 1, saved: true });
  assert.deepEqual(named(), ['p-1.jpg', 'p-3.jpg']);
  assert.deepEqual([...phone.files], ['p-1.jpg', 'p-3.jpg']);
});

test('a list that cannot be saved is said, and no picture already on the board is lost', async () => {
  const { board, phone } = fakePhone({ list: list('p-old.jpg'), files: ['p-old.jpg'] });
  phone.writeFails = true;
  assert.deepEqual(await board.add(picked(2), FREE_BOARD), { added: 0, missed: 0, saved: false });
  assert.equal(await board.remove('p-old.jpg'), false);
  assert.equal(await board.removeAll(), false);
  assert.equal(phone.list, list('p-old.jpg'));
  assert.ok(phone.files.has('p-old.jpg'));
});

test('when nothing may be saved, no picture is copied and it is not blamed on the pictures', async () => {
  const { phone, board } = fakePhone();
  phone.prepareFails = true;
  assert.deepEqual(await board.add(picked(2), FREE_BOARD), { added: 0, missed: 0, saved: false });
  assert.equal(phone.files.size, 0);
  assert.equal(phone.list, null);
});

test('an unreadable list is unknown: nothing is deleted or written over', async () => {
  for (const broken of ['{"v":1,"photos":[', '{"v":2,"photos":[]}', 'null']) {
    const { board, phone } = fakePhone({ list: broken, files: ['p-keep.jpg'] });
    await board.load();
    assert.deepEqual(board.state(), { photos: null, ready: false, failed: true }, broken);
    assert.equal((await board.add(picked(1), FREE_BOARD)).saved, false);
    assert.equal(await board.removeAll(), false);
    assert.equal(phone.list, broken);
    assert.deepEqual([...phone.files], ['p-keep.jpg']);
  }
  const { board, phone } = fakePhone({ list: list('p-keep.jpg'), files: ['p-keep.jpg', 'p-other.jpg'] });
  phone.readFails = true;
  await board.load();
  assert.equal(board.state().failed, true);
  assert.equal(phone.files.size, 2);
});

test('a missing list deletes no picture; a saved list sweeps only its own unnamed ones', async () => {
  const bare = fakePhone({ files: ['p-1.jpg'] });
  await bare.board.load();
  assert.deepEqual([...bare.phone.files], ['p-1.jpg']);
  const { board, phone } = fakePhone({ list: list('p-kept.jpg'), files: ['p-kept.jpg', 'p-gone.jpg', 'board.json', 'mine.jpg'] });
  await board.load();
  assert.deepEqual([...phone.files], ['p-kept.jpg', 'board.json', 'mine.jpg']);
});

test('remove and remove all delete only the board\'s own copies, and keep rows this build does not know', async () => {
  const newer = { file: '../my-wish.json', at: 1 };
  const { board, phone } = fakePhone({ list: JSON.stringify({ v: 1, photos: [newer, { file: 'p-a.jpg', at: 1 }, { file: 'p-b.jpg', at: 1 }] }), files: ['p-a.jpg', 'p-b.jpg'] });
  await board.load();
  assert.deepEqual(shown(board), ['p-a.jpg', 'p-b.jpg']);
  await board.remove('p-a.jpg');
  assert.deepEqual([...phone.files], ['p-b.jpg']);
  await board.removeAll();
  assert.deepEqual([...phone.files], []);
  assert.deepEqual(JSON.parse(phone.list!).photos, [newer]);
});

test('move goes one place earlier or later and stops at the ends', async () => {
  const unknown = { later: true };
  const { board, phone } = fakePhone({ list: JSON.stringify({ v: 1, photos: [{ file: 'p-a.jpg', at: 1 }, unknown, { file: 'p-b.jpg', at: 1 }, { file: 'p-c.jpg', at: 1 }] }) });
  await board.move('p-b.jpg', -1);
  assert.deepEqual(shown(board), ['p-b.jpg', 'p-a.jpg', 'p-c.jpg']);
  assert.deepEqual(JSON.parse(phone.list!).photos[1], unknown);
  await board.move('p-b.jpg', -1);
  await board.move('p-c.jpg', 1);
  await board.move('p-none.jpg', 1);
  assert.deepEqual(shown(board), ['p-b.jpg', 'p-a.jpg', 'p-c.jpg']);
});

test('two quick adds never write over each other', async () => {
  const { board, named } = fakePhone();
  await Promise.all([board.add(picked(2), FREE_BOARD), board.add(picked(2), FREE_BOARD)]);
  assert.equal(named().length, 4);
});

const settings = (over: Partial<Settings> = {}): Settings => ({ door: 'mindset', age: 'adult', ageSetAt: 0, voice: 'plain', language: 'en', journey: 'living-in-the-end', ...over } as Settings);

test('the board is offered to nobody while it is held, and pictures already on it always show', () => {
  const was = { wish: release.privacyWordsPublic, board: boardRelease.boardWordsPublic };
  try {
    release.privacyWordsPublic = true;
    boardRelease.boardWordsPublic = false;
    assert.equal(boardOffered(settings(), true), false);
    assert.equal(boardShown(settings(), { photos: [], failed: false }, true), false);
    assert.equal(boardShown(settings(), { photos: null, failed: false }, true), null);
    assert.equal(boardShown(settings(), { photos: null, failed: true }, true), true);
    assert.equal(boardShown(settings(), { photos: [{ file: 'p-a.jpg', at: 1 }], failed: false }, false), true);
    boardRelease.boardWordsPublic = true;
    assert.equal(boardOffered(settings(), true), true);
    assert.equal(boardOffered(settings(), false), false);
    // No language is held since 23 Dec 2026 (src/wish/open.ts), so the board follows My wish to Korean phones.
    assert.equal(boardOffered(settings({ language: 'ko' }), true), true);
    release.privacyWordsPublic = false;
    assert.equal(boardOffered(settings(), true), false);
  } finally {
    release.privacyWordsPublic = was.wish;
    boardRelease.boardWordsPublic = was.board;
  }
});

test('more than six pictures is inside the paid plans', () => {
  assert.equal(canUse('bigBoard', { paid: false, age: 'adult' }), false);
  assert.equal(canUse('bigBoard', { paid: true, age: 'adult' }), true);
});

test('the board ships on', () => assert.equal(boardRelease.boardWordsPublic, true));

test('a child, and an age not yet given, is never offered the board; a picture already kept still shows', () => {
  const was = release.privacyWordsPublic;
  try {
    release.privacyWordsPublic = true;
    assert.equal(boardOffered(settings({ age: 'adult' }), true), true);
    assert.equal(boardOffered(settings({ age: 'teen' }), true), true);
    assert.equal(boardOffered(settings({ age: 'adult', saidChild: true }), true), false, 'said under 13 in chat');
    for (const age of ['child', null] as const) {
      assert.equal(boardOffered(settings({ age }), true), false, String(age));
      assert.equal(boardShown(settings({ age }), { photos: [], failed: false }, true), false, String(age));
      assert.equal(boardShown(settings({ age }), { photos: [{ file: 'p-a.jpg', at: 1 }], failed: false }, true), true, String(age));
    }
  } finally { release.privacyWordsPublic = was; }
});
