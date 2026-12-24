"""Undo each guard in turn, run only its test, and put the file back exactly as it was."""
import subprocess, sys, pathlib

APP = pathlib.Path(__file__).resolve().parents[1] / 'app'
UNIT = lambda f: ['npx', 'tsx', '--test', '--test-reporter=spec', f'test/{f}']
RENDER = lambda name: ['node', 'test/support/render-build.mjs', '--test-reporter=spec', f'--test-name-pattern=^{name}:']

MUTATIONS = [
    ('letter opens before its day', 'src/wish/book.ts', '!r.openedAt && today >= r.opensOn ?', '!r.openedAt ?', UNIT('quiet.unit.ts')),
    ('letter opens twice', 'src/wish/book.ts', 'r.id === id && !r.openedAt && today', 'r.id === id && today', UNIT('quiet.unit.ts')),
    ('deleting a letter keeps its words', 'src/wish/book.ts', "filter(r => !(isLetter(r) && r.id === id))", 'filter(r => r !== null)', UNIT('quiet.unit.ts')),
    ('letters stop holding the screens open', 'src/wish/open.ts', ' || book.letters.length > 0 || !!book.letterDraft', '', UNIT('wish.unit.ts')),
    ('a quiet day is not kept', 'src/wish/ways.ts', '({ ...d, quiet: 1 })', 'd', UNIT('quiet.unit.ts')),
    ('a quiet day is written for a let-go wish', 'src/wish/ways.ts', 'if (await wishNow() !== wishId) return false;', '', UNIT('quiet.unit.ts')),
    ('the wheel passes twelve lines', 'src/wish/quiet.tsx', 'next.length < WHEEL_LINES &&', 'next.length <= WHEEL_LINES &&', RENDER('wheel')),
    ('Stop marks the minute', 'src/wish/quiet.tsx', 'onPress={() => { setFrom(null); setLeft(MINUTE); }}', "onPress={() => { setFrom(null); setLeft(MINUTE); void wishWays.quiet(wishId, today()); }}", RENDER('quiet minute')),
    ('cups marked before she drinks', 'src/wish/quiet.tsx', '(at + 1 < CUPS.length ? setAt(at + 1) : void finish())', '(at + 1 < CUPS.length - 1 ? setAt(at + 1) : void finish())', RENDER('two cups')),
    ('pillow hides a failed save', 'src/wish/quiet.tsx', "const did = () => void wishWays.quiet(wishId, today()).then(ok => setNotSaved(!ok));", "const did = () => void wishWays.quiet(wishId, today());", RENDER('pillow')),
    ('a sealed letter draws its words', 'src/wish/quiet.tsx', "<Kept key={letter.id} letter={letter} title={t('quiet.letter.waitingOne'", "<Kept key={letter.id} body={letter.text} letter={letter} title={t('quiet.letter.waitingOne'", RENDER('letter')),
]


def main():
    only = sys.argv[1:]
    bad = 0
    for label, file, old, new, cmd in MUTATIONS:
        if only and label not in only:
            continue
        path = APP / file
        original = path.read_text()
        if original.count(old) != 1:
            print(f'NOMATCH {label}: {original.count(old)} matches'); bad = 1; continue
        try:
            path.write_text(original.replace(old, new))
            run = subprocess.run(cmd, cwd=APP, capture_output=True, text=True, timeout=600)
        finally:
            path.write_text(original)
        red = [l.strip() for l in (run.stdout + run.stderr).splitlines() if l.strip().startswith('✖')]
        print(f"{'RED' if run.returncode else 'GREEN'} exit={run.returncode} {label} | {(red[0] if red else '')[:170]}", flush=True)
        # Red must come from a named failing test, never from a build that would not start.
        if not run.returncode or not red:
            bad = 1
            print((run.stdout + run.stderr)[-3000:])
    sys.exit(bad)


main()
