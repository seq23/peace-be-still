// Declarations in her own voice (src/ownVoice/declarations.ts): a recording is lost only when she deletes it or
// records the same words again, and never while the list that would still name it has not been saved.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createDeclarations, isDeclarationRef, type Spoken } from '../src/ownVoice/declarations';
import { DECLARATIONS_MAX, RECORDING_MAX_SECONDS } from '../src/ownNight/limits';

const today: Spoken = { door: 'faith', words: 'I am held today.', passage: 'Psalm 23:1' };
const take = (n: number) => `declarations/take-${n}.m4a`;

function phone() {
  const state = { raw: null as string | null, files: new Set<string>(), readFails: false, writeFails: false, deleteFails: false, removedAll: 0, clock: 1000 };
  const store = createDeclarations({
    async read() { if (state.readFails) throw new Error('READ'); return state.raw; },
    async write(text) { if (state.writeFails) throw new Error('FULL'); state.raw = text; },
  }, async ref => { if (state.deleteFails) throw new Error('BUSY'); state.files.delete(ref); },
  () => [...state.files],
  async () => { state.removedAll++; state.files.clear(); state.raw = null; },
  () => ++state.clock);
  const record = (spoken: Spoken, n: number, seconds = 12) => { state.files.add(take(n)); return store.save(spoken, take(n), seconds); };
  return { state, store, record };
}

test('a recording is saved with its words and listed oldest first', async () => {
  const { store, record } = phone();
  await record(today, 1);
  await record({ door: 'faith', words: 'Be still.' }, 2);
  assert.deepEqual((await store.list())!.map(d => [d.words, d.recording]), [['I am held today.', take(1)], ['Be still.', take(2)]]);
});

test('recording the same words again replaces the old file, only after the new list is saved', async () => {
  const { state, store, record } = phone();
  await record(today, 1);
  state.writeFails = true;
  assert.deepEqual(await record(today, 2), { ok: false, reason: 'failed' });
  assert.ok(state.files.has(take(1)), 'the old recording stays when the list cannot be written');
  state.writeFails = false;
  await record(today, 3);
  assert.equal(state.files.has(take(1)), false);
  assert.deepEqual((await store.list())!.map(d => d.recording), [take(3)]);
});

test('the same words behind the other door are another recording', async () => {
  const { store, record } = phone();
  await record(today, 1);
  await record({ ...today, door: 'mindset' }, 2);
  assert.equal((await store.list())!.length, 2);
});

test('a full door refuses a new one and keeps every recording; the other door and a re-record still save', async () => {
  const { state, store, record } = phone();
  for (let i = 0; i < DECLARATIONS_MAX; i++) await record({ door: 'faith', words: `Line ${i}` }, i);
  assert.deepEqual(await record({ door: 'faith', words: 'One more' }, 100), { ok: false, reason: 'full' });
  assert.ok(state.files.has(take(0)));
  assert.equal((await record({ door: 'faith', words: 'Line 0' }, 101)).ok, true);
  assert.equal((await record({ door: 'mindset', words: 'Mine' }, 102)).ok, true);
  assert.equal((await store.list())!.length, DECLARATIONS_MAX + 1);
});

test('two saves at once keep both', async () => {
  const { store, record } = phone();
  await Promise.all([record(today, 1), record({ door: 'faith', words: 'Be still.' }, 2)]);
  assert.equal((await store.list())!.length, 2);
});

test('delete removes the file and the row; a file that will not delete stays listed', async () => {
  const { state, store, record } = phone();
  await record(today, 1);
  const id = (await store.list())![0].id;
  state.deleteFails = true;
  assert.deepEqual(await store.remove(id), { ok: false, reason: 'failed' });
  assert.equal((await store.list())!.length, 1);
  state.deleteFails = false;
  assert.deepEqual(await store.remove(id), { ok: true, list: [] });
  assert.equal(state.files.size, 0);
});

test('the sweep deletes only files no row names, and nothing when the list is missing or unreadable', async () => {
  const { state, store, record } = phone();
  state.files.add(take(9));
  await store.sweep();
  assert.ok(state.files.has(take(9)), 'no list yet: nothing is deleted');
  await record(today, 1);
  const good = state.raw;
  state.raw = '[{"recording":"declarations/take-1.m4a"';
  await store.sweep();
  state.readFails = true;
  await store.sweep();
  assert.equal(state.files.size, 2);
  state.readFails = false;
  state.raw = good;
  await store.sweep();
  assert.deepEqual([...state.files], [take(1)]);
});

test('a row this version cannot read is written back as it was, and its file is not swept', async () => {
  const { state, store, record } = phone();
  const newer = { id: 'x', door: 'faith', recording: take(7), shape: 'newer' };
  state.raw = JSON.stringify([newer]);
  state.files.add(take(7));
  await record(today, 1);
  await store.sweep();
  assert.ok(state.files.has(take(7)));
  assert.deepEqual(JSON.parse(state.raw!).filter((row: { id: string }) => row.id === 'x'), [newer]);
});

test('an unreadable list is unknown, not empty; clearing it is her choice and leaves a readable list alone', async () => {
  const { state, store, record } = phone();
  await record(today, 1);
  assert.equal((await store.clear()).ok, true);
  assert.equal(state.removedAll, 0);
  state.raw = '{';
  assert.equal(await store.list(), null);
  assert.equal((await record(today, 2)).ok, false);
  assert.equal(state.raw, '{', 'a save never overwrites a list it cannot read');
  assert.deepEqual(await store.clear(), { ok: true, list: [] });
  assert.equal(state.removedAll, 1);
});

test('only our own files and lengths are saved', async () => {
  const { store } = phone();
  for (const ref of ['../nights.json', 'declarations/../x.m4a', '/tmp/x.m4a', 'declarations/x.txt'])
    assert.deepEqual(await store.save(today, ref, 5), { ok: false, reason: 'invalid' }, ref);
  assert.deepEqual(await store.save(today, take(1), RECORDING_MAX_SECONDS + 1), { ok: false, reason: 'invalid' });
  assert.deepEqual(await store.save(today, take(1), 0), { ok: false, reason: 'invalid' });
  assert.equal((await store.save(today, take(1), RECORDING_MAX_SECONDS)).ok, true);
  assert.equal(isDeclarationRef('declarations/take-1.m4a'), true);
});
