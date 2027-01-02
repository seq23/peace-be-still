// The screen any night plays on (a saved night, or her recorded declarations): always on night, the screen dims,
// one pill starts and stops it, a pause waits for her tap. It is a sleep session through the one gate.
import { useIsFocused } from 'expo-router';
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../ui/Text';
import { canUse } from '../gates';
import { noTracking, NightStatusBar } from '../ui';
import { expoBrightness } from '../player/adapters';
import { createDimmer } from '../player/dimmer';
import { usePlayer } from '../player/usePlayer';
import { usePurchases } from '../purchases/provider';
import { isListenPreview } from '../screens/listen/preview';
import { sleepUsage, useSleepNights } from '../screens/listen/nights';
import { useSettings, useT } from '../settings';
import { fonts, night as colors } from '../theme/tokens';
import type { OwnNightMinutes } from './limits';
import type { Night } from './night';
import { rulesAge } from '../model';

const CLOCKS = { en: 'en-US', es: 'es-MX', ko: 'ko-KR', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' } as const;

type Props = {
  runner: Night; minutes: OwnNightMinutes; close: () => void;
  tag?: string; title: string; meta: string;
  /** What is on the screen while it plays. */
  children?: React.ReactNode;
  /** Said before it starts. */
  readyText: string;
  /** Said while it plays, when the usual "until this time, the voice grows quieter" is not what happens. */
  playingText?: string;
  /** The recording is gone: said instead of the night's state, and the night does not start. */
  missing: string | null;
};

export function NightScreen({ runner, minutes, close, tag, title, meta, children, readyText, playingText, missing }: Props) {
  const t = useT('journey');
  const { settings } = useSettings();
  const { paid, known } = usePurchases();
  const nights = useSleepNights(isListenPreview());
  const { player, state: library } = usePlayer();
  const state = useSyncExternalStore(runner.subscribe, runner.getState);
  const [dimmer] = useState(() => createDimmer(expoBrightness));
  const dimmed = useSyncExternalStore(dimmer.subscribe, () => dimmer.dimmed);
  const focused = useIsFocused();
  useEffect(() => { dimmer.setActive(focused && state.playing && !state.paused); }, [dimmer, focused, state.playing, state.paused]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', next => { if (next === 'active') runner.foreground(); });
    return () => { sub.remove(); runner.stop(); void dimmer.release(); };
  }, [runner, dimmer]);
  // The one sleep-session gate (paid: every night). Nothing is granted until the store and the night log have answered.
  const user = { paid, age: rulesAge(settings), ...sleepUsage(nights.log, new Date()) };
  const allowed = known && nights.ready && canUse('ownNight', user) && canUse('sleepSession', user);
  const endsAt = useMemo(() => state.endsAt ? new Intl.DateTimeFormat(CLOCKS[t.locale], { hour: 'numeric', minute: '2-digit' }).format(state.endsAt) : null, [state.endsAt, t.locale]);

  function toggle() {
    dimmer.touch();
    if (state.playing) { runner.stop(); return; }
    if (!allowed || missing) return;
    if (library.playing) void player.pause(); // one sound at a time
    runner.start(minutes);
    if (!paid) nights.record(new Date()); // a night is spent only by the free lane (never reached: paid only)
  }

  const blocked = !state.playing && (!allowed || !!missing);
  const keepGoing = () => { dimmer.touch(); if (library.playing) void player.pause(); runner.resume(); };

  return <SafeAreaView style={s.screen}>
    <NightStatusBar />
    <ScrollView contentContainerStyle={s.content} onTouchStart={() => dimmer.touch()}>
      <Pressable onPress={() => { runner.stop(); close(); }} accessibilityRole="button" style={s.control}>
        <Text style={s.link}>{t('listen.close')}</Text>
      </Pressable>
      <View style={s.heading}>
        {tag ? <Text style={[s.tag, noTracking(tag)]}>{tag}</Text> : null}
        <Text accessibilityRole="header" style={s.title}>{title}</Text>
        <Text style={s.note}>{meta}</Text>
      </View>
      {children}
      <Text accessibilityLiveRegion="polite" style={s.note}>
        {missing ? missing : state.paused ? t('ownNight.paused') : state.error === 'voice' ? t('ownNight.voiceFailed') : state.playing && endsAt ? playingText ?? t('ownNight.endsAt', { time: endsAt }) : state.finished ? t('ownNight.ended') : readyText}
      </Text>
      <Pressable onPress={state.paused ? keepGoing : toggle} disabled={blocked} accessibilityRole="button" accessibilityState={{ disabled: blocked }}
        style={[s.pill, blocked && { opacity: 0.55 }]}>
        <Text style={s.pillText}>{state.paused ? t('ownNight.keepGoing') : state.playing ? t('ownNight.stopNight') : t('ownNight.start')}</Text>
      </Pressable>
      {state.paused && <Pressable onPress={toggle} accessibilityRole="button" style={[s.control, { alignItems: 'center' }]}>
        <Text style={s.link}>{t('ownNight.stopNight')}</Text>
      </Pressable>}
    </ScrollView>
    {dimmed && <Pressable accessibilityRole="button" accessibilityLabel={t('listen.brighten')} onPress={() => dimmer.touch()} style={s.dim} />}
  </SafeAreaView>;
}

/** The words shown on a night screen. */
export function NightWords({ children }: { children: string }) {
  return <Text style={s.scene}>{children}</Text>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { width: '100%', maxWidth: 520, alignSelf: 'center', flexGrow: 1, padding: 24, gap: 22 },
  control: { minHeight: 44, justifyContent: 'center' },
  link: { color: colors.glow, fontFamily: fonts.strong, fontSize: 16 },
  heading: { gap: 6, marginTop: 34, alignItems: 'center' },
  tag: { fontFamily: fonts.mono, color: colors.muted, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.4, textAlign: 'center' },
  title: { fontFamily: fonts.serif, color: colors.ink, fontSize: 21, lineHeight: 27, textAlign: 'center' },
  note: { color: colors.muted, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  scene: { color: colors.ink, fontFamily: fonts.serif, fontSize: 21, lineHeight: 31, textAlign: 'center', marginVertical: 16 },
  pill: { minHeight: 52, borderRadius: 26, paddingHorizontal: 24, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.glow, marginTop: 'auto' },
  pillText: { color: colors.bg, fontFamily: fonts.strong, fontSize: 16 },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,26,34,0.88)' },
});
