// Every word on every screen is drawn through these two, so a fixed line height can never cut letters again (line.ts).
// At normal text size, on iPhone and on the web, the style passes through untouched.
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

export function Text({ style, maxFontSizeMultiplier, ...props }: React.ComponentProps<typeof NativeText> & TextProps) {
  const cap = useHeadlineCap(style, props.children, maxFontSizeMultiplier);
  return <NativeText {...props} maxFontSizeMultiplier={cap} style={useRoom(style, props.allowFontScaling)} />;
}

export function TextInput({ style, ...props }: React.ComponentProps<typeof NativeTextInput> & TextInputProps) {
  return <NativeTextInput {...props} style={useRoom(style, props.allowFontScaling)} />;
}
