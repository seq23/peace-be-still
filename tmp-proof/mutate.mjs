// Undoes each fix in turn and runs its test: every row must go red. Runs on GitHub, from app/.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const unit = ['npx', ['tsx', '--test', 'test/notify.unit.ts']];
const guard = ['npx', ['tsx', '--test', 'test/wishStays.unit.ts']];
const render = pattern => ['node', ['test/support/render-build.mjs', `--test-name-pattern=${pattern}`]];
const N = 'src/wish/notify.ts', Q = 'src/wish/quiet.tsx';
const rows = [
  ['daily reminder spares letter notices', 'src/reminders/index.tsx', 'if (!identifier.startsWith(LETTER_PREFIX)) await', 'await', render('the daily reminder never wipes')],
  ['a notice only for a letter she asked about', N, 'letter.tell && !letter.openedAt', '!letter.openedAt', unit],
  ['an opened letter gets none', N, 'letter.tell && !letter.openedAt', 'letter.tell', unit],
  ['a day already past gets none', N, '.filter(notice => notice.date.getTime() > now.getTime())', '', unit],
  ['unwanted notices are cancelled', N, '!keep.has(id)) await api.cancel(id)', '!keep.has(id)) keep.has(id)', unit],
  ['syncs run one at a time', N, 'const run = line.then(async () => {', 'const run = Promise.resolve().then(async () => {', unit],
  ['a failed sync does not block the next', N, 'line = run.catch(() => undefined);', 'line = run;', unit],
  ['an unreadable book leaves the schedule', 'src/wish/LetterSync.tsx', '!saved.ready || !saved.book) return;\n    void syncLetterNotices(api, saved.book.letters', '!(saved.ready || saved.failed)) return;\n    void syncLetterNotices(api, saved.book?.letters ?? []', render('cannot read leaves the notices')],
  ['deleting a letter cancels its notice', 'src/wish/LetterSync.tsx', '[ready, saved, t, returns]', '[ready, returns]', render('deleting the letter cancels it')],
  ['the app runs the sync', 'app/_layout.tsx', '<LetterSync />', '', render('the app itself brings the notices')],
  ['permission asked and refusal kept off', Q, "if (now !== 'granted') setProblem('denied');\n        else await save(true);", 'await save(true);', render('refused permission leaves it off')],
  ['the switch shows off without permission', Q, "const on = !!letter.tell && permission === 'granted';", 'const on = !!letter.tell;', render('turned off later in the phone Settings')],
  ['a failed set is taken back', Q, 'await wishBook.tellLetter(letter.id, !want);', '', render('a phone that cannot set it')],
  ['off until she turns it on', Q, "const on = !!letter.tell && permission === 'granted';", "const on = permission !== 'denied';", render('off until she turns it on')],
  ['a copy only after she is told', Q, 'onPress={() => setAsking(true)}', 'onPress={() => void share()}', render('letter copy')],
  ['a sealed letter has no copy', Q, 'tell={letter === justSealed ? null : <Tell letter={letter} />}', 'tell={letter === justSealed ? null : <Tell letter={letter} />} copy={letter.text}', render('letter copy')],
  ['a failed share sheet says so', Q, '} catch { setFailed(true); }', '} catch { }', render('letter copy')],
  ['the guard finds any other shape of share', Q, 'await Share.share({ message: words });', 'await Share.share({ message: words, url: words });', guard],
  ['the guard finds a share from another file', 'src/wish/LetterSync.tsx', 'return null;\n}', "const out = async () => { const { Share } = await import('react-native'); await Share.share({ message: '' }); };\n  void out;\n  return null;\n}", guard],
  ['every language says the copy leaves', 'src/i18n/ko.json', '이 사본은 앱 밖으로 나가요. 받는 사람이나, 저장한 곳을 열 수 있는 사람은 읽을 수 있어요.', 'This copy leaves the app. Whoever you send it to, or whoever can open the place you save it, can read it.', guard],
];

const run = ([command, args]) => spawnSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const counts = out => { const n = name => Number(out.match(new RegExp(`(?:#|ℹ) ${name} (\\d+)`))?.[1] ?? NaN); return { pass: n('pass'), fail: n('fail') }; };
let bad = 0;
const baseline = new Map();
for (const [name, file, from, to, command] of rows) {
  const key = JSON.stringify(command);
  if (!baseline.has(key)) {
    const clean = run(command), c = counts(clean.stdout);
    baseline.set(key, clean.status === 0 && c.pass > 0);
    if (!baseline.get(key)) console.log(`BASELINE NOT GREEN ${key} status=${clean.status} ${JSON.stringify(c)}\n${clean.stdout.slice(-3000)}\n${clean.stderr.slice(-2000)}`);
  }
  const before = readFileSync(file, 'utf8');
  if (before.split(from).length !== 2) { console.log(`ROW ${name}: the text to mutate matched ${before.split(from).length - 1} times`); bad++; continue; }
  writeFileSync(file, before.replace(from, () => to));
  const result = run(command), c = counts(result.stdout);
  writeFileSync(file, before);
  const red = result.status !== 0 && c.fail > 0;
  const failed = [...result.stdout.matchAll(/^✖ (.+?) \(/gm)].map(m => m[1]);
  console.log(`${baseline.get(key) && red ? 'RED' : 'NOT-PROVEN'} | ${name} | ${file} | fail ${c.fail}, pass ${c.pass} | ${[...new Set(failed)].slice(0, 2).join(' ; ')}`);
  if (!(baseline.get(key) && red)) { bad++; console.log(result.stdout.slice(-1500), result.stderr.slice(-1500)); }
}
console.log(`MUTATIONS ${rows.length}, not proven ${bad}`);
process.exit(bad ? 1 : 0);
