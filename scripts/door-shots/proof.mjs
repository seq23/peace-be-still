// Proof branch only (never merged). Run from app/: each undo of the fix must turn the door test red, for the
// reason it names; then the file is put back and the test is green again.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const SCREEN = 'app/(onboarding)/door.tsx';
const run = () => spawnSync(process.execPath, ['test/support/render-build.mjs', '--test-name-pattern=both doors|tap anywhere on a card|a back link'], { encoding: 'utf8', maxBuffer: 1 << 26 });
const tally = out => ['pass', 'fail'].map(k => `${k} ${new RegExp(`^# ${k} (\\d+)|${k} (\\d+)$`, 'm').exec(out)?.slice(1).find(Boolean) ?? '?'}`).join(', ');
let bad = 0;

function mutate(name, why, change, file = SCREEN) {
  const before = readFileSync(file, 'utf8');
  const after = change(before);
  if (after === before) throw new Error(`NAMED STOP MUTATION_MISSED: ${name}`);
  writeFileSync(file, after);
  const result = run();
  writeFileSync(file, before);
  const out = `${result.stdout}${result.stderr}`;
  const said = [...new Set([...out.matchAll(why)].map(m => m[0]))].slice(0, 2).join(' / ');
  const red = result.status !== 0 && !!said;
  if (!red) bad += 1;
  console.log(`MUTATION ${name}: ${red ? 'RED' : 'NOT RED'} (${tally(out)}) ${said}`);
}

const green = run();
console.log(`FIXED: exit ${green.status} (${tally(green.stdout)})`);
if (green.status !== 0) bad += 1;
mutate('door.tsx as on main', /sits beside nothing[^'"\n]*|"[^"\n]+" is \d+ wide[^\n']*split/g,
  () => execFileSync('git', ['show', `origin/main:app/${SCREEN}`], { encoding: 'utf8' }));
mutate('title not capped', /"[^"\n]+" is \d+ wide[^\n']*split/g,
  s => s.replace('<Text maxFontSizeMultiplier={NAME_SCALE} ', '<Text '));
mutate('line under the title not capped', /"[^"\n]+" is \d+ wide[^\n']*split/g,
  s => s.replace(' maxScale={DETAIL_SCALE}', ''));
mutate('a link announces its arrow again', /(✖|not ok \d+ -) a back link[^\n]*/g,
  s => s.replace(' accessibilityLabel={name}', ''), 'src/ui/index.tsx');
process.exit(bad ? 1 : 0);
