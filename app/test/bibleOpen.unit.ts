// The first open of a bundled Bible, run through the app's own open.ts and index.ts against stand-ins for the three
// native modules. The stand-ins behave as the real ones do where it matters here: copy and move finish later
// (expo-file-system), opening a missing file creates an empty one and a connection is shared by path unless a new one is
// asked for (expo-sqlite). The files are real SQLite files.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { keepReading, VERSE_AGAIN_MS, VERSE_RETRY_MS } from '../src/bible/core';

const Module = require('node:module');
const root = mkdtempSync(join(tmpdir(), 'bible-open-'));
// Each run copies the whole Bible several times: removed when the run ends, failed or not.
process.on('exit', () => rmSync(root, { recursive: true, force: true }));
const bundled = join(process.cwd(), 'src/bible/data/cuvs.db');
const nativeWork = () => new Promise(done => setTimeout(done, 1));

const phone = {
  documents: '',
  source: bundled,
  copies: 0,
  failCopy: false,
  connections: new Map<string, { db: DatabaseSync; refs: number }>(),
  open: 0,
};

class Directory {
  path: string;
  constructor(base: string, name: string) { this.path = join(base, name); }
  get uri() { return pathToFileURL(`${this.path}/`).href; }
  create() { mkdirSync(this.path, { recursive: true }); }
}

class File {
  path: string;
  constructor(base: string | Directory, name?: string) { this.path = base instanceof Directory ? join(base.path, name!) : base; }
  get exists() { return existsSync(this.path); }
  async copy(to: File, options?: { overwrite?: boolean }) {
    phone.copies++;
    // Native code takes both paths when it is called; a later move of either object does not change them.
    const source = this.path;
    const destination = to.path;
    if (options?.overwrite) rmSync(destination, { force: true });
    await nativeWork();
    if (existsSync(destination)) throw new Error(`File exists: ${destination}`);
    const bytes = readFileSync(source);
    writeFileSync(destination, bytes.subarray(0, bytes.length >> 1));
    await nativeWork();
    if (phone.failCopy) throw new Error('No space left on device');
    appendFileSync(destination, bytes.subarray(bytes.length >> 1));
  }
  async move(to: File, options?: { overwrite?: boolean }) {
    await nativeWork();
    if (options?.overwrite) rmSync(to.path, { force: true });
    renameSync(this.path, to.path);
    this.path = to.path;
  }
}

async function openDatabaseAsync(name: string, options: { useNewConnection?: boolean } | undefined, directory: string) {
  await nativeWork();
  const path = join(directory, name);
  let held = options?.useNewConnection ? undefined : phone.connections.get(path);
  if (!held) {
    held = { db: new DatabaseSync(path), refs: 0 };
    if (!options?.useNewConnection) phone.connections.set(path, held);
  }
  const connection = held;
  connection.refs++;
  phone.open++;
  return {
    getFirstAsync: async (sql: string) => connection.db.prepare(sql).get() ?? null,
    getAllAsync: async (sql: string, params: (string | number)[] = []) => connection.db.prepare(sql).all(...params),
    closeAsync: async () => {
      phone.open--;
      if (--connection.refs) return;
      connection.db.close();
      if (phone.connections.get(path) === connection) phone.connections.delete(path);
    },
  };
}

const native: Record<string, unknown> = {
  'expo-asset': { Asset: { loadAsync: async () => [{ localUri: phone.source }] } },
  'expo-file-system': { Directory, File, Paths: { get document() { return phone.documents; } } },
  'expo-sqlite': { openDatabaseAsync },
};
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  if (request in native) return native[request];
  if (request.endsWith('.db')) return 1;
  return load.call(this, request, ...rest);
};

/** A new install, or a new launch of the app over what is already on the phone. */
function launch(documents = mkdtempSync(join(root, 'phone-'))) {
  Object.assign(phone, { documents, source: bundled, copies: 0, failCopy: false, open: 0 });
  for (const key of Object.keys(require.cache)) if (/[\\/]src[\\/]bible[\\/]/.test(key)) delete require.cache[key];
  const app = require('../src/bible') as typeof import('../src/bible');
  const device = join(documents, 'bible', 'cuvs.db');
  return { bible: () => app.bible('CUVS'), device, documents };
}

/** The verse the screen would show; throws when the Bible cannot be read. */
async function reads(app: ReturnType<typeof launch>) {
  const verse = await (await app.bible()).verse('John', 3, 16);
  assert.ok(verse && verse.text.length > 10, 'the verse is there');
}

/** The bundled file as it would be on the phone, changed by `change`. */
function onPhone(app: ReturnType<typeof launch>, change: (bytes: Buffer) => Buffer | void = () => {}) {
  mkdirSync(join(app.documents, 'bible'), { recursive: true });
  const bytes = readFileSync(bundled);
  writeFileSync(app.device, change(bytes) ?? bytes);
}

