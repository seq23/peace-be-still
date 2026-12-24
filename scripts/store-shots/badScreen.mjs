// What on a screen means the picture may not be used. The error and preview lines count in any case; the preview's
// TEST label only in capitals, as it is written, because a Bible story may say "that wisdom was put to the test".
const LINES = /could not be loaded|no se pudo cargar|not available here|no está disponible|\(preview\)|\(vista previa\)/i;
const TEST_LABEL = /\bTEST\b/;

export const badOnScreen = (text) => (text.match(LINES) ?? text.match(TEST_LABEL))?.[0] ?? null;
