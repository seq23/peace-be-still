/**
 * Android 14 and up grows a large number less than a small one, so a line height set close to its text size ends up
 * too short once her phone text is turned up, and the tails of g, p and y are cut off. There the line takes the
 * font's own height. A line at least twice its text (a link to tap) has the room and keeps it.
 */
export function cutsLetters(lineHeight: number | undefined, fontSize: number | undefined, fontScale: number, os: string): boolean {
  // 14 is React Native's own size for words whose style names none.
  return os === 'android' && fontScale > 1 && lineHeight !== undefined && lineHeight < 2 * (fontSize ?? 14);
}
