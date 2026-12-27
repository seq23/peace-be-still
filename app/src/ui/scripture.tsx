import React from 'react';
import { StyleSheet, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native';
import { Text } from './Text';
import { displayRuns, splitTitle } from '../bible/core';
import { fonts } from '../theme/tokens';
import { hangulWords, spokenScale } from './index';

export const TITLE_SIZE = 13;

/** The words of a stored verse as they are read: no paragraph mark, no brackets. */
export const readWords = (text: string) => displayRuns(text).map(run => run.text).join('');

/** The words of a stored verse that hold one of its [supplied words], so are drawn in italics. */
const italicWords = (text: string) => readWords((text.match(/[^\s[\]]*\[[^\]]*\][^\s[\]]*/g) ?? []).join(' '));

/**
 * How far a verse of `size` may grow before one of its words, or of its psalm heading, breaks in two. `inset`: as
 * spokenScale's.
 */
export function verseScale({ title, text }: { title: string; text: string }, size: number, width: number, inset?: number): number {
  return Math.min(spokenScale(readWords(text), size, width, 'serif', inset), spokenScale(italicWords(text), size, width, 'italic', inset),
    spokenScale(readWords(title), TITLE_SIZE, width, 'italic', inset));
}

/** A psalm's heading, on its own small line at the head of its verse; it sits inside the verse's own Text. */
export function psalmTitle(title: string) {
  return title ? <Text testID="psalm-title" style={{ fontFamily: fonts.serifItalic, fontSize: TITLE_SIZE }}>{displayRuns(title).map(run => run.text).join('')}{'\n'}</Text> : null;
}

/**
 * The ONE way stored Scripture is drawn: the KJV's [supplied words] in italics, never brackets, and no
 * paragraph mark (displayRuns). Every screen that shows a verse (player, reader, daily verse) uses this.
 */
export function ScriptureText({ text, at, style, testID, inset }: { text: string; at: Parameters<typeof splitTitle>[1]; style?: StyleProp<TextStyle>; testID?: string; inset?: number }) {
  const { width } = useWindowDimensions();
  const verse = splitTitle(text, at);
  const korean = hangulWords(readWords(verse.text));
  return (
    <Text style={[style, korean.style]} testID={testID} lineBreakStrategyIOS={korean.lineBreakStrategyIOS}
      maxFontSizeMultiplier={verseScale(verse, StyleSheet.flatten(style)?.fontSize ?? 14, width, inset)}>
      {psalmTitle(verse.title)}
      {displayRuns(verse.text).map((run, index) => run.italic
        ? <Text key={index} style={{ fontFamily: fonts.serifItalic }}>{run.text}</Text>
        : run.text)}
    </Text>
  );
}
