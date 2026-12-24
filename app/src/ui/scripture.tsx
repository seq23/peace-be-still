import React from 'react';
import { type StyleProp, type TextStyle } from 'react-native';
import { Text } from './Text';
import { displayRuns, splitTitle } from '../bible/core';
import { fonts } from '../theme/tokens';

/** A psalm's heading, on its own small line at the head of its verse; it sits inside the verse's own Text. */
export function psalmTitle(title: string) {
  return title ? <Text testID="psalm-title" style={{ fontFamily: fonts.serifItalic, fontSize: 13 }}>{displayRuns(title).map(run => run.text).join('')}{'\n'}</Text> : null;
}

/**
 * The ONE way stored Scripture is drawn: the KJV's [supplied words] in italics, never brackets, and no
 * paragraph mark (displayRuns). Every screen that shows a verse (player, reader, daily verse) uses this.
 */
export function ScriptureText({ text, at, style, testID }: { text: string; at: Parameters<typeof splitTitle>[1]; style?: StyleProp<TextStyle>; testID?: string }) {
  const verse = splitTitle(text, at);
  return (
    <Text style={style} testID={testID}>
      {psalmTitle(verse.title)}
      {displayRuns(verse.text).map((run, index) => run.italic
        ? <Text key={index} style={{ fontFamily: fonts.serifItalic }}>{run.text}</Text>
        : run.text)}
    </Text>
  );
}
