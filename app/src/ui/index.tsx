// The few building blocks every screen uses, so type, colour and spacing are decided once.
import { fitScale, PAGE_PADDING, PAGE_WIDTH, pageRoom, type ReadingFont } from './wordFit';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View, useColorScheme, type StyleProp, type TextStyle, type ViewStyle, useWindowDimensions } from 'react-native';
import { Text } from './Text';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useIsFocused } from 'expo-router';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors, dawn, fonts, MARK, night, type Palette } from '../theme/tokens';
import type { Door } from '../model';
import { clock, inSmallHours } from '../clock';
import { hasCjk } from '../bible/core';

// The night screens in front right now. They do not draw the clock and battery themselves: the root layout does,
// for every screen, from useLightStatusBar.
export const nightScreens = new Set<object>();
const watchers = new Set<() => void>();
const watchNight = (heard: () => void) => { watchers.add(heard); return () => { watchers.delete(heard); }; };
const tellNight = () => watchers.forEach(heard => heard());

/** A screen that is night whatever the phone says needs a light clock and battery while it is in front. */
export function NightStatusBar() {
  const focused = useIsFocused();
  React.useEffect(() => {
    if (!focused) return;
    const screen = {};
    nightScreens.add(screen);
    tellNight();
    return () => { nightScreens.delete(screen); tellNight(); };
  }, [focused]);
  return null;
}

/** Whether the phone's clock and battery are drawn light: the app is night, or a night screen is in front. */
export function useLightStatusBar(): boolean {
  const { dark } = usePalette();
  return React.useSyncExternalStore(watchNight, () => nightScreens.size > 0) || dark;
}

export function usePalette(): Palette & { dark: boolean } {
  // In the small hours the whole app is night, whatever the phone's setting: no bright screen at 3 AM.
  const dark = useColorScheme() === 'dark' || inSmallHours(clock.now());
  return { ...(dark ? colors.dark : colors.light), dark };
}

/** A door's own accent on night surfaces: dawn for God's Word, still water for Mindset (never dawn). */
export function doorLine(door: Door | null | undefined): string {
  return door === 'mindset' ? night.glow : dawn;
}

export function Screen({ children, footer, edges = ['top', 'bottom'], scrollRef, onTouch }: { children: React.ReactNode; footer?: React.ReactNode; edges?: Edge[]; scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>; onTouch?: () => void }) {
  const c = usePalette();
  return (
    // onTouch hears every touch on the screen first and never takes it from what was touched.
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }} onStartShouldSetResponderCapture={onTouch && (() => { onTouch(); return false; })}>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {footer ? <View style={[styles.footer, { borderColor: c.line, backgroundColor: c.bg }]}>{footer}</View> : null}
    </SafeAreaView>
  );
}

