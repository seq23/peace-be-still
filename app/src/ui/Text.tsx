// Every word on every screen is drawn through these two, so a fixed line height can never cut letters again (line.ts).
// At normal text size, on iPhone and on the web, the style passes through untouched.
import * as React from 'react';
import { Platform, StyleSheet, Text as NativeText, TextInput as NativeTextInput, useWindowDimensions } from 'react-native';
import type { StyleProp, TextInputProps, TextProps, TextStyle } from 'react-native';
import { cutsLetters } from './line';

function useRoom(style: StyleProp<TextStyle>, scaling: boolean | undefined): StyleProp<TextStyle> {
  const { fontScale } = useWindowDimensions();
  if (Platform.OS !== 'android' || scaling === false) return style;
  const flat: TextStyle = StyleSheet.flatten(style) ?? {};
  return cutsLetters(flat.lineHeight, flat.fontSize, fontScale, Platform.OS) ? [style, { lineHeight: undefined }] : style;
}

export function Text({ style, ...props }: React.ComponentProps<typeof NativeText> & TextProps) {
  return <NativeText {...props} style={useRoom(style, props.allowFontScaling)} />;
}

export function TextInput({ style, ...props }: React.ComponentProps<typeof NativeTextInput> & TextInputProps) {
  return <NativeTextInput {...props} style={useRoom(style, props.allowFontScaling)} />;
}