function setVersion(path: string, version: string) {
  const db = new DatabaseSync(path);
  db.prepare("UPDATE meta SET value = ? WHERE key = 'version'").run(version);
  db.close();
}

const isBundled = (path: string) => readFileSync(path).equals(readFileSync(bundled));

test('a first open on a new install ends with the whole Bible', async () => {
  const app = launch();
  await reads(app);
  assert.ok(isBundled(app.device), 'the device copy is the bundled file, byte for byte');
  assert.equal(existsSync(`${app.device}.part`), false);
});

test('an empty file already at the Bible’s name (what a failed first open left) is replaced', async () => {
  const app = launch();
  onPhone(app, () => Buffer.alloc(0));
  await reads(app);
  assert.ok(isBundled(app.device));
});

test('a half-copied file left by a killed launch is replaced, and so is a half-written temporary one', async () => {
  for (const keep of [0.5, 0.001]) {
    const app = launch();
    onPhone(app, bytes => bytes.subarray(0, Math.floor(bytes.length * keep)));
    writeFileSync(`${app.device}.part`, readFileSync(bundled).subarray(0, 4096));
    await reads(app);
    assert.ok(isBundled(app.device), `${keep} of the file`);
    assert.equal(existsSync(`${app.device}.part`), false);
  }
});

test('a file of the right size with a damaged page is replaced, though its version still reads', async () => {
  const app = launch();
  onPhone(app, bytes => { bytes.fill(0x5a, bytes.length - 8 * 4096, bytes.length - 4 * 4096); });
  const damaged = new DatabaseSync(app.device, { readOnly: true });
  assert.ok(damaged.prepare("SELECT value FROM meta WHERE key = 'version'").get(), 'the version alone would pass it');
  damaged.close();
  await reads(app);
  assert.ok(isBundled(app.device));
});

test('a good file already there is used as it is, never copied over', async () => {
  const app = launch();
  onPhone(app);
  const before = statSync(app.device).ino;
  await reads(app);
  assert.equal(phone.copies, 0);
  assert.equal(statSync(app.device).ino, before);
});

test('two opens at once share one copy, and both read', async () => {
  const app = launch();
  await Promise.all([reads(app), reads(app)]);
  assert.equal(phone.copies, 1);
  assert.equal(await app.bible(), await app.bible());
});

test('an older file is replaced, even while a connection from before a reload still holds it', async () => {
  const app = launch();
  onPhone(app);
  setVersion(app.device, '0-old');
  const beforeReload = await openDatabaseAsync('cuvs.db', undefined, join(app.documents, 'bible'));
  await reads(app);
  assert.ok(isBundled(app.device));
  await beforeReload.closeAsync();
});

test('a copy that fails leaves the old file alone, and the next try works without a restart', async () => {
  const app = launch();
  onPhone(app);
  setVersion(app.device, '0-old');
  const old = readFileSync(app.device);
  phone.failCopy = true;
  await assert.rejects(app.bible(), /No space left/);
  assert.ok(readFileSync(app.device).equals(old), 'the old file is still whole');
  phone.failCopy = false;
  await reads(app);
  assert.ok(isBundled(app.device));
});

test('a bundled file that is not the expected version is an error, never read', async () => {
  const app = launch();
  phone.source = join(root, 'wrong.db');
  writeFileSync(phone.source, readFileSync(bundled));
  setVersion(phone.source, '0-old');
  await assert.rejects(app.bible(), /expected 1-/);
  assert.equal(phone.open, 0, 'nothing is left open on a file that will not do');
});

test('a screen left open gets its verse when a later try works', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const settle = () => new Promise<void>(done => setImmediate(done));
  const shown: (string | null)[] = [];
  let reading = 0;
  const working = VERSE_RETRY_MS.length + 3;
  const stop = keepReading(async () => { if (++reading < working) throw new Error('not yet'); return 'words'; }, value => shown.push(value));
  for (const wait of VERSE_RETRY_MS) { await settle(); t.mock.timers.tick(wait); }
  await settle();
  assert.deepEqual(shown, [null], 'could not be loaded, after the quick tries');
  for (let i = 0; i < 2; i++) { t.mock.timers.tick(VERSE_AGAIN_MS); await settle(); }
  assert.equal(shown.at(-1), 'words');
  assert.equal(reading, working);
  t.mock.timers.tick(VERSE_AGAIN_MS * 3);
  await settle();
  assert.equal(reading, working, 'a read that worked is not repeated');
  stop();
});

test('a card that leaves the screen stops trying', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const settle = () => new Promise<void>(done => setImmediate(done));
  let reading = 0;
  const stop = keepReading(async () => { reading++; throw new Error('no'); }, () => {});
  await settle();
  stop();
  t.mock.timers.tick(VERSE_AGAIN_MS * 3);
  await settle();
  assert.equal(reading, 1);
});
