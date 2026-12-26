import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readTwice } from '../src/player/readTwice';

const never = () => new AbortController().signal;

test('one failed read is tried again, and the list still shows', async () => {
  let reads = 0;
  assert.equal(await readTwice(async () => { if (++reads === 1) throw new Error('dropped'); return 'list'; }, never()), 'list');
  assert.equal(reads, 2);
});

test('a read that hangs is stopped in time and tried again', async () => {
  let reads = 0;
  const hang = (signal: AbortSignal) => new Promise<string>((_, no) => signal.addEventListener('abort', () => no(new Error('timed out'))));
  assert.equal(await readTwice(signal => ++reads === 1 ? hang(signal) : Promise.resolve('list'), never(), 20), 'list');
});

test('two failures are the caller\'s to show, never a third read', async () => {
  let reads = 0;
  await assert.rejects(readTwice(async () => { reads++; throw new Error('down'); }, never()), /down/);
  assert.equal(reads, 2);
});

test('a screen she has left is not read again', async () => {
  let reads = 0;
  const left = new AbortController();
  await assert.rejects(readTwice(async () => { reads++; left.abort(); throw new Error('left'); }, left.signal), /left/);
  assert.equal(reads, 1);
});
