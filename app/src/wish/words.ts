// The starters of "Say it as if it's here". Tapping one swaps the opening words and keeps the rest of hers.
// No model reads anything here.
const stem = (starter: string) => starter.replace(/…$/, '');
// Chinese is written without spaces; every other language here puts one after the opening words.
const gap = (starter: string) => (/\p{Script=Han}/u.test(starter) ? '' : ' ');

/** Her words without whichever starter opens them. */
function rest(text: string, starters: string[]) {
  const found = starters.map(stem).sort((a, b) => b.length - a.length)
    .find(s => text.startsWith(s) && (!gap(s) || text.length === s.length || /\s/.test(text[s.length])));
  return found ? text.slice(found.length).trimStart() : text.trimStart();
}

export const withStarter = (text: string, starter: string, starters: string[]) => `${stem(starter)}${gap(starter)}${rest(text, starters)}`;

/** Nothing of hers yet: an empty box, or a starter with nothing after it. */
export const isBareStarter = (text: string, starters: string[]) => !rest(text, starters).trim();
