// Why her message will not go: the line under the chat box when it is over the Worker's limit.
import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform, Text, View } from 'react-native';
import type { Key, Language } from '../i18n';
import type { usePalette } from '../ui';
import { HelpLine, phoneRegion } from './HelpLine';

/** The Worker refuses a longer message (worker/src/index.ts). */
export const MESSAGE_MAX = 2000;

const line = { fontFamily: 'Figtree_400Regular', fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 8 } as const;

/** Counts the characters over, says so to VoiceOver, and always puts help under it: a message that cannot go may be someone in danger. */
export function TooLong({ text, c, t }: { text: string; c: ReturnType<typeof usePalette>; t: ((key: Key, values?: Record<string, string | number>) => string) & { locale: Language } }) {
  const over = text.trim().length - MESSAGE_MAX;
  const why = over > 0 ? t('chat.tooLong', { count: over }) : '';
  // iOS has no live region, so VoiceOver is told once, when the line appears.
  useEffect(() => { if (why && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(why); }, [over > 0]);
  if (!why) return null;
  return <View>
    <Text testID="too-long" accessibilityLiveRegion="polite" style={[line, { color: c.ink }]}>{why}</Text>
    <HelpLine testID="too-long-help" region={phoneRegion()} t={t} style={[line, { color: c.muted }]} link={c.accent} />
  </View>;
}
