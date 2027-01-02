// The small-hours screen for "3 AM, back to sleep" (the rule is in hush.ts): night, one large calm button, one quiet
// line, and a way back to the usual screen. Nothing else bright or busy.
import { contentLanguage } from '../../i18n';
import { noTracking, NightStatusBar } from '../../ui';
import { useIsFocused, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatReference, parseReference } from '../../bible/core';
import { clock, inSmallHours } from '../../clock';
import { trackTitle, type Track } from '../../player/library';
import { dayKey } from '../../model';
import { useT } from '../../settings';
import { fonts, night } from '../../theme/tokens';

/**
 * Whether it is the small hours now, read again whenever the tab comes into view or the app comes back to the
 * front (waking the phone at 3 AM), so the button comes and goes without a timer running all night.
 */
export function useSmallHours(endsAt?: { hour: number; minute: number }): boolean {
  const focused = useIsFocused();
  const [hour, minute] = [endsAt?.hour, endsAt?.minute];
  const check = () => inSmallHours(clock.now(), hour === undefined || minute === undefined ? undefined : { hour, minute });
  const [small, setSmall] = useState(check);
  useEffect(() => { if (focused) setSmall(check()); }, [focused, hour, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => { if (next === 'active') setSmall(check()); });
    return () => subscription.remove();
  }, [hour, minute]); // eslint-disable-line react-hooks/exhaustive-deps
  return small;
}

/**
 * Whether the calm button is held back tonight. The audio list can land seconds after the tab opens, so once she has
 * touched the tab (or "Show everything") the screen is never swapped under her finger. VoiceOver presses send no
 * touch, so leaving the tab while the list was still loading holds it too.
 */
export function useHushHold(loading: boolean): [held: boolean, hold: () => void] {
  const [heldOn, setHeldOn] = useState<string | null>(null);
  const hold = () => setHeldOn(dayKey(clock.now()));
  const focused = useIsFocused();
  const was = useRef(focused);
  useEffect(() => {
    if (was.current && !focused && loading) hold();
    was.current = focused;
  }, [focused]); // eslint-disable-line react-hooks/exhaustive-deps
  return [heldOn === dayKey(clock.now()), hold];
}

export function BackToSleep({ track, showAll, foot }: { track: Track; showAll: () => void; foot?: React.ReactNode }) {
  const t = useT('journey');
  const router = useRouter();
  const minutes = Math.max(1, Math.round(track.seconds / 60));
  const ref = track.scriptureRef && parseReference(track.scriptureRef);
  const detail = t('hush.detail', { minutes, ref: ref ? formatReference(ref, t.locale) : trackTitle(track, contentLanguage(t.locale)) });
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <NightStatusBar />
      <View style={styles.middle}>
        <Text style={[styles.label, noTracking(t('hush.label'))]}>{t('hush.label')}</Text>
        <Pressable accessibilityRole="button" accessibilityHint={detail} style={styles.button}
          onPress={() => router.push({ pathname: '/listen/[track]', params: { track: track.sha256, play: '1' } })}>
          <Text style={styles.buttonText}>{t('hush.play')}</Text>
        </Pressable>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      {foot}
      <Pressable accessibilityRole="button" onPress={showAll} style={styles.more}>
        <Text style={styles.moreText}>{t('hush.showAll')}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

// The dimmest surfaces the brand has: night ground, the raised night tone, no dawn colour, no filled colour.
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: night.bg, paddingHorizontal: 24 },
  middle: { flex: 1, justifyContent: 'center', gap: 18, width: '100%', maxWidth: 420, alignSelf: 'center' },
  label: { fontFamily: fonts.mono, color: night.muted, fontSize: 12, letterSpacing: 1.4, textTransform: 'uppercase', textAlign: 'center' },
  // The brand's one button on night (a pill, verb first with ›), drawn as an outline in night glow rather than a
  // filled glow pill: the largest thing on the screen, and still the dimmest.
  button: { minHeight: 88, borderRadius: 44, borderWidth: 1.5, borderColor: night.glow, backgroundColor: night.raised,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 12 },
  buttonText: { fontFamily: fonts.strong, color: night.glow, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  detail: { fontFamily: fonts.body, color: night.muted, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  more: { minHeight: 48, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 16, marginBottom: 12 },
  moreText: { fontFamily: fonts.body, color: night.muted, fontSize: 14 },
});
