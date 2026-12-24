import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pinDate, SHOT_DATE } from '../store-shots/shotDate.mjs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the store pictures are never taken on a feast day, whenever the run happens', () => {
  const block = read('../../app/src/content/index.ts').match(/const FEAST_STORIES[^{]*\{([^}]*)\}/)?.[1] ?? '';
  const feasts = [...block.matchAll(/'(\d{1,2}-\d{1,2})'/g)].map((m) => m[1]);
  assert.ok(feasts.length > 0, 'read no feast days from the app');
  const [, month, day] = SHOT_DATE.split('-').map(Number);
  assert.ok(!feasts.includes(`${month}-${day}`), `${SHOT_DATE} is a feast day`);
});

test('the browser gets that day, and the capture pins it before the first page opens', async () => {
  let time;
  await pinDate({ clock: { install: async (o) => { time = o.time; } } });
  assert.equal(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(time), SHOT_DATE);
  const shots = read('../store-shots/shots.mjs');
  const pinned = shots.indexOf('await pinDate(ctx);');
  assert.ok(pinned > 0 && pinned < shots.indexOf('await ctx.newPage()'), 'the app pages are not pinned');
  assert.match(shots, /^const today = SHOT_DATE;/m);
});
