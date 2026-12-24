import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cutsLetters } from '../src/ui/line';

// 24 Dec 2026: at the largest Android text the tails of g and y were cut off under headings and on the door cards.

test('a line too short for its letters is let go only on Android with its text turned up', () => {
  for (const [line, size] of [[36, 30], [27, 21], [23, 17], [23, 16], [20, 14]] as const) {
    for (const scale of [1.05, 1.3, 2]) assert.equal(cutsLetters(line, size, scale, 'android'), true, `${size}/${line} at ${scale}`);
    for (const scale of [0.85, 1]) assert.equal(cutsLetters(line, size, scale, 'android'), false, `${size}/${line} at ${scale}`);
    for (const os of ['ios', 'web']) assert.equal(cutsLetters(line, size, 3.1, os), false, `${size}/${line} on ${os}`);
  }
  // A link with a 44 high line keeps it: there is room, and it is the size of her tap.
  assert.equal(cutsLetters(44, 15, 2, 'android'), false);
  // No line set, nothing to let go; no size named means React Native's 14.
  assert.equal(cutsLetters(undefined, 16, 2, 'android'), false);
  assert.equal(cutsLetters(20, undefined, 2, 'android'), true);
});

test('every word on every screen is drawn through src/ui/Text, so no screen can skip it', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const files = ['app', 'src'].flatMap(dir => (readdirSync(join(root, dir), { recursive: true }) as string[])
    .filter(f => /\.tsx?$/.test(f)).map(f => `${dir}/${f}`)).filter(f => f !== 'src/ui/Text.tsx');
  const direct: string[] = [];
  let through = 0;
  for (const file of files) {
    for (const [, names, from] of readFileSync(join(root, file), 'utf8').matchAll(/import\s+(?:type\s+)?([^;]*?)\s+from\s+'([^']+)'/g)) {
      if (from === 'react-native' && /\*\s+as\s|\b(Text|TextInput)\b(?!\s*as\b)/.test(names!.replace(/\btype\s+\w+/g, ''))) direct.push(file);
      if (/(^\.\/Text$|ui\/Text$)/.test(from!)) through += 1;
    }
  }
  assert.deepEqual(direct, [], "import { Text, TextInput } from src/ui/Text: React Native's own cuts letters at large Android text");
  // Read nothing, prove nothing.
  assert.ok(through >= 30, `only ${through} files read`);
});
