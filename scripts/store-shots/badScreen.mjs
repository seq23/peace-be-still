// What on a screen means the picture may not be used. The error and preview lines count in any case; the preview's
// TEST label only in capitals, as it is written, because a Bible story may say "that wisdom was put to the test".
// A message count ("3 of 5 messages left today") is refused too, in the app's own words in every language.
import { readFileSync } from 'node:fs';

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const COUNTS = new RegExp(['en', 'es', 'ko', 'zh-Hans', 'zh-Hant'].flatMap((lang) => {
  const words = JSON.parse(readFileSync(new URL(`../../app/src/i18n/${lang}.json`, import.meta.url), 'utf8'));
  return ['chat.left', 'ownNight.remaining'].flatMap((key) => Object.values(words[key])
    .map((line) => escape(line).replace(/%\\\{(?:count|limit)\\\}/g, '\\d+')));
}).join('|'));
const LINES = /could not be loaded|no se pudo cargar|not available here|no está disponible|\(preview\)|\(vista previa\)/i;
const TEST_LABEL = /\bTEST\b/;

export const badOnScreen = (text) => (text.match(LINES) ?? text.match(TEST_LABEL) ?? text.match(COUNTS))?.[0] ?? null;
