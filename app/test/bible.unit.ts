import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import versions from '../src/bible/data/versions.json';
import { BOOKS, bookCode, createBible, displayRuns, formatReference, parseReference, splitTitle, startsParagraph, type Translation, type Verse } from '../src/bible/core';

// The committed eBible files are the one source; the app's SQLite files must hold them exactly.
const sources: Record<Translation, string> = { KJV: 'kjv', RV1909: 'rv1909', KRV: 'krv', CUVS: 'cuvs', CUVT: 'cuv' };
// The app's file for each (CUVT's eBible source is "cuv"; its app file is cuvt.db).
const dbs: Record<Translation, string> = { KJV: 'kjv', RV1909: 'rv1909', KRV: 'krv', CUVS: 'cuvs', CUVT: 'cuvt' };
// Verses in each edition's own numbering: 개역한글 and the 1919 和合本 join some verses the KJV counts apart, so
// a short count is the edition, never a lost verse (the stored text equals the source verse by verse below).
const VERSES: Record<Translation, number> = { KJV: 31102, RV1909: 31102, KRV: 31081, CUVS: 31032, CUVT: 31032 };
const canon = new Set(BOOKS.map(book => book.code));
function source(translation: Translation): Map<string, string> {
  const lines = gunzipSync(readFileSync(`../content/bible/${sources[translation]}_vpl.txt.gz`)).toString('utf8').replace(/^﻿/, '').split('\n');
  const verses = new Map<string, string>();
  for (const line of lines) {
    const match = line.match(/^([1-4A-Z]{3}) (\d+):(\d+) ?(.*)$/);
    if (match && canon.has(match[1])) verses.set(`${match[1]} ${match[2]}:${match[3]}`, match[4].trim());
  }
  return verses;
}
function open(translation: Translation) {
  const db = new DatabaseSync(`src/bible/data/${dbs[translation]}.db`, { readOnly: true });
  return { db, bible: createBible({ all: async <T>(sql: string, params: (string | number)[]) => db.prepare(sql).all(...params) as T[] }) };
}

// A different 200 every run; the seed is printed so a failure can be replayed with PBS_SEED.
const seed = Number(process.env.PBS_SEED ?? Date.now() % 2 ** 31);
function random(state: number) { return () => { state = (state * 1103515245 + 12345) % 2 ** 31; return state / 2 ** 31; }; }

for (const translation of ['KJV', 'RV1909', 'KRV', 'CUVS', 'CUVT'] as const) {
  test(`${translation}: every verse of the source equals the stored text, 66 books only`, () => {
    const { db } = open(translation);
    const expected = source(translation);
    const rows = db.prepare('SELECT book, chapter, verse, text FROM verses ORDER BY id').all() as Verse[];
    assert.equal(expected.size, VERSES[translation]);
    assert.equal(rows.length, expected.size);
    for (const row of rows) assert.equal(row.text, expected.get(`${row.book} ${row.chapter}:${row.verse}`), `${row.book} ${row.chapter}:${row.verse}`);
    const books = db.prepare('SELECT DISTINCT book FROM verses ORDER BY id').all() as { book: string }[];
    assert.deepEqual(books.map(row => row.book), BOOKS.map(book => book.code));
    assert.equal((db.prepare("SELECT value FROM meta WHERE key = 'version'").get() as { value: string }).value, versions[translation]);
  });

  test(`${translation}: 200 random verses read through the app's lookup equal the source (seed ${seed})`, async () => {
    const { bible } = open(translation);
    const expected = [...source(translation)];
    const next = random(seed + translation.length);
    for (let i = 0; i < 200; i++) {
      const [reference, text] = expected[Math.floor(next() * expected.length)];
      const [, book, chapter, verse] = reference.match(/^(\S+) (\d+):(\d+)$/)!;
      assert.equal((await bible.verse(book, Number(chapter), Number(verse)))?.text, text, `${reference} (PBS_SEED=${seed})`);
    }
  });
}

test('lookup takes names, USFM codes and file codes; unknown references return nothing', async () => {
  const kjv = open('KJV').bible;
  const john = '¶ For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.';
  for (const name of ['John', 'JHN', 'JOH', 'juan']) assert.equal((await kjv.verse(name, 3, 16))?.text, john, name);
  assert.equal(await kjv.verse('John', 3, 99), null);
  assert.equal(await kjv.verse('Tobit', 1, 1), null);
  assert.equal((await kjv.chapter('Psalm', 23)).length, 6);
  assert.deepEqual((await kjv.passage(parseReference('John 3:16-17')!)).map(v => v.verse), [16, 17]);
});

