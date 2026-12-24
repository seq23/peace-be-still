"""Undo each fix once (A16, A5, A6, A7, A9, A2), run its test, put the file back. Run under ~/bin/heavy."""
import pathlib
import subprocess

app = pathlib.Path('/Users/sequoiataylor/GitHub/.wt-pbs-small/app')
CONTENT = ['npx', 'tsx', '--test', 'test/content.unit.ts']
NIGHT = ['npx', 'tsx', '--test', 'test/ownNight.unit.ts']


def render(name):
    return ['node', 'test/support/render-build.mjs', '--test-name-pattern', name]


R = 'src/ownNight/Recorder.tsx'
MUTATIONS = [
    ('A16 a money line missing', 'src/screens/daily/content.ts', "  { line: 'mindset.money.12', topic: 'money' },\n", '', CONTENT),
    ('A5 nothing said about kept nights', 'src/ownNight/Entry.tsx', 'setKept(!!list?.length)', 'setKept(false)', render('A5:')),
    ('A6 reply not announced', 'src/chat/ChatScreen.tsx', 'if (res.text) AccessibilityInfo.announceForAccessibility(res.text);', '', render('A6:')),
    ('A6 failure not announced', 'src/chat/ChatScreen.tsx', 'AccessibilityInfo.announceForAccessibility(said);', '', render('A6:')),
    ('A6 Send back to 40', 'src/chat/ChatScreen.tsx', 'send: { width: 44, height: 44, borderRadius: 22', 'send: { width: 40, height: 40, borderRadius: 20', render('A6:')),
    ('A7 blank while waiting', 'src/chat/ChatScreen.tsx', '    return <View testID="chat-loading"', '    return null;\n    return <View testID="chat-loading"', render('A7:')),
    ('A9 words not put back', 'src/ownNight/Screen.tsx', ': { ...current, ...old }));', ': current));', render('A9:')),
    ('A9 crisis words kept', 'src/ownNight/Screen.tsx', 'const words = crisis ? {} : {', 'const words = {', render('A9:')),
    ('A9 draft kept after save or cancel', 'src/ownNight/Screen.tsx', "if (start.isNew) void drafts?.keep('{}').catch(() => undefined); };", '};', render('A9:')),
    ('A9 draft file never written', 'src/ownNight/shelf.ts', 'typed.write(text); },', 'void text; },', NIGHT),
    ('A12 the note names a night everywhere', 'app/wish.tsx', "mayWriteOwnNight(settings) ? 'wish.hope.note' : 'wish.hope.noteOnly'", "'wish.hope.note'", render('A12:')),
    ('A14 journal says nothing before saving', 'src/screens/daily/Daily.tsx', "<Body>{t('daily.journalWhere')}</Body>", '', render('Saved verses and the journal')),
    ('A14 Back without its arrow', 'src/screens/daily/Daily.tsx', "<BackLink onPress={back}>{t('common.back')}</BackLink>", "<TextLink onPress={back}>{t('common.back')}</TextLink>", render('Saved verses and the journal')),
    ('A2 quiet not noticed', R,'const QUIET_DB = -45;', 'const QUIET_DB = -999;', render('A2: a very quiet')),
    ('A2 full phone records anyway', R, "if (lowOnSpace()) { setState('full'); return; }", '', render('A2: a phone')),
    ('A2 no way to Settings', R, 'onPress={() => void Linking.openSettings()}', 'onPress={() => undefined}', render('A2: a phone')),
    ('A2 too short called a failed save', R, "setState('short'); return;", "setState('failed'); return;", render('an empty recording')),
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
