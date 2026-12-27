// Every word on every screen is drawn through these two, so a fixed line height can never cut letters again (line.ts).
// At normal text size, on iPhone and on the web, the style passes through untouched (Korean gets its keep-all).
import * as React from 'react';
import { Platform, StyleSheet, Text as NativeText, TextInput as NativeTextInput, useWindowDimensions } from 'react-native';
import type { StyleProp, TextInputProps, TextProps, TextStyle } from 'react-native';
import { cutsLetters } from './line';
import { fitScale, pageRoom } from './wordFit';
import type { ReadingFont } from './wordFit';

function useRoom(style: StyleProp<TextStyle>, scaling: boolean | undefined): StyleProp<TextStyle> {
  const { fontScale } = useWindowDimensions();
  if (Platform.OS !== 'android' || scaling === false) return style;
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  return cutsLetters(flat.lineHeight, flat.fontSize, fontScale, Platform.OS) ? [style, { lineHeight: undefined }] : style;
}

// A heading or a large line grows no further than its longest word fits, so no word breaks in two at the largest
// text sizes ("answer/s"). A caller's own maxFontSizeMultiplier wins. Reading sizes (under 19 pt) are never capped.
const HEADLINE_SIZE = 19;
// The most any screen's containers take beyond the page's own padding: 24 pt and a border on each side.
const HEADLINE_INSET = 50;

const wordsOf = (node: React.ReactNode): string =>
  typeof node === 'string' || typeof node === 'number' ? String(node)
    : Array.isArray(node) ? node.map(wordsOf).join('')
      : React.isValidElement<{ children?: React.ReactNode }>(node) ? wordsOf(node.props.children) : '';

const fontOf = (family = ''): ReadingFont => family.includes('Italic') ? 'italic' : family.includes('Caslon') ? 'serif' : 'body';

function useHeadlineCap(style: StyleProp<TextStyle>, children: React.ReactNode, own: number | null | undefined) {
  const { width } = useWindowDimensions();
  if (own != null) return own; // null means the same as not given
  const { fontSize = 0, fontFamily }: TextStyle = StyleSheet.flatten(style) ?? {};
  const words = fontSize >= HEADLINE_SIZE ? wordsOf(children) : '';
  return words ? fitScale(words, fontSize, pageRoom(width, HEADLINE_INSET), fontOf(fontFamily)) : undefined;
}

/**
 * Korean is written with spaces between words, and a reader expects a line to break only there (CSS keep-all;
 * iOS "hangul-word"), never inside a word. Only for Hangul with no Chinese characters: Chinese has no spaces, so
 * keep-all would never break it. The words are read from the paragraph's own text (nested runs inherit it).
 * Every `Text` below asks this itself. Android's Text has no such setting, so there a line may still break inside
 * a word.
 */
export function hangulWords(children: React.ReactNode): { lineBreakStrategyIOS?: 'hangul-word'; style?: TextStyle } {
  const text = React.Children.toArray(children).filter(child => typeof child === 'string' || typeof child === 'number').join('');
  return /\p{Script=Hangul}/u.test(text) && !/\p{Script=Han}/u.test(text)
    ? { lineBreakStrategyIOS: 'hangul-word', style: { wordBreak: 'keep-all' } as TextStyle } : {};
}

export function Text({ style, maxFontSizeMultiplier, lineBreakStrategyIOS, ...props }: React.ComponentProps<typeof NativeText> & TextProps) {
  const cap = useHeadlineCap(style, props.children, maxFontSizeMultiplier);
  const room = useRoom(style, props.allowFontScaling);
  const words = hangulWords(wordsOf(props.children));
  return <NativeText {...props} maxFontSizeMultiplier={cap} lineBreakStrategyIOS={lineBreakStrategyIOS ?? words.lineBreakStrategyIOS} style={words.style ? [room, words.style] : room} />;
}

export function TextInput({ style, ...props }: React.ComponentProps<typeof NativeTextInput> & TextInputProps) {
  return <NativeTextInput {...props} style={useRoom(style, props.allowFontScaling)} />;
}