test('search ignores accents and case and ranks the closest verses first', async () => {
  const rv = open('RV1909').bible;
  const all = (await rv.search('corazon', 200)).map(v => v.text);
  assert.equal(all.length, 200);
  assert.ok(all.every(text => /coraz[oó]n/i.test(text)));
  assert.ok((await rv.search('Senor Jehova', 5)).every(v => /Señor/.test(v.text) && /Jehová/.test(v.text)));
  const kjv = open('KJV').bible;
  assert.equal((await kjv.search('loved world begotten', 1))[0]?.verse, 16);
  const still = await kjv.search('peace be still', 5);
  assert.deepEqual([still[0]?.book, still[0]?.chapter, still[0]?.verse], ['MAR', 4, 39], 'the words as typed come first');
  assert.equal(still.length, new Set(still.map(v => `${v.book} ${v.chapter}:${v.verse}`)).size, 'no verse twice');
  assert.ok(still.length > 1, 'verses with the words apart still follow');
  assert.deepEqual(await kjv.search('  "*()  '), []);
  await assert.doesNotReject(kjv.search('NEAR( OR NOT " ^', 3)); // typed text is never FTS5 syntax
});

test('without FTS5 (the web build) search scans text folded once per translation', async () => {
  const { db } = open('RV1909');
  const calls: string[] = [];
  const bible = createBible({ all: async <T>(sql: string, params: (string | number)[]) => {
    calls.push(sql);
    if (sql.includes('verses_fts')) throw new Error('no such module: fts5');
    return db.prepare(sql).all(...params) as T[];
  } });
  const found = await bible.search('corazon', 10);
  assert.equal(found.length, 10);
  assert.ok(found.every(v => /corazón/i.test(v.text)));
  const before = calls.length;
  const started = performance.now();
  const again = await bible.search('Senor Jehova', 5);
  const ms = performance.now() - started;
  assert.equal(calls.length, before, 'a second search reads nothing from SQLite');
  assert.ok(again.length === 5 && again.every(v => /señor/i.test(v.text) && /jehová/i.test(v.text)));
  console.log(`web fallback: second search ${ms.toFixed(1)} ms`);
  const king = open('KJV').db;
  const web = createBible({ all: async <T>(sql: string, params: (string | number)[]) => {
    if (sql.includes('verses_fts')) throw new Error('no such module: fts5');
    return king.prepare(sql).all(...params) as T[];
  } });
  const [first] = await web.search('peace be still', 5);
  assert.deepEqual([first.book, first.chapter, first.verse], ['MAR', 4, 39], 'the web build puts the typed words first too');
});

test('every book is found by its English name, Spanish name and USFM code, and no name is shared', () => {
  assert.equal(BOOKS.length, 66);
  for (const book of BOOKS) {
    for (const name of [book.en, book.es, book.usfm, book.code, book.en.toUpperCase()]) assert.equal(bookCode(name), book.code, name);
  }
  assert.equal(bookCode('1 John'), '1JO');
  assert.equal(bookCode('1 Juan'), '1JO');
  assert.equal(bookCode('II Kings'), '2KI');
  assert.equal(bookCode('Tobit'), null);
});

test('references parse in English, Spanish and USFM, and format back', () => {
  assert.deepEqual(parseReference('John 3:16'), { book: 'JOH', chapter: 3, verse: 16 });
  assert.deepEqual(parseReference('Juan 3:16'), { book: 'JOH', chapter: 3, verse: 16 });
  assert.deepEqual(parseReference('JHN 3:16'), { book: 'JOH', chapter: 3, verse: 16 });
  assert.deepEqual(parseReference('Primera de Juan 4:8'), { book: '1JO', chapter: 4, verse: 8 });
  assert.deepEqual(parseReference('Salmo 91:2'), { book: 'PSA', chapter: 91, verse: 2 });
  assert.deepEqual(parseReference('Psalm 23'), { book: 'PSA', chapter: 23 });
  assert.deepEqual(parseReference('Romans 8:28-30'), { book: 'ROM', chapter: 8, verse: 28, endVerse: 30 });
  assert.equal(parseReference('Romans 8:30-28'), null);
  assert.equal(parseReference('Hezekiah 1:1'), null);
  assert.equal(parseReference('John'), null);
  assert.equal(formatReference({ book: 'JOH', chapter: 3, verse: 16 }, 'es'), 'Juan 3:16');
  assert.equal(formatReference({ book: 'ROM', chapter: 8, verse: 28, endVerse: 30 }, 'en'), 'Romans 8:28-30');
  // One psalm is singular in English; the Reina-Valera's own usage is "Salmos" (and the book list stays "Psalms").
  assert.equal(formatReference({ book: 'PSA', chapter: 4, verse: 8 }, 'en'), 'Psalm 4:8');
  assert.equal(formatReference({ book: 'PSA', chapter: 23 }, 'en'), 'Psalm 23');
  assert.equal(formatReference({ book: 'PSA', chapter: 34, verse: 17, endVerse: 18 }, 'en'), 'Psalm 34:17-18');
  assert.equal(formatReference({ book: 'PSA', chapter: 4, verse: 8 }, 'es'), 'Salmos 4:8');
});

