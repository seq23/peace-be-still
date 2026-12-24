"""Undo each price-screen fix once, run its test, put the file back. Run under ~/bin/heavy."""
import pathlib
import subprocess

app = pathlib.Path('/Users/sequoiataylor/GitHub/.wt-pbs-small/app')
SCREEN = ['node', 'test/support/render-build.mjs', '--test-name-pattern', 'sentence about training in every state']

MUTATIONS = [
    ('price screen: own-words note gone for adults', 'app/paid/index.tsx',
     "t(teen ? 'paid.madeForYouNoteTeen' : 'paid.madeForYouNote')", "teen ? t('paid.madeForYouNoteTeen') : ''", SCREEN),
    ('price screen: second training line back for adults', 'app/paid/index.tsx',
     "{teen && <Body size={14} muted={false}>{t('paid.noTrainingTeen')}</Body>}",
     "<Body size={14} muted={false}>{t(teen ? 'paid.noTrainingTeen' : 'paid.noTraining')}</Body>", SCREEN),
    ('price screen: owner sentence gone', 'app/paid/index.tsx',
     "{t(teen ? 'paid.fairUseTeen' : 'paid.fairUse', { count: PAID_CHAT_MESSAGES })}",
     "{teen ? t('paid.fairUseTeen', { count: PAID_CHAT_MESSAGES }) : ''}", SCREEN),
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
