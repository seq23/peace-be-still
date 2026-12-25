// Picture branch only: one live video is called "no words of its own", to picture that layout.
import { readFileSync, writeFileSync } from 'node:fs';

const file = 'src/shorts/logic.ts';
const find = 'if (r.wordsInVideo === false) item.wordsInVideo = false;';
const text = readFileSync(file, 'utf8');
if (!text.includes(find)) throw new Error(`NAMED STOP SHOT_PATCH_MISSED: ${file} has no "${find}"`);
writeFileSync(file, text.replace(find, `if (r.wordsInVideo === false || r.id === 'hh-core-002-red-sea') item.wordsInVideo = false;`));
console.log('OUTPUT no-words: hh-core-002-red-sea is seeded as a video without words');
