// One undo per fix, its test file alone, then the file is put back. Run from the repo root.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const run = (file) => spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], { encoding: 'utf8' });
const DAY = 'scripts/test/store-shots-day.test.mjs', FRAME = 'scripts/test/store-shots-frame.test.mjs';
const rows = [
  ['cardProblem passes anything', 'scripts/store-shots/day.mjs', "if (!seen.label || !seen.say) return 'no call-and-response card on the story';", 'return null;', DAY],
  ['Spanish story row loses its card day', 'scripts/store-shots/shots.mjs', "'Contada con ayuda de IA', { day: CARD_DAY.es, sayCard: true }],", "'Contada con ayuda de IA'],", DAY],
  ['every picture back on the one day', 'scripts/store-shots/shots.mjs', 'shot.day ? noonOn(shot.day) : SHOT_NOW', 'SHOT_NOW', DAY],
  ['a half box is never half', 'scripts/store-shots/frame.mjs', 'return b > top + tol && a < bottom - tol && (a < top - tol || b > bottom + tol);', 'return false;', FRAME],
  ['framing ignores the whole boxes', 'scripts/store-shots/frame.mjs', 'if (whole?.some((w) => halfShown(w, s, s + view))) return false;', '', FRAME],
  ['only the first box counts (the bubble dropped)', 'scripts/store-shots/frame.mjs', 'whole?.some((w) => halfShown(w, s, s + view))', 'whole && halfShown(whole[0], s, s + view)', FRAME],
  ['no bubble is collected', 'scripts/store-shots/shots.mjs', "st.alignSelf === 'flex-end' &&", 'false &&', FRAME],
  ['a half bubble passes the check on the framed screen', 'scripts/store-shots/shots.mjs', "'a message bubble is cut in half'", "'the message box is cut in half'", FRAME],
  ['a line sliced above the tab bar passes', 'scripts/store-shots/frame.mjs', 'else if (listEnd !== null &&', 'else if (false &&', FRAME],
  ['the tab bar edge is not handed to the framing', 'scripts/store-shots/shots.mjs', 'bottomEdge: r.bottom >= H - 1 || whole.length > 0', 'bottomEdge: r.bottom >= H - 1', FRAME],
  ['the list end is not handed to the check', 'scripts/store-shots/shots.mjs', ', listEnd: chat?.bottom ?? null });', ' });', FRAME],
  ['shots.mjs does not hand the box to the framing', 'scripts/store-shots/shots.mjs', ', whole: geo.whole });', ' });', FRAME],
  ['the tab bar check asks for 6 px again', 'scripts/store-shots/frame.mjs', 'it.bottom > listEnd + t', 'it.bottom > listEnd - safeBottom', FRAME],
  ['no flush frame at a list end', 'scripts/store-shots/frame.mjs', 'opts.listEnd ? [opts, { ...opts, safeBottom: 0 }] : [opts]', '[opts]', FRAME],
  ['the list end takes no clear margin first', 'scripts/store-shots/frame.mjs', '[opts, { ...opts, safeBottom: 0 }] : [opts]', '[{ ...opts, safeBottom: 0 }] : [opts]', FRAME],
  ['shots.mjs does not say the bottom is a list end', 'scripts/store-shots/shots.mjs', 'listEnd: geo.listEnd, ', '', FRAME],
  ['framing ignores the card', 'scripts/store-shots/shots.mjs', 'keep: spanOf(geo.keep, card)', 'keep: geo.keep', FRAME],
  ['the card span drops the line to say back', 'scripts/store-shots/day.mjs', 'seen.say.bottom - listTop + scroll]', 'seen.label.bottom - listTop + scroll]', FRAME],
  ['the span keeps only the first range', 'scripts/store-shots/frame.mjs', 'Math.max(...real.map((r) => r[1]))', 'real[0][1]', FRAME],
];
for (const [name, file, from, to, test] of rows) {
  const before = readFileSync(file, 'utf8');
  if (!before.includes(from)) { console.log(`NOT APPLIED: ${name}`); continue; }
  writeFileSync(file, before.replace(from, to));
  const r = run(test);
  writeFileSync(file, before);
  const red = (r.stdout.match(/^not ok \d+ - .*$/gm) ?? []).map((l) => l.replace(/^not ok \d+ - /, ''));
  console.log(`${r.status === 0 ? 'STILL GREEN' : 'red'} | ${name} | ${red.join(' ; ')}`);
}
const every = readdirSync('scripts/test').filter((f) => /^store-.*\.test\.mjs$/.test(f)).map((f) => `scripts/test/${f}`);
const all = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...every], { encoding: 'utf8' });
console.log(`files: ${every.join(' ')}`);
console.log(`restored: exit ${all.status} ${(all.stdout.match(/^# (pass|fail) \d+/gm) ?? []).join(' ')}`);
