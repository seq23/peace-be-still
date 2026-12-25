// Temporary, tmp/ branch only: undo one fix, so its own test is seen to go red. Run from app/.
import { readFileSync, writeFileSync } from 'node:fs';

const changes = {
  root: [['app/_layout.tsx', 'const light = useLightStatusBar() || saveFailed;', 'const light = c.dark || saveFailed;'],
    ['app/_layout.tsx', ", ...(Platform.OS === 'ios' && { statusBarStyle: light ? 'light' as const : 'dark' as const })", '']],
  giveback: [['src/ui/index.tsx', 'return () => { nightScreens.delete(screen); tellNight(); };', '']],
  pillow: [['src/wish/quiet.tsx', '<NightStatusBar />\n', '']],
  languages: [['plugins/wish-widget.js', "['-ko', 'ko'], ", '']],
  nowish: [['plugins/wish-widget.js', '</FrameLayout>\n`;', '  <TextView android:text="@string/pbs_widget_wish" />\n</FrameLayout>\n`;']],
  tmpcopies: [['test/bibleOpen.unit.ts', "process.on('exit', () => rmSync(root, { recursive: true, force: true }));\n", '']],
};

const name = process.argv[2];
if (name !== 'none' && !changes[name]) throw new Error(`NAMED STOP NO_SUCH_MUTATION: ${name}`);
for (const [file, from, to] of changes[name] ?? []) {
  const text = readFileSync(file, 'utf8');
  if (text.split(from).length !== 2) throw new Error(`NAMED STOP MUTATION_NOT_APPLIED: ${name} in ${file}`);
  writeFileSync(file, text.replace(from, () => to));
}
console.log('MUTATION', name, 'applied');
