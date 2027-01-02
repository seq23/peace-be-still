// One age decides (rulesAge): the younger of the birth year and every mark (said in chat, set by a parent). Screens,
// the purchase SDK and crash reports read it, never the typed age; the last test fails on a new typed-age read.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { aiOpen, allowedFor, chooseJourney, correctAge, journeys, mayWriteOwnNight, migrateSettings, rulesAge, tabsFor, type Settings } from '../src/model';

const adult: Settings = { door: 'mindset', age: 'adult', ageSetAt: 0, voice: 'plain', language: 'en' };

test('a parent choice only ever makes the rules stricter', () => {
  const rows: [Settings['age'], Settings['parentAge'], string | null][] = [
    ['adult', undefined, 'adult'], ['adult', 'teen', 'teen'], ['adult', 'child', 'child'],
    ['teen', undefined, 'teen'], ['teen', 'teen', 'teen'], ['teen', 'child', 'child'],
    ['child', undefined, 'child'], ['child', 'teen', 'child'], ['child', 'child', 'child'],
    [null, undefined, null], [null, 'teen', null], [null, 'child', 'child'],
  ];
  for (const [age, parentAge, want] of rows) assert.equal(rulesAge({ age, parentAge }), want, `${age} + ${parentAge}`);
});

test('under 13 or AI chat off closes chat and writing; the switch alone leaves the age as it was', () => {
  assert.ok(tabsFor(adult).includes('chat') && aiOpen(adult) && mayWriteOwnNight(adult));
  for (const marks of [{ aiOff: true }, { parentAge: 'child' as const }, { saidChild: true }]) {
    const s = { ...adult, ...marks };
    assert.ok(!tabsFor(s).includes('chat'), JSON.stringify(marks));
    assert.equal(aiOpen(s), false, JSON.stringify(marks));
    assert.equal(mayWriteOwnNight(s), false, JSON.stringify(marks));
  }
  const off: Settings = { ...adult, aiOff: true };
  assert.equal(rulesAge(off), 'adult');
  assert.equal(mayWriteOwnNight({ ...adult, parentAge: 'teen' }), false);
  assert.ok(tabsFor({ ...adult, parentAge: 'teen' }).includes('chat'), '13 to 17 keeps chat, on teen rules');
});

test('the parent settings are kept across a restart and an update, and junk is dropped', () => {
  const kept = migrateSettings({ ...adult, parentAge: 'teen', aiOff: true, chatMinutes: 30 });
  assert.deepEqual([kept.parentAge, kept.aiOff, kept.chatMinutes], ['teen', true, 30]);
  const junk = migrateSettings({ ...adult, parentAge: 'adult', aiOff: 'yes', chatMinutes: 45 });
  assert.deepEqual([junk.parentAge, junk.aiOff, junk.chatMinutes], [undefined, undefined, undefined]);
});

test('correcting the birth year never clears a parent setting, and neither skips nor jams the once-only raise', () => {
  const held: Settings = { ...adult, age: 'teen', parentAge: 'child', aiOff: true, chatMinutes: 15 };
  const later = correctAge(held, 'adult', 30 * 24 * 60 * 60 * 1000);
  assert.ok(later.ok);
  assert.deepEqual([later.settings.age, later.settings.ageRaised, later.settings.parentAge, later.settings.aiOff, later.settings.chatMinutes], ['adult', true, 'child', true, 15]);
  assert.equal(rulesAge(later.settings), 'child');
  assert.deepEqual(correctAge({ ...adult, parentAge: 'child' }, 'adult').ok, true);
});

test('a journey outside the rules age cannot be picked', () => {
  const grown = journeys.find(j => !allowedFor(j, 'child') && allowedFor(j, 'adult'));
  assert.ok(grown, 'there is a journey an under-13 may not take');
  assert.equal(chooseJourney(adult, grown.id).journey, grown.id);
  assert.equal(chooseJourney({ ...adult, parentAge: 'child' }, grown.id).journey, undefined);
});

// Where the typed age may still be read, and why. Anything else must read rulesAge(settings).
const TYPED_AGE_READS: Record<string, { count: number; why: string }> = {
  'app/(onboarding)/age.tsx': { count: 3, why: 'the birth-year screen itself, and whether a new year would raise the age while a PIN is set' },
  'app/(onboarding)/door.tsx': { count: 1, why: 'only whether a birth year was entered' },
  'app/(tabs)/_layout.tsx': { count: 1, why: 'effect dependency list' },
  'app/_layout.tsx': { count: 1, why: 'the chat token is made for the typed age' },
  'app/chat-memory.tsx': { count: 2, why: 'the chat token is made for the typed age' },
  'app/listen/[track].tsx': { count: 3, why: 'plays a recording already made, with the typed-age token' },
  'app/made-for-you/index.tsx': { count: 2, why: 'whether a birth year was entered, and the token; the gate is aiOpen' },
  'app/own-night/index.tsx': { count: 7, why: 'passed to the token; the route and api gate by rulesAge' },
  'app/parent.tsx': { count: 1, why: 'a plan bought before a parent chose Under 13 can still be cancelled' },
  'app/settings.tsx': { count: 1, why: 'the install id is named for the typed age' },
  'src/madeForYou/Entry.tsx': { count: 1, why: 'only whether a birth year was entered' },
  'src/madeForYou/Settings.tsx': { count: 1, why: 'the token and the delete control' },
  'src/ownNight/Entry.tsx': { count: 1, why: 'an adult keeps the list of nights she saved, to delete them' },
  'src/purchases/provider.tsx': { count: 1, why: 'the install id is named for the typed age' },
  'src/chat/api.ts': { count: 4, why: 'the chat token is made for the typed age' },
  'src/chat/ChatScreen.tsx': { count: 1, why: 'fed straight into rulesAge' },
  'src/chat/contract.ts': { count: 1, why: 'only tells the server a parent set teen on an adult token' },
};

const ROOT = join(__dirname, '..');
const files = (dir: string): string[] => readdirSync(join(ROOT, dir), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []);

test('no screen reads the typed age outside the listed places', () => {
  const found: Record<string, number> = {};
  for (const file of [...files('app'), ...files('src')]) {
    if (file === 'src/model.ts') continue;
    const code = readFileSync(join(ROOT, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1');
    const n = code.match(/\bsettings\??\.age\b|\{\s*age\b[^{}]*\}\s*=\s*settings\b|settings:\s*\{\s*age\b/g)?.length ?? 0;
    if (n) found[file] = n;
  }
  assert.deepEqual(found, Object.fromEntries(Object.entries(TYPED_AGE_READS).map(([file, { count }]) => [file, count])));
  const root = readFileSync(join(ROOT, 'app/_layout.tsx'), 'utf8');
  assert.match(root, /const band = [^\n]*rulesAge\(settings\)/);
  assert.match(root, /crashes\.setAge\(band\)/);
});
