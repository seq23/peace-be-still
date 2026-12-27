/**
 * How wide the widest word of a text runs, so that words read at her text size stop growing before one of them
 * breaks in two. React Native cannot measure text before it is drawn, so these are the advance widths (thousandths
 * of an em) of the reading fonts. test/screens.render.tsx holds them against the real font files over every
 * word of the five bundled Bibles.
 */
export type ReadingFont = 'serif' | 'italic' | 'body';

// An accented letter is as wide as its letter, so accents are dropped before the look-up.
const CHARS = "!\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~¡«¶·»¿Ææ‐–—‘’‚“”„…‹›";
const WIDTHS: Record<ReadingFont, number[]> = {
  // Libre Caslon Text 400
  serif: [301,370,674,537,807,812,218,305,305,481,502,263,465,262,363,640,420,579,554,582,547,590,493,595,591,284,286,519,566,520,411,875,744,699,774,810,692,650,808,857,374,362,783,656,1012,828,836,663,836,733,599,754,774,721,1090,787,709,676,324,364,324,499,696,170,525,602,535,607,560,351,514,619,300,280,591,289,907,611,616,615,602,415,435,350,598,566,849,579,572,513,327,272,327,588,273,436,583,282,436,404,1029,836,625,753,1074,245,242,263,437,434,455,822,280,280],
  // Libre Caslon Text 400 Italic: a supplied word or a psalm heading
  italic: [336,372,667,577,961,931,220,318,329,487,512,289,480,282,345,645,429,607,593,556,543,578,520,621,578,327,331,589,628,582,483,920,748,715,742,805,713,644,798,859,392,380,743,695,994,815,804,653,804,740,589,735,778,734,1029,744,716,697,364,627,363,498,718,119,604,575,498,603,485,324,527,595,340,306,560,316,891,629,557,566,571,455,441,339,618,614,905,568,546,556,359,311,358,587,314,478,565,298,476,465,1040,804,0,761,1082,263,256,275,455,448,464,764,302,300],
  // Figtree 400
  body: [298,320,629,563,786,644,200,352,352,481,623,226,417,208,389,641,413,559,544,621,575,566,537,614,566,253,259,623,623,623,504,989,677,611,721,688,592,543,760,751,271,515,610,520,846,774,776,579,780,626,614,552,707,693,960,614,604,641,324,389,324,551,438,221,510,586,541,586,546,369,587,558,232,269,485,220,851,558,580,591,578,338,466,378,558,520,784,475,526,491,385,257,385,567,294,551,546,254,551,463,1001,878,708,550,1100,181,181,212,330,330,313,613,359,359],
};
// A character not in the table (Hangul, Chinese, anything new) takes a whole em, which none of them exceeds.
const EM = 1000;
/** The page's own padding and widest column (ui/index styles.wrap). */
export const PAGE_PADDING = 20;
export const PAGE_WIDTH = 520;
// Room for what a sum of single letters leaves out (letter pairs, rounding on the phone).
const SPARE = 1.02;

/** The widest run of `text` that no line break may split, in ems of `font`; never less than one. */
export function widestWordEm(text: string, font: ReadingFont): number {
  // A line may break at a space, after a hyphen or dash, and between any two Chinese characters. Korean keeps a
  // word whole (hangulWords), so each of its words counts entire.
  const units = text.replace(/([-‐–—])/g, '$1 ').split(/\s+|(?=\p{Script=Han})/u);
  return units.reduce((widest, unit) => {
    if (/\p{Script=Hangul}|\p{Script=Han}/u.test(unit)) return Math.max(widest, [...unit].length);
    const letters = [...unit.normalize('NFD').replace(/\p{M}/gu, '')];
    return Math.max(widest, letters.reduce((sum, letter) => {
      const at = CHARS.indexOf(letter);
      return sum + (at < 0 ? EM : WIDTHS[font][at]);
    }, 0) * SPARE / EM);
  }, 1);
}

/** The points a phone `width` wide leaves for words whose container takes `inset` beyond the page's own padding. */
export const pageRoom = (width: number, inset: number) => Math.min(width, PAGE_WIDTH) - 2 * PAGE_PADDING - inset;

/** How far words of `size` may grow before the longest of them is wider than `room`; never below 1. */
export function fitScale(words: string, size: number, room: number, font: ReadingFont = 'serif'): number {
  // Rounded down, so the word is never a fraction of a point wider than its place.
  return Math.max(1, Math.floor(100 * room / (widestWordEm(words, font) * size)) / 100);
}
