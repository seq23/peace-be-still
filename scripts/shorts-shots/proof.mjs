// Proof branch only (never merged). Run from app/: each undo of a part of the fix must turn a Short player test red;
// then the file is put back.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const SCREEN = 'app/shorts/[id].tsx';
const PATTERN = 'the whole video is fitted|no title or verse|no words of its own|held before the end card|still cannot be made|cannot play says so|already failed|20 seconds|starts moving late|never called broken|no wait behind|breaks part way|while a film loads|by itself gets a Play|nothing left unhandled|changes nothing|Replay winds';
const run = () => spawnSync(process.execPath, ['test/support/render-build.mjs', `--test-name-pattern=${PATTERN}`], { encoding: 'utf8', maxBuffer: 1 << 26 });
const tally = out => ['pass', 'fail'].map(k => `${k} ${new RegExp(`^# ${k} (\\d+)|${k} (\\d+)$`, 'm').exec(out)?.slice(1).find(Boolean) ?? '?'}`).join(', ');
const failed = out => [...new Set([...out.matchAll(/^\s*(?:✖|not ok \d+ -) (.+?)(?: \([\d.]+ms\))?$/gm)].map(m => m[1]))]
  .filter(name => !/^failing tests|\.cjs$/.test(name)).slice(0, 4).join(' / ');
let bad = 0;

function mutate(name, from, to) {
  const before = readFileSync(SCREEN, 'utf8');
  if (!before.includes(from)) throw new Error(`NAMED STOP MUTATION_MISSED: ${name}`);
  writeFileSync(SCREEN, before.replace(from, to));
  const result = run();
  writeFileSync(SCREEN, before);
  const out = `${result.stdout}${result.stderr}`;
  const red = result.status !== 0 && !!failed(out);
  if (!red) bad += 1;
  console.log(`MUTATION ${name}: ${red ? 'RED' : 'NOT RED'} (${tally(out)}) ${failed(out)}`);
}

const green = run();
console.log(`FIXED: exit ${green.status} (${tally(green.stdout)})`);
if (green.status !== 0) { bad += 1; console.log(`${green.stdout}${green.stderr}`.slice(-4000)); }

mutate("the player's error is not listened to", "if (status === 'error') return broke();\n    if", 'if');
mutate('no check of a player that already failed', "if (player.status === 'error') broke();\n    else ", '');
mutate('no wait for a film that never starts', "const wait = setTimeout(() => onFailed(true), START_WAIT_MS);", 'const wait = setTimeout(() => {}, START_WAIT_MS);');
mutate('a late start keeps the message (ready)', 'broken.current = false;\n    begun();', '');
mutate('a late start keeps the message (clock)', 'begun();\n      onShown();', 'onShown();');
mutate('the wait counts while paused', 'if (started || paused) return;', 'if (started) return;');
mutate('the wait is left behind', 'return () => clearTimeout(wait);', 'return undefined;');
mutate('a stopped clock counts as a start', 'currentTime > 0 && !broken.current', 'currentTime >= 0');
mutate('Try again keeps the old player', 'key={attempt}', 'key="one"');
mutate('no picture while loading', '(!shown || failed)', 'failed');
mutate('Mute stays beside the message', '{!failed && (\n          <Pressable testID="shorts-mute"', '{(\n          <Pressable testID="shorts-mute"');
mutate('not read out on iOS', 'AccessibilityInfo.announceForAccessibility', 'void');
mutate('the message is not an alert', 'accessibilityRole="alert"', '');
mutate("web uses expo-video's play()", "if (Platform.OS !== 'web') return player.play();", 'return player.play();');
mutate('a blocked autoplay is called an error', "if (why.name === 'NotAllowedError') onBlocked();\n      else broke();", 'broke();');
mutate('the refused play() is not handled', 'video?.play()?.catch(', 'video?.play()?.then(undefined, undefined).then(');
mutate('an old film can still speak', '!alive.current || why.name', 'why.name');
mutate('web Replay calls player.replay()', "if (Platform.OS === 'web') player.currentTime = 0;\n    else player.replay();", 'player.replay();');
process.exit(bad ? 1 : 0);