test("the translators' supplied words show in italics without changing the stored text", async () => {
  const verse = await open('KJV').bible.verse('Genesis', 1, 2);
  assert.match(verse!.text, /darkness \[was\] upon the face/);
  const runs = displayRuns(verse!.text);
  assert.equal(runs.map(run => run.text).join(''), verse!.text.replace(/[[\]]/g, ''));
  assert.deepEqual(runs.filter(run => run.italic).map(run => run.text), ['was']);
  assert.deepEqual(displayRuns('No marks here.'), [{ text: 'No marks here.', italic: false }]);
  const john = (await open('KJV').bible.verse('John', 3, 16))!.text;
  assert.equal(startsParagraph(john), true);
  assert.match(displayRuns(john)[0].text, /^For God so loved/);
});

test('psalm headings: each listed one opens its stored verse with words after it, the same psalms in every translation that prints them', () => {
  const list: Record<string, string[]> = JSON.parse(readFileSync('../content/bible/psalm_titles.json', 'utf8'));
  const headed: Record<string, string[]> = {};
  for (const translation of ['KJV', 'RV1909', 'CUVS', 'CUVT', 'KRV'] as const) {
    headed[translation] = [];
    for (const [ref, text] of source(translation)) {
      const [, chapter, verse] = ref.match(/^PSA (\d+):(\d+)$/) ?? [];
      if (!chapter) continue;
      const shown = splitTitle(text, { book: 'PSA', chapter: Number(chapter), verse: Number(verse) });
      if (!shown.title) { assert.equal(shown.text, text, `${translation} ${ref}`); continue; }
      headed[translation].push(ref.slice(4));
      assert.ok(shown.text.length > 0, `${translation} ${ref} has words after its heading`);
      assert.equal(`${shown.title}${shown.text}`.replace(/\s/g, ''), text.replace(/^¶/, '').replace(/\s/g, ''), `${translation} ${ref}: nothing lost or added`);
    }
  }
  const psalms = (translation: string) => headed[translation].filter(ref => ref.endsWith(':1') && ref !== '119:1');
  assert.equal(psalms('KJV').length, 116);
  for (const translation of ['RV1909', 'CUVS', 'CUVT']) assert.deepEqual(psalms(translation), psalms('KJV'), translation);
  assert.deepEqual(headed.KRV, [], 'this Korean edition prints no headings');
  // Every listed heading is used: a string that stopped matching its verse would leave the heading inside the verse.
  assert.equal(Object.values(headed).flat().length, Object.values(list).reduce((n, row) => n + row.length, 0));
  // RV1909 also prints a Hebrew letter at each of Psalm 119's 22 sections.
  assert.equal(headed.RV1909.filter(ref => ref.startsWith('119:')).length, 22);
  const at = (translation: Translation, ref: string) => { const [chapter, verse] = ref.split(':').map(Number); return splitTitle(source(translation).get(`PSA ${ref}`)!, { book: 'PSA', chapter, verse }); };
  assert.match(at('KJV', '54:1').title, /hide himself with us\?$/);
  assert.match(at('KJV', '54:1').text, /^Save me/);
  assert.match(at('KJV', '3:1').text, /^LORD, how are they increased/);
  assert.match(at('CUVS', '18:1').title, /说、$/);
  assert.match(at('RV1909', '119:9').text, /^¿Con qué/);
  // Only a psalm: the same words in another book stay where they are.
  assert.equal(splitTitle('A Psalm of David. More.', { book: 'JOH', chapter: 3, verse: 1 }).title, '');
  assert.equal(splitTitle('A Psalm of David. More.', null).title, '');
});
