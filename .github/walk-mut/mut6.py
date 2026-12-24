"""Undo each fix once (A13 notes 4, 6, 8, 10 and A15), run its test, put the file back. Run under ~/bin/heavy."""
import pathlib
import subprocess

app = pathlib.Path('/Users/sequoiataylor/GitHub/.wt-pbs-small/app')


def unit(file):
    return ['npx', 'tsx', '--test', file]


def render(name):
    return ['node', 'test/support/render-build.mjs', '--test-name-pattern', name]


MUTATIONS = [
    ('A13.4 mirror counts past three', 'src/wish/ways.ts', "tap === 'repeat' ? d[tap] + 1 : Math.min(d[tap] + 1, SAY_TIMES)", 'd[tap] + 1', unit('test/ways.unit.ts')),
    ('A13.6 reminder changes not queued', 'src/reminders/index.tsx', 'const done = line.then(async', 'const done = Promise.resolve().then(async', render('switches flipped at once')),
    ('A13.8 calendar day again', 'src/wish/TodayWish.tsx', 'practiceDay(new Date(at)) === day', 'new Date(at).toDateString() === clock.now().toDateString()', render('turns at 4 a.m.')),
    ('A13.10 clearing takes the counts', 'src/ownNight/folder.ts', ' && !entry.name.startsWith(WAYS_FILE)', '', unit('test/nightsFolder.unit.ts')),
    ('A15 no Easter', 'src/content/index.ts', "day === easterDay(date.getFullYear()) ? 'core-059-he-is-risen' : ", '', unit('test/content.unit.ts')),
    ('Made for you hides Send again', 'src/madeForYou/Screen.tsx', ': <PillButton disabled={!text.trim()} onPress={() => void submit()}>', ': !!text.trim() && <PillButton onPress={() => void submit()}>', render('paid sessions render every state')),
    ('A19 text size left at largest', '../scripts/device-gate/checks.ts', "finally { size('large', false); }", 'finally {}', ['node_modules/.bin/tsx', '--test', '../scripts/device-gate/test/harness.test.ts']),
    ('A19 unwritten picture passes', '../scripts/device-gate/checks.ts', 'if (!existsSync(file) || !statSync(file).size) throw', 'if (false) throw', ['node_modules/.bin/tsx', '--test', '../scripts/device-gate/test/harness.test.ts']),
]

for label, path, old, new, command in MUTATIONS:
    file = app / path
    original = file.read_text()
    if old not in original:
        print(f'MISSING TARGET: {label}')
        continue
    file.write_text(original.replace(old, new, 1))
    try:
        out = subprocess.run(command, cwd=app, capture_output=True, text=True, timeout=900)
        text = out.stdout + out.stderr
        verdict = 'RED' if out.returncode else 'GREEN (test does not prove it)'
        fails = [line.strip()[:160] for line in text.splitlines() if line.strip().startswith('✖')][:2]
        print(f'{verdict}: {label} {fails}', flush=True)
    finally:
        file.write_text(original)