/** Every small label: Spline Sans Mono 12, uppercase, letter-spaced. */
export function Label({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const c = usePalette();
  return <WordText maxFontSizeMultiplier={NAME_SCALE} style={[styles.label, { color: c.muted }, style, noTracking(children)]}>{children}</WordText>;
}

/** No letter-spacing on Korean or Chinese text (a label's tracking spreads "새벽 말씀" into single letters). */
export function noTracking(text: unknown): TextStyle | undefined {
  return hasCjk(text) ? { letterSpacing: 0 } : undefined;
}

/**
 * Korean is written with spaces between words, and a reader expects a line to break only there (CSS keep-all;
 * iOS "hangul-word"), never inside a word. Only for Hangul with no Chinese characters: Chinese has no spaces, so
 * keep-all would never break it. The words are read from the paragraph's own text (nested runs inherit it).
 * Android's Text has no such setting, so there a line may still break inside a word.
 */
export function hangulWords(children: React.ReactNode): { lineBreakStrategyIOS?: 'hangul-word'; style?: TextStyle } {
  const text = React.Children.toArray(children).filter(child => typeof child === 'string' || typeof child === 'number').join('');
  return /\p{Script=Hangul}/u.test(text) && !/\p{Script=Han}/u.test(text)
    ? { lineBreakStrategyIOS: 'hangul-word', style: { wordBreak: 'keep-all' } as TextStyle } : {};
}

/** `Text` for a screen that writes its own styles (the night screens): it asks hangulWords itself, on every line. */
export function WordText({ style, ...props }: React.ComponentProps<typeof Text>) {
  const words = hangulWords(props.children);
  return <Text {...props} lineBreakStrategyIOS={words.lineBreakStrategyIOS} style={[style, words.style]} />;
}

// Her text size on an iPhone goes up to 3.5 times. Past about 1.35, words beside a link or a picture get too narrow
// a column and break, so those rows stack (useBigText). Names, titles and the pill also stop growing at a size where
// their longest word still fits the narrowest phone; body text and Scripture keep growing with her setting.
export const NAME_SCALE = 2;
const TITLE_SCALE = 1.7; // Apple's own large title grows about this far.
export function useBigText(): boolean { return useWindowDimensions().fontScale > 1.35; }

/** `maxScale`: how far this title may grow; a screen whose own words would outgrow TITLE_SCALE passes NAME_SCALE. */
export function Title({ children, maxScale = TITLE_SCALE }: { children: React.ReactNode; maxScale?: number }) {
  const c = usePalette();
  const words = hangulWords(children);
  return <Text accessibilityRole="header" maxFontSizeMultiplier={maxScale} lineBreakStrategyIOS={words.lineBreakStrategyIOS} style={[styles.title, { color: c.ink }, words.style]}>{children}</Text>;
}

/**
 * `capped`: the words name a card or a row, so they stop growing with the other names (NAME_SCALE).
 * `maxScale`: a screen's own limit, past which its longest word would be split on the narrowest phone.
 */
export function Body({ children, muted = true, size = 16, style, capped = false, maxScale, readAs }: { children: React.ReactNode; muted?: boolean; size?: number; style?: StyleProp<TextStyle>; capped?: boolean; maxScale?: number; readAs?: string }) {
  const c = usePalette();
  const words = hangulWords(readAs ?? children);
  return <Text maxFontSizeMultiplier={maxScale ?? (capped ? NAME_SCALE : undefined)} lineBreakStrategyIOS={words.lineBreakStrategyIOS} style={[{ fontFamily: fonts.body, fontSize: size, lineHeight: Math.round(size * 1.45), color: muted ? c.muted : c.ink }, words.style, style]}>{children}</Text>;
}

/**
 * How far words of `size` may grow on a phone `width` wide before the longest of them would break in two. `inset`:
 * the points their container takes beyond the screen's own padding; a card's, unless the words sit elsewhere.
 */
export function spokenScale(words: string, size: number, width: number, font: ReadingFont = 'serif', inset = CARD_INSET): number {
  return fitScale(words, size, pageRoom(width, inset), font);
}

/**
 * Her declaration, prayer or morning line, wherever it is shown in a card. It grows with her text size as far as its
 * longest word still fits that card on this phone, so no word ever breaks in two. `maxScale`: a lower limit of the
 * screen's own.
 */
export function SpokenWords({ children, size = 21, maxScale = Infinity }: { children: string; size?: number; maxScale?: number }) {
  const { width } = useWindowDimensions();
  return <Body muted={false} size={size} maxScale={Math.min(maxScale, spokenScale(children, size, width))} style={{ fontFamily: fonts.serif }}>{children}</Body>;
}

export function Card({ children, onPress, label, selected, expanded, role, style }: { children: React.ReactNode; onPress?: () => void; label?: string; selected?: boolean; expanded?: boolean; role?: 'button' | 'radio' | 'link'; style?: StyleProp<ViewStyle> }) {
  const c = usePalette();
  const look = [styles.card, { backgroundColor: c.card, borderColor: selected ? c.accent : c.line, borderWidth: selected ? 2 : 1 }, style];
  if (!onPress) return <View style={look}>{children}</View>;
  return (
    // role + aria-checked are the props both React Native and react-native-web pass to the screen reader
    // (react-native-web drops accessibilityState, so a selected radio was never announced).
    <Pressable role={role ?? 'button'} aria-label={label} aria-checked={role === 'radio' ? !!selected : undefined} aria-expanded={expanded} onPress={onPress} style={({ pressed }) => [look, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

/**
 * An on/off row: the whole row is the one switch (role, state and label on it, 44 pt tall at least), and the
 * drawn track inside it is decoration. The off track is muted ink, so it stands out from the card (3:1 and up).
 */
export function SwitchRow({ title, detail, value, onChange }: { title: string; detail?: string; value: boolean; onChange: (value: boolean) => void }) {
  const c = usePalette();
  // At large text the switch goes under its words, so they get the row's whole width (useBigText).
  const big = useBigText();
  return (
    <Pressable role="switch" aria-checked={value} aria-label={title} accessibilityHint={detail} onPress={() => onChange(!value)}
      style={({ pressed }) => [styles.card, styles.row, { gap: 12, minHeight: 44, backgroundColor: c.card, borderColor: c.line, borderWidth: 1 }, big && styles.stack, pressed && { opacity: 0.85 }]}>
      <View testID="row-words" style={big ? styles.under : styles.grow}>
        <Text maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: fonts.strong, fontSize: 16, color: c.ink }}>{title}</Text>
        {/* The status line stops growing with its title, so it never draws larger than it. */}
        {detail ? <Body size={14} capped>{detail}</Body> : null}
      </View>
      <View testID="switch-track" aria-hidden importantForAccessibility="no-hide-descendants"
        style={{ width: 51, height: 31, borderRadius: 16, padding: 2, justifyContent: 'center', alignItems: value ? 'flex-end' : 'flex-start', backgroundColor: value ? c.accent : c.muted }}>
        <View style={{ width: 27, height: 27, borderRadius: 14, backgroundColor: value ? c.on : c.card }} />
      </View>
    </Pressable>
  );
}

/** The one still-water pill per screen, verb first. */
export function PillButton({ children, onPress, disabled = false }: { children: string; onPress: () => void; disabled?: boolean }) {
  const c = usePalette();
  return (
    // Its name is the words alone: the › is drawn, never read ("Write my moment", not "Write my moment, right angle quote").
    <Pressable accessibilityRole="button" accessibilityLabel={children} disabled={disabled} accessibilityState={{ disabled }} aria-disabled={disabled || undefined} onPress={disabled ? undefined : onPress} style={({ pressed }) => [styles.pill, { backgroundColor: c.accent }, disabled && { opacity: 0.45 }, pressed && !disabled && { opacity: 0.85 }]}>
      <WordText maxFontSizeMultiplier={NAME_SCALE} style={[styles.pillText, { color: c.on }]}>{disabled ? children : `${children}\u00a0\u00a0›`}</WordText>
    </Pressable>
  );
}

/** `danger` is for the tap that destroys something: wine, in an outline, so it never looks like the way out. */
export function TextLink({ children, onPress, style, disabled = false, danger = false }: { children: string; onPress: () => void; style?: StyleProp<ViewStyle>; disabled?: boolean; danger?: boolean }) {
  const c = usePalette();
  const words = hangulWords(children);
  // Its name is the words alone: an arrow is drawn, never read ("Back", not "left arrow Back").
  const name = children.replace(/^←\s+/, '').replace(/\s+›$/, '');
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={name} disabled={disabled} accessibilityState={{ disabled }} aria-disabled={disabled || undefined} onPress={disabled ? undefined : onPress} hitSlop={10} style={[{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', maxWidth: '100%' }, danger && { borderWidth: 1.5, borderColor: c.wine, borderRadius: 22, paddingHorizontal: 18 }, style]}>
      <Text maxFontSizeMultiplier={NAME_SCALE} lineBreakStrategyIOS={words.lineBreakStrategyIOS} style={[{ fontFamily: fonts.strong, fontSize: 15, color: disabled ? c.muted : danger ? c.wine : c.accent }, words.style]}>{children}</Text>
    </Pressable>
  );
}

export function BackLink({ children, onPress }: { children: string; onPress: () => void }) {
  return <TextLink onPress={onPress} style={{ marginBottom: 8 }}>{`←  ${children}`}</TextLink>;
}

export function Chevron() {
  const c = usePalette();
  return <Text importantForAccessibility="no" maxFontSizeMultiplier={NAME_SCALE} style={{ fontFamily: fonts.strong, fontSize: 22, color: c.accent }}>›</Text>;
}

/** One row that opens another screen (More and Settings): its name, an optional current value, and a chevron.
 * `onPress` is required, so a row that opens nothing cannot be drawn. */
export function LinkRow({ label, value, onPress }: { label: string; value?: string | null; onPress: () => void }) {
  const c = usePalette();
  // At large text the value goes under the name; beside it, both were cut in the middle of a word (useBigText).
  const big = useBigText();
  return (
    <Card onPress={onPress} label={label} style={{ paddingVertical: 14 }}>
      <View style={styles.row}>
        <View testID="row-words" style={big ? styles.grow : [styles.grow, styles.beside]}>
          <Text maxFontSizeMultiplier={NAME_SCALE} style={[{ fontFamily: fonts.body, fontSize: 17, color: c.ink }, !big && { flex: 1 }]}>{label}</Text>
          {value ? <Body size={15} capped>{value}</Body> : null}
        </View>
        <Chevron />
      </View>
    </Card>
  );
}

// The mark (paths in tokens.ts, equal to assets/brand/pbs-mark-*.svg). The light tile has a night wave and a
// still-water line; the dark tile a linen wave and the door's line (dawn for God's Word and the front door,
// still water for Mindset).

export function Mark({ size = 32, door, tile }: { size?: number; door?: Door | null; tile?: 'light' | 'dark' }) {
  const c = usePalette();
  const dark = tile ? tile === 'dark' : c.dark;
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Rect width="64" height="64" rx="15" fill={dark ? night.bg : colors.light.bg} stroke={dark ? night.line : colors.light.line} strokeWidth={dark ? 2 : 1} />
      <Path d={MARK.wave} fill="none" stroke={dark ? night.ink : night.bg} strokeOpacity={dark ? 0.62 : 0.55} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={MARK.line} fill="none" stroke={dark ? doorLine(door) : colors.light.accent} strokeWidth={4.5} strokeLinecap="round" />
    </Svg>
  );
}

export function Logo({ door, label }: { door?: Door | null; label: string }) {
  const c = usePalette();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.logo}>
      <Mark size={32} door={door} />
      <Text style={{ fontFamily: fonts.serif, fontSize: 18, color: c.ink }}>{label}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  wrap: { paddingHorizontal: PAGE_PADDING, paddingTop: 12, paddingBottom: 32, maxWidth: PAGE_WIDTH, width: '100%', alignSelf: 'center', gap: 14 },
  footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, maxWidth: 520, width: '100%', alignSelf: 'center' },
  label: { fontFamily: fonts.mono, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36 },
  card: { borderRadius: 18, padding: 16, gap: 8 },
  pill: { minHeight: 52, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
  pillText: { fontFamily: fonts.strong, fontSize: 16, textAlign: 'center' },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  grow: { flex: 1, minWidth: 0, gap: 3 },
  stack: { flexDirection: 'column', alignItems: 'flex-start' },
  beside: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  under: { alignSelf: 'stretch', gap: 3 },
  t2: { fontFamily: fonts.serif, fontSize: 21, lineHeight: 27 },
  t3: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 23 },
});

/** What a card takes from the words inside it, both sides: its padding and its border. */
export const CARD_INSET = 2 * (styles.card.padding + 1);
