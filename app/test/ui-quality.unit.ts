import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { uiCopyIssues, visibleStrings } from './support/ui-copy';

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);

test('every string a person can see avoids AI filler, em dashes, "!", emoji and the trademark phrase', () => {
  const screens = [...walk('app'), ...walk('src')].filter(file => file.endsWith('.tsx'));
  const files = [...screens, ...['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'].map(lang => `src/i18n/${lang}.json`)];
  const seen = files.flatMap(file => visibleStrings(file, readFileSync(file, 'utf8')));
  assert.ok(seen.length > 150, `only ${seen.length} visible strings found`);
  assert.deepEqual(files.flatMap(file => uiCopyIssues(file, readFileSync(file, 'utf8'))), []);
});

test('screens hold no literal copy: every visible word comes from the string files', () => {
  const screens = [...walk('app'), ...walk('src')].filter(file => file.endsWith('.tsx'));
  // Only the brand's chevrons and arrows may be written inline.
  const literal = screens.flatMap(file => visibleStrings(file, readFileSync(file, 'utf8')).filter(text => /\p{L}/u.test(text)).map(text => `${file}: ${text}`));
  assert.deepEqual(literal, []);
});

test('the check reads copy, never code: a style value passes and the same word as visible text fails', () => {
  assert.deepEqual(uiCopyIssues('fixture.tsx', `const s = { justifyContent: 'space-around' }; export const A = () => <View style={s} />;`), []);
  assert.equal(uiCopyIssues('fixture.tsx', `export const A = () => <Text>Make space around you</Text>;`).length, 1);
  assert.equal(uiCopyIssues('fixture.tsx', `export const A = () => <TextInput placeholder="Unlock more" />;`).length, 1);
  assert.equal(uiCopyIssues('fixture.json', JSON.stringify({ 'x.y': 'Your journey awaits' })).length, 1);
  // The locked title is fine on its own, with no exemption in the check.
  assert.deepEqual(uiCopyIssues('fixture.json', JSON.stringify({ 'journeys.title': 'Choose your journey' })), []);
});

test('a "Soon" tag is refused anywhere a person can see it, in English and Spanish, as a whole word in any case (her catch 24 Nov 2026)', () => {
  for (const word of ['Soon', 'SOON', 'Coming soon', 'Pronto', 'Muy pronto', 'Próximamente', 'proximamente']) {
    assert.equal(uiCopyIssues('src/i18n/es.json', JSON.stringify({ 'more.saved': word })).length, 1, word);
    assert.equal(uiCopyIssues('app/(tabs)/more.tsx', `export const A = () => <Text>${word}</Text>;`).length, 1, word);
    assert.equal(uiCopyIssues('app/(tabs)/more.tsx', `export const A = () => <TextInput placeholder="${word}" />;`).length, 1, word);
  }
  // Whole words only: a longer word that starts the same is not the tag.
  assert.deepEqual(uiCopyIssues('fixture.json', JSON.stringify({ a: 'Soonest', b: 'Prontuario' })), []);
});

test('every English string has a Spanish, Korean, Simplified and Traditional Chinese one of the same shape and values', () => {
  type Entry = string | Record<string, string>;
  const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')) as Record<string, Entry>;
  const forms = (entry: Entry | undefined) => typeof entry === 'string' ? [entry] : entry && typeof entry === 'object' ? [entry.one, entry.other] : [undefined];
  const values = (entry: Entry | undefined) => [...new Set(forms(entry).join(' ').match(/%\{\w+\}/g) ?? [])].sort();
  assert.ok(Object.keys(en).length > 400);
  for (const lang of ['es', 'ko', 'zh-Hans', 'zh-Hant']) {
    const other = JSON.parse(readFileSync(`src/i18n/${lang}.json`, 'utf8')) as Record<string, Entry>;
    assert.deepEqual(Object.keys(other).sort(), Object.keys(en).sort(), `${lang}.json keys differ from en.json`);
    for (const key of Object.keys(en)) {
      assert.equal(typeof other[key], typeof en[key], `${lang} entry has a different shape: ${key}`);
      for (const value of [...forms(en[key]), ...forms(other[key])]) assert.ok(typeof value === 'string' && value.trim(), `Missing ${lang} translation: ${key}`);
      // A dropped %{price} would show a sentence with no price; an extra one would show "%{price}" itself.
      assert.deepEqual(values(other[key]), values(en[key]), `${lang} ${key} has different %{values}`);
    }
  }
});

test('every string in the files is used by a screen or the model', () => {
  // The website reads some of these strings too (site/content/parts.mjs, the paid claim), so it counts as a reader.
  const code = [...walk('app'), ...walk('src'), '../site/content/parts.mjs'].filter(file => /\.(tsx?|mjs)$/.test(file)).map(file => readFileSync(file, 'utf8')).join('\n');
  const en = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')) as Record<string, unknown>;
  // A key is used when it is written out, or built from a known prefix (`door.${id}.title`).
  const unused = Object.keys(en).filter(key => !code.includes(`'${key}'`) && !code.includes(`"${key}"`) &&
    !/^(door\.(faith|mindset)\.(title|detail)|doorName\.|greeting\.|tabs\.|voice\.|language\.|madeForYou\.|moment\.[a-z]+\.(title|row|intro|chat|help)$|wish\.(chip|example)\.(love|money|work|home|peace|myself)$|wish\.now\.(have|am|love|thanks|learning|allowed|ready)$|wish\.(way|verb|today\.way)\.|wish\.369\.(morning|midday|night)$|wish\.(369|55x5|repeat|mirror|whisper|thanks|one|showing|letgo)\.(title|body)$|wish\.one\.(thing|then)\.start$|quiet\.[a-z]+\.(name|hint|today|title|body)$|quiet\.letter\.(week|month|quarter|year)$|parent\.time\.(15|30|60)$|store\.(teen|child)\.(title|body)$|store\.shows\.(teen|child)$)/.test(key)); // madeForYou.* is built in madeForYou/copy.ts; moment.<id>.* in screens/moments/Moment.tsx (momentKey); wish.chip, wish.example and the wish.now starters in app/wish.tsx; wish.one.*.start in src/wish/notice.tsx; wish.way, wish.verb and the rest in app/ways.tsx, app/way/[way].tsx and src/wish/TodayWish.tsx; parent.time.<minutes> in app/parent.tsx; store.<band>.title, store.<band>.body and store.shows.<band> in src/parent/StoreScreens.tsx
  assert.deepEqual(unused, []);
});
