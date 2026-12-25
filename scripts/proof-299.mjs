// Throwaway: run PR 299's two changed tests green, then undo each fix and require its test to go red.
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const gate = () => spawnSync('npx', ['tsx', '--test', '--test-name-pattern', 'a sleep session is', 'test/releaseGate.unit.ts'], { cwd: `${root}/app`, encoding: 'utf8' });
const retry = () => spawnSync('node', ['--test', 'scripts/test/store-shots-chat-retry.test.mjs'], { cwd: root, encoding: 'utf8' });
let bad = 0;

const show = (label, r, wantRed) => {
  const text = `${r.stdout}${r.stderr}`;
  const lines = text.split('\n').filter(l => /^\s*(✖|ℹ (pass|fail)|AssertionError)/.test(l)).slice(0, 5);
  const red = r.status !== 0 && /AssertionError/.test(text);
  const ok = wantRed ? red : r.status === 0 && /ℹ pass [1-9]/.test(text);
  if (!ok) bad++;
  console.log(`PROOF ${ok ? 'OK' : 'WRONG'} | ${label} | exit ${r.status}\n  ${lines.join('\n  ') || text.split('\n').slice(-6).join('\n  ')}`);
};
const mutate = (file, from, to, run, label) => {
  const path = `${root}/${file}`, before = readFileSync(path, 'utf8');
  if (!before.includes(from)) { bad++; console.log(`PROOF WRONG | ${label} | ${from} is not in ${file}`); return; }
  try { writeFileSync(path, before.replace(from, to)); show(label, run(), true); }
  finally { writeFileSync(path, before); }
};

show('releaseGate green', gate(), false);
show('chat-retry green', retry(), false);
mutate('store/listing-zh-Hans.md', '睡前音频', '助眠音频', gate, 'releaseGate, old wording back in a listing file');
mutate('store/google-play/custom/chinese-bible.md', '睡前音频', '助眠音频', gate, 'releaseGate, old wording back in a community page');
mutate('scripts/store-shots/shots.mjs', 'shot.record ?? shot.id, shot.chat', 'shot.id, shot.chat', retry, 'chat-retry, shot.record dropped from the lookup');
process.exit(bad ? 1 : 0);
