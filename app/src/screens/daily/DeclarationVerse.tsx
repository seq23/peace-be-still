import React, { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native';
import { Text } from '../../ui/Text';
import { bible, citation, displayRuns, formatReference, keepReading, parseReference, splitTitle, translationFor, type Translation, type Verse } from '../../bible';
import { psalmTitle, readWords, TITLE_SIZE, verseScale } from '../../ui/scripture';
import { useT } from '../../settings';
import { Body, hangulWords, spokenScale } from '../../ui';

/**
 * One verse or a short run of verses, always read from the bundled KJV or RV1909, never typed or copied.
 * A failed open or read is tried again (bible() drops a failed open, so a new try opens afresh); the card keeps
 * saying "Loading…" through the quick tries, then "could not be loaded" while slower tries go on. A verse that is
 * simply not there is never retried.
 */
export function useStoredVerses(passage: string, translation: Translation) {
  const request = `${translation}:${passage}`;
  const [result, setResult] = useState<{ request: string; verses: Verse[] | null }>();
  useEffect(() => {
    const ref = parseReference(passage);
    if (!ref?.verse) {
      setResult({ request, verses: null });
      return;
    }
    const { book, chapter, verse } = ref;
    const end = ref.endVerse ?? verse;
    return keepReading(
      () => bible(translation)
        .then(db => end === verse
          ? db.verse(book, chapter, verse).then(row => row ? [row] : [])
          : db.chapter(book, chapter).then(rows => rows.filter(row => row.verse >= verse && row.verse <= end)))
        .then(rows => rows.length ? rows : null),
      verses => setResult({ request, verses }),
    );
  }, [passage, translation, request]);
  return result?.request === request ? result.verses : undefined;
}

/** A passage's heading and words. Only its first verse can open with a heading: a later one would sit in the middle. */
function passageOf(verses: Verse[]) {
  const first = verses[0] && splitTitle(verses[0].text, verses[0]);
  return { title: first?.title ?? '', text: [first?.text ?? '', ...verses.slice(1).map(verse => verse.text)].join(' ') };
}

/**
 * `inset`: given when this is a paragraph of its own, which then stops growing before a word breaks in two (the
 * points its container takes beyond the screen's padding). Without it, the paragraph around it decides.
 */
export function VerseText({ verses, style, inset }: { verses: Verse[]; style?: StyleProp<TextStyle>; inset?: number }) {
  const { width } = useWindowDimensions();
  const passage = passageOf(verses);
  const own = inset === undefined ? undefined : {
    korean: hangulWords(readWords(passage.text)),
    scale: verseScale(passage, StyleSheet.flatten(style)?.fontSize ?? 14, width, inset),
  };
  const first = verses[0] && splitTitle(verses[0].text, verses[0]);
  return <Text testID="scripture-text" style={[style, own?.korean.style]} maxFontSizeMultiplier={own?.scale} lineBreakStrategyIOS={own?.korean.lineBreakStrategyIOS}>
    {psalmTitle(first?.title ?? '')}
    {verses.flatMap((verse, index) => [...(index ? [{ text: ' ', italic: false }] : []), ...displayRuns(index ? verse.text : first!.text)]).map((run, index) =>
      <Text key={index} style={run.italic ? { fontStyle: 'italic' } : undefined}>{run.text}</Text>)}
  </Text>;
}

/**
 * How far the paragraph under her declaration may grow: it stops where a word of the verse or its reference (Figtree),
 * or of a psalm heading (the serif italic, at the heading's own size), would no longer fit the card.
 */
export const declarationScale = (words: string, title: string, width: number) =>
  Math.min(spokenScale(words, 14, width, 'body'), spokenScale(title, TITLE_SIZE, width, 'italic'));

export function DeclarationVerse({ passage }: { passage: string }) {
  const t = useT('journey');
  const translation = translationFor(t.locale);
  const verses = useStoredVerses(passage, translation);
  // The reference is known from the passage alone, so it shows at once; only the words wait on the bundled Bible,
  // whose first open on a fresh install can take many seconds (gate run 46360895543: over 30 s on a busy runner).
  const ref = parseReference(passage);
  const cite = ref ? citation(formatReference(ref, t.locale), translation) : null;
  const { width } = useWindowDimensions();
  if (verses === undefined) return <Body size={14}>{t('reader.loading')}{cite ? <>{'\n'}{cite}</> : null}</Body>;
  if (!verses) return <Body size={14}>{t('daily.verseUnavailable')}</Body>;
  const { title, text } = passageOf(verses);
  const words = [text, cite ?? ''].map(readWords).join(' ');
  return <Body size={14} maxScale={declarationScale(words, readWords(title), width)} readAs={readWords(text)}>
    <VerseText verses={verses} />
    {cite ? <>{'\n'}{cite}</> : null}
  </Body>;
}
