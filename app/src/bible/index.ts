// The app's Bible: one bundled SQLite file per translation, opened only when first read. How a file is opened
// is per platform: open.ts on phones (expo-sqlite, a copy in app storage), open.web.ts on the web preview.
// Rebuild the files with `python3 scripts/import-bibles.py` (from the repo root).
import { openBible } from './open';
import { shareOpens } from './core';

export * from './core';

/** `await bible('KJV')` then `.verse('John', 3, 16)`, `.chapter('Salmos', 23)` or `.search('corazon')`. */
export const bible = shareOpens(openBible);
