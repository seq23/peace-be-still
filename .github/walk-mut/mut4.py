"""Undo each fix once (A1, A20, O1, A11, A10), run its test, put the file back. Run under ~/bin/heavy."""
import pathlib
import subprocess

app = pathlib.Path('/Users/sequoiataylor/GitHub/.wt-pbs-small/app')
NET = ['npx', 'tsx', '--test', 'test/netLimits.unit.ts']
CRASH = ['npx', 'tsx', '--test', 'test/crash.unit.ts']
REM = ['npx', 'tsx', '--test', 'test/reminder.unit.ts']
RENDER = ['node', 'test/support/render-build.mjs']
SAVE = ['npx', 'tsx', '--test', 'test/saving.unit.ts']
NOTE = '<UnlimitedNote age={settings.age} t={t} />'

MUTATIONS = [
    ('A1 limit helper waits for ever', 'src/net.ts', 'return await Promise.race([run(stop.signal), late]);', 'return await run(stop.signal);', NET),
    ('A1 written-night report no short limit', 'src/ownNight/api.ts', '{ ownNight: true, reason }, fetcher, CALL_WAIT_MS)', '{ ownNight: true, reason }, fetcher)', NET),
    ('A1 made for you no limit', 'src/madeForYou/api.ts', 'within(waitMs, ', 'within(1e9, ', NET),
    ('A1 shorts no limit', 'src/shorts/catalog.ts', 'within(CALL_WAIT_MS, ', 'within(1e9, ', NET),
    ('A1 story pictures no limit', 'src/story/art.ts', 'within(CALL_WAIT_MS, ', 'within(1e9, ', NET),
    ('A20 reads inside the typed words', 'src/crash/report.ts', 'stack = stack.slice(at + message.length);', '', CRASH),
    ('A20 every age sends', 'src/crash/report.ts', "adult = age === 'adult';", 'adult = true;', CRASH),
    ('O1 no line on the paid button', 'src/purchases/PaidOffer.tsx', '\n    ' + NOTE, '\n', RENDER),
    ('O1 no line on the paid card', 'src/purchases/PaidOffer.tsx', '\n      ' + NOTE, '\n', RENDER),
    ('O1 no line under the chat limit button', 'src/chat/ChatScreen.tsx', '&& <UnlimitedNote age={settings.age} t={t} />', '&& null', RENDER),
    ('O1 teen gets the adult line', 'src/purchases/PaidOffer.tsx', "age === 'teen' ? 'paid.fairUseTeen'", "age === 'never' ? 'paid.fairUseTeen'", RENDER),
    ('A11 chosen 3-6-9 not restored', 'src/reminders/reminder.ts', 'if (content.may369 && state.kept369)', 'if (false && state.kept369)', REM),
    ('A10 lock screen says 3-6-9', 'src/i18n/en.json', '"reminder.body.369": "A quiet moment is here when you want it."', '"reminder.body.369": "Time for your 3-6-9."', REM),
    ('saving rounds up', 'src/purchases/saving.ts', 'Math.floor(', 'Math.ceil(', SAVE),
    ('saving shown under 10 per cent', 'src/purchases/saving.ts', 'percent >= 10 ?', 'percent >= 0 ?', SAVE),
    ('saving shown with a price missing', 'src/purchases/saving.ts', 'if (!yearly || !monthly || !(yearly > 0) || !(monthly > 0)) return null;', 'yearly = yearly || 0; monthly = monthly || 1;', SAVE),
    ('saving line off the price screen', 'app/paid/index.tsx', 'testID="yearly-saving"', 'testID="yearly-saving-gone"', RENDER),
]

for name, rel, old, new, command in MUTATIONS:
    path = app / rel
    original = path.read_text()
    if old not in original:
        print(f'{name}: TARGET NOT FOUND', flush=True)
        continue
    path.write_text(original.replace(old, new, 1))
    try:
        run = subprocess.run(command, cwd=app, capture_output=True, text=True, timeout=900)
        out = run.stdout + run.stderr
        summary = [l for l in out.splitlines() if l.startswith(('ℹ pass', 'ℹ fail', '✖'))]
        print(f'{name}: exit {run.returncode} | ' + ' | '.join(summary[:6])[:700], flush=True)
    except subprocess.TimeoutExpired:
        print(f'{name}: TIMEOUT', flush=True)
    finally:
        path.write_text(original)
