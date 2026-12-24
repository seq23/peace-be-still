import React, { useEffect, useState } from 'react';
import { type StyleProp, type TextStyle } from 'react-native';
import { Text } from '../../ui/Text';
import { bible, citation, displayRuns, formatReference, keepReading, parseReference, splitTitle, translationFor, type Translation, type Verse } from '../../bible';
import { psalmTitle } from '../../ui/scripture';
import { useT } from '../../settings';
import { Body } from '../../ui';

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

export function VerseText({ verses, style }: { verses: Verse[]; style?: StyleProp<TextStyle> }) {
  // Only the first verse of a passage can open with a heading: a later one would sit in the middle of the words.
  const first = verses[0] && splitTitle(verses[0].text, verses[0]);
  return <Text testID="scripture-text" style={style}>
    {psalmTitle(first?.title ?? '')}
    {verses.flatMap((verse, index) => [...(index ? [{ text: ' ', italic: false }] : []), ...displayRuns(index ? verse.text : first!.text)]).map((run, index) =>
      <Text key={index} style={run.italic ? { fontStyle: 'italic' } : undefined}>{run.text}</Text>)}
  </Text>;
}

export function DeclarationVerse({ passage }: { passage: string }) {
  const t = useT('journey');
  const translation = translationFor(t.locale);
  const verses = useStoredVerses(passage, translation);
  // The reference is known from the passage alone, so it shows at once; only the words wait on the bundled Bible,
  // whose first open on a fresh install can take many seconds (gate run 46360895543: over 30 s on a busy runner).
  const ref = parseReference(passage);
  const cite = ref ? citation(formatReference(ref, t.locale), translation) : null;
  if (verses === undefined) return <Body size={14}>{t('reader.loading')}{cite ? <>{'\n'}{cite}</> : null}</Body>;
  if (!verses) return <Body size={14}>{t('daily.verseUnavailable')}</Body>;
  return <Body size={14}>
    <VerseText verses={verses} />
    {cite ? <>{'\n'}{cite}</> : null}
  </Body>;
}
