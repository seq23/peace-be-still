// The "For when…" moments (src/moments.ts, content/moments): every verse exists in every Bible the app reads, every
// moment has its words in every app language, and nothing in them breaks the God's Word door's rules.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MOMENTS, MOMENT_IDS, momentNights } from '../src/moments';
import { momentLines } from '../src/content';
import { NEVER, MINDSET, PROMISE } from '../../scripts/content/rules.mjs';
import type { Track } from '../src/player/library';

const bible = (file: string) => {
  const verses = new Map<string, string>();
  for (const line of gunzipSync(readFileSync(`../content/bible/${file}_vpl.txt.gz`)).toString('utf8').split('\n')) {
    const [book, cv, ...rest] = line.split(' ');
    if (book && cv) verses.set(`${book} ${cv}`, rest.join(' ').trim());
  }
  return verses;
};
const BIBLES = { KJV: 'kjv', RV1909: 'rv1909', KRV: 'krv', CUVS: 'cuvs', CUVT: 'cuv' } as const;
const LANGS = ['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'] as const;
const strings = Object.fromEntries(LANGS.map(l => [l, JSON.parse(readFileSync(`src/i18n/${l}.json`, 'utf8')) as Record<string, string>]));

test('7 to 9 moments, grief among them, each with 4 to 10 lines; English and Spanish carry the same verses', () => {
  assert.ok(MOMENTS.length >= 7 && MOMENTS.length <= 9);
  assert.deepEqual(MOMENTS.map(m => m.id), [...MOMENT_IDS]);
  assert.ok(MOMENT_IDS.includes('grief'));
  for (const m of MOMENTS) {
    const en = momentLines(m.id, 'en'), es = momentLines(m.id, 'es');
    assert.ok(en.length >= 4 && en.length <= 10, `${m.id}: ${en.length}`);
    assert.deepEqual(es.map(l => l.ref), en.map(l => l.ref), m.id);
    // Korean and Chinese read the verses by reference (their quiet lines are hidden, never English).
    for (const lang of ['ko', 'zh-Hans', 'zh-Hant'] as const) assert.deepEqual(momentLines(m.id, lang).map(l => l.ref), en.map(l => l.ref));
  }
});

test('every moment verse is in every Bible the app reads (KJV, RV1909, 개역한글, 1919 和合本 Simplified and Traditional)', () => {
  let read = 0;
  for (const [name, file] of Object.entries(BIBLES)) {
    const verses = bible(file);
    assert.ok(verses.size > 30_000, `${name}: ${verses.size} verses`);
    for (const m of MOMENTS) for (const line of momentLines(m.id, 'en')) {
      const [book, cv] = line.ref.split(' ');
      const [chapter, span] = cv.split(':');
      const [from, to = from] = span.split('-').map(Number);
      for (let v = from; v <= to; v++) {
        assert.ok(verses.get(`${book} ${chapter}:${v}`), `${name} has no ${book} ${chapter}:${v} (${m.id})`);
        read++;
      }
    }
  }
  assert.ok(read >= 5 * 40, `${read} verses read`);
});

test('every moment has its title, row, intro and chat words in all five languages, and help words exactly where it shows the help card', () => {
  for (const lang of LANGS) {
    for (const key of ['moment.list.label', 'moment.talk', 'moment.talk.detail', 'moment.nights', 'moment.help.label']) assert.ok(strings[lang][key]?.trim(), `${lang} ${key}`);
    for (const m of MOMENTS) {
      for (const part of ['title', 'row', 'intro', 'chat']) assert.ok(strings[lang][`moment.${m.id}.${part}`]?.trim(), `${lang} ${m.id}.${part}`);
      assert.equal(!!strings[lang][`moment.${m.id}.help`], m.help, `${lang} ${m.id}.help`);
    }
    assert.equal(Object.keys(strings[lang]).filter(k => k.startsWith('grief.')).length, 0, `${lang}: the old grief keys are replaced`);
  }
  // The moments that can touch harm keep the crisis line (her brief: grief, sickness, lonely, afraid at night).
  for (const id of ['grief', 'sick', 'lonely', 'night']) assert.ok(MOMENTS.find(m => m.id === id)!.help, id);
});

test('no moment word sells, promises an outcome, or uses a never or mindset word', () => {
  for (const lang of ['en', 'es'] as const) {
    const words = [
      ...MOMENTS.flatMap(m => momentLines(m.id, lang).map(l => l.text)),
      ...Object.entries(strings[lang]).filter(([k]) => k.startsWith('moment.')).map(([, v]) => v),
    ];
    for (const text of words) {
      for (const [name, rx] of Object.entries({ NEVER, MINDSET, PROMISE })) assert.doesNotMatch(text, rx as RegExp, `${lang} ${name}: ${text}`);
      assert.doesNotMatch(text, /paid|premium|subscri|de pago|suscrip|\$\d/i, `${lang} sells: ${text}`);
    }
  }
});

test('a moment\'s nights are only its own: grief nights for grief, the listed psalms otherwise, none for a moment with none', () => {
  const t = (over: Partial<Track>): Track => ({ file: 'x.m4a', kind: 'psalm-night', lang: 'en', ref: 'r', seconds: 1, sha256: 'a'.repeat(64), voice: 'v', titles: {}, ...over });
  const grief = t({ journey: 'grief', scriptureRef: 'PSA 23:1-6' }), p23 = t({ scriptureRef: 'PSA 23:1-6' }), p4 = t({ scriptureRef: 'PSA 4:1-8' });
  const back = t({ journey: 'back-to-sleep', scriptureRef: 'PSA 4:8' }), chapter = t({ kind: 'psalms', ref: 'PSA 4', scriptureRef: 'PSA 4:1-8' });
  const all = [grief, p23, p4, back, chapter];
  const of = (id: string) => momentNights(MOMENTS.find(m => m.id === id)!, all);
  assert.deepEqual(of('grief'), [grief]);
  assert.deepEqual(of('night'), [p4], 'never the back-to-sleep night or a plain chapter');
  assert.deepEqual(of('money'), [p23], 'a grief night is never on another shelf');
  assert.deepEqual(of('family'), []);
});
