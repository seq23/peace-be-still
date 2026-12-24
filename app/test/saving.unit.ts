import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { yearlySaving } from '../src/purchases/saving';

test('the yearly saving is worked from the two prices, rounded down, and hidden when unsure or under 10%', () => {
  assert.equal(yearlySaving(39.99, 7.99), 58);
  assert.equal(yearlySaving(38, 6.29), 49, '49.7% is said as 49, never 50');
  assert.equal(yearlySaving(10.8, 1), 10, 'exactly 10% is shown');
  assert.equal(yearlySaving(10.81, 1), null, 'just under 10% is not');
  assert.equal(yearlySaving(12, 1), null);
  assert.equal(yearlySaving(20, 1), null, 'a yearly plan that costs more');
  for (const missing of [undefined, null, 0, -1, Number.NaN]) {
    assert.equal(yearlySaving(missing, 7.99), null);
    assert.equal(yearlySaving(39.99, missing), null);
  }
});
