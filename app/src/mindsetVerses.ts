// The Mindset door's optional verses (her ask 29 Nov 2026: "when on the new age side u can still bring in the
// word"). Off unless she turns on "Weave scripture in". Only references live here: the words are always read from
// the stored KJV / RV1909 / 개역한글 / 和合本, never typed. One list for the app and the Worker (worker/src/shared.ts).
// Chosen for renewing the mind, picturing and calm; no verse here promises an outcome.
export const MINDSET_VERSES = [
  'Romans 12:2',
  'Philippians 4:8',
  'Hebrews 11:1',
  'Isaiah 26:3',
  '2 Timothy 1:7',
  'Proverbs 4:23',
  'Psalm 46:10',
  '2 Corinthians 4:18',
  'Joshua 1:9',
  'Philippians 4:13',
] as const;

/** A steady pick: the same number gives the same verse (a day of the year, or a conversation's turn). */
export function mindsetVerseFor(n: number): (typeof MINDSET_VERSES)[number] {
  const i = ((Math.trunc(n) % MINDSET_VERSES.length) + MINDSET_VERSES.length) % MINDSET_VERSES.length;
  return MINDSET_VERSES[i];
}
