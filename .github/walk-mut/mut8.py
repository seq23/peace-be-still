"""Undo the two wish-draft halves once each, run the named test, put the file back."""
import pathlib
import subprocess

app = pathlib.Path('/Users/sequoiataylor/GitHub/.wt-pbs-small/app')
TEST = ['node', 'test/support/render-build.mjs', '--test-name-pattern', 'letting it go takes the unsaved night']

MUTATIONS = [
    ('wish: letting go leaves the unsaved night', 'src/wish/phone.ts',
     'try { if (words) await dropDraftOf(words); } catch { return false; }', '', TEST),
    ('wish: letting go drops a draft of other words too', 'src/wish/phone.ts',
     'if (held) await nightDraft.remove();', 'await nightDraft.remove();', TEST),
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
