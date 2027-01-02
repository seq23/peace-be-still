// Clearing her saved nights (Write your own night) deletes nights and recordings only. Her wish, its pages and her
// counts for the ways live in the same backup-excluded folder, and clearing nights must not take them.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';

const Module = require('node:module');
let entries: string[] = [];
let exists = true;

class Directory {
  uri: string;
  constructor(base: string, name: string) { this.uri = `${base}/${name}`; }
  get exists() { return exists; }
  create() { exists = true; }
  list() {
    return entries.map(name => ({ name, delete: () => { entries = entries.filter(n => n !== name); } }));
  }
}

const native: Record<string, unknown> = {
  'expo-file-system': { Directory, Paths: { document: 'file:///doc' } },
  'expo-modules-core': { requireOptionalNativeModule: () => null },
  'react-native': { Platform: { OS: 'ios' } },
};
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  if (request in native) return native[request];
  return load.call(this, request, ...rest);
};

const { BOARD_FOLDER, DECLARATIONS_FOLDER, emptyNightsFolder, LOCK_FILE, WAYS_FILE, WISH_FILE } = require('../src/ownNight/folder') as typeof import('../src/ownNight/folder');

test('clearing saved nights deletes nights and recordings, never her wish, her counts, her board, her declarations or the parent lock', () => {
  const kept = [WISH_FILE, `${WISH_FILE}.tmp`, WAYS_FILE, `${WAYS_FILE}.tmp`, BOARD_FOLDER, DECLARATIONS_FOLDER, LOCK_FILE, `${LOCK_FILE}.tmp`];
  entries = ['nights.json', 'night-2026-12-23.m4a', 'own-take.caf', ...kept];
  emptyNightsFolder();
  assert.deepEqual(entries, kept);
});

test('clearing with no folder does nothing', () => {
  exists = false;
  entries = ['nights.json'];
  emptyNightsFolder();
  assert.deepEqual(entries, ['nights.json']);
  exists = true;
});
