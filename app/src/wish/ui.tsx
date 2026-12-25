// The few pieces the wish screens share: the writing box, choices in a grid, her line, and the help link.
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, View, useWindowDimensions, type TextInputProps } from 'react-native';
import { Text, TextInput } from '../ui/Text';
import { HelpLine, phoneRegion } from '../chat/HelpLine';
import { t as translate, type Key } from '../i18n';
import { journeyLanguage } from '../model';
import { useSettings, useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, TextLink, hangulWords, usePalette } from '../ui';
import { wishLanguage } from './open';

/** The wish screens' words: her journey language, or English while hers is held (open.ts). */
export function useWishT() {
  const { settings } = useSettings();
  const locale = wishLanguage(journeyLanguage(settings));
  return useMemo(() => {
    const t = (key: Key, values: Record<string, string | number> = {}) => translate(key, { ...values, locale });
    t.locale = locale;
    return t;
  }, [locale]);
}

/** 390 pt phones and wider; below it the grids give up a column. */
export const useWide = () => useWindowDimensions().width >= 380;

/** Keeps the button above the keyboard on both platforms (both draw edge to edge). */
export function AboveKeyboard({ children }: { children: React.ReactNode }) {
  const c = usePalette();
  return <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.bg }}>{children}</KeyboardAvoidingView>;
}

export function WritingBox({ height, style, ...props }: TextInputProps & { height: number }) {
  const c = usePalette();
  return <TextInput multiline placeholderTextColor={c.muted} {...props}
    style={[{ minHeight: height, borderWidth: 1, borderColor: c.line, borderRadius: 16, padding: 14, color: c.ink, backgroundColor: c.card, fontFamily: fonts.serif, fontSize: 19, lineHeight: 27, textAlignVertical: 'top' }, style]} />;
}

export function Grid({ children, label, role }: { children: React.ReactNode[]; label?: string; role?: 'radiogroup' }) {
  return <View role={role} aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

/** Her wish above the box. While she types it folds, so the box and the button stay in reach. */
export function HerLine({ text, typing }: { text: string; typing: boolean }) {
  const c = usePalette();
  const wide = useWide();
  const words = hangulWords(text);
  return <Text testID="her-line" numberOfLines={typing ? (wide ? 2 : 1) : undefined} lineBreakStrategyIOS={words.lineBreakStrategyIOS}
    style={[{ fontFamily: fonts.serif, fontSize: 19, lineHeight: 26, color: c.muted }, words.style]}>{text}</Text>;
}

export function Alert({ children }: { children: string }) {
  const c = usePalette();
  return <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body, fontSize: 16, lineHeight: 23 }}>{children}</Text>;
}

/** One quiet line at the foot of every writing screen. Nothing she writes is read to decide whether to show it. */
export function NeedPerson() {
  const t = useWishT();
  const hers = useT('journey');
  const c = usePalette();
  const [open, setOpen] = useState(false);
  return <View style={{ gap: 6 }}>
    <TextLink onPress={() => setOpen(!open)}>{`${t('wish.needPerson')}  ›`}</TextLink>
    {open ? <HelpLine testID="wish-help" region={phoneRegion()} t={hers} style={{ color: c.muted, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 }} link={c.accent} /> : null}
  </View>;
}

/** The screen when her saved wish cannot be read: said plainly, never shown as "nothing yet". */
export function Unreadable({ retry }: { retry: () => void }) {
  const t = useWishT();
  return <View style={{ gap: 6 }}>
    <Body muted={false}>{t('wish.unreadable')}</Body>
    <TextLink onPress={retry}>{t('reader.retry')}</TextLink>
  </View>;
}
