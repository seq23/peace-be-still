// "My voice": she records her moment on the phone (iPhone only; never uploaded). The web preview has no
// microphone, so it offers the marked TEST recording instead; a store build never has that file or that button.
import { RecordingPresets, requestRecordingPermissionsAsync, useAudioRecorder } from 'expo-audio';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { Text } from '../ui/Text';
import { useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, TextLink, styles, usePalette } from '../ui';
import { canRecord, dropCapture, keepRecording, lowOnSpace, previewRecording, recordingExists, recordingSession, recordingVoice } from './adapters';
import { RECORDING_MAX_SECONDS } from './limits';

/** How often the screen asks the recorder whether it is still recording. */
export const RECORDER_POLL_MS = 500;
/** Shorter than this is nothing: the recording already kept stays. */
const MIN_KEPT_MS = 500;
/** Nothing louder than this was picked up (dBFS, 0 is the loudest), so she is told to play it back. */
const QUIET_DB = -45;
// Metering is what lets the screen say a recording came out very quiet.
const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true };
/** Words shown under the recorder after a try; a too-short or quiet one is not called a failure. */
const NOTES = { stopped: 'ownNight.recordingStopped', quiet: 'ownNight.recordQuiet' } as const;
const PROBLEMS = { denied: 'ownNight.micDenied', failed: 'ownNight.recordFailed', short: 'ownNight.recordShort', full: 'ownNight.phoneFull' } as const;

type Props = { nightId: string; lang: 'en' | 'es'; recording?: string; onRecorded: (uri: string, seconds: number, interrupted?: boolean) => void;
  /** Told while the microphone is on, so the night is not saved without what she is saying. */
  onBusy?: (recording: boolean) => void };

export function Recorder(props: Props) {
  return canRecord() ? <PhoneRecorder {...props} /> : <PreviewRecorder {...props} />;
}

function PreviewRecorder({ lang, recording, onRecorded }: Props) {
  const t = useT('journey');
  const test = previewRecording(lang);
  if (!test) return null;
  return <View style={{ gap: 6 }}>
    {recording ? <Body muted={false}>{t('ownNight.recorded')}</Body> : null}
    <TextLink onPress={() => onRecorded(test.uri, test.seconds)}>{t('ownNight.testRecording')}</TextLink>
    {recording ? <PlayBack uri={recording} /> : null}
  </View>;
}

/** One take at a time on the phone's microphone, however it ends: stopped, the limit, a call, the app left. `keep`
 *  moves the finished file where it stays. The saved-night recorder and the declaration screen share it. */
export function useTake(keep: (uri: string) => string, onRecorded: Props['onRecorded'], onBusy?: Props['onBusy'], maxSeconds: number = RECORDING_MAX_SECONDS) {
  const recorder = useAudioRecorder(OPTIONS);
  const [state, setState] = useState<'idle' | 'recording' | keyof typeof NOTES | keyof typeof PROBLEMS>('idle');
  const loudest = useRef<number | null>(null);
  const hear = (db?: number) => { if (typeof db === 'number') loudest.current = Math.max(loudest.current ?? db, db); };
  const active = useRef(false);
  const starting = useRef(false);
  const mounted = useRef(true);
  const timers = useRef<{ limit?: ReturnType<typeof setTimeout>; poll?: ReturnType<typeof setInterval> }>({});
  const startedAt = useRef(0);
  /** The recorder's file in the cache, until its audio is kept: read early, a released recorder cannot say. */
  const captured = useRef<string | null>(null);
  useEffect(() => {
    onBusy?.(state === 'recording');
    return () => onBusy?.(false);
  }, [state, onBusy]);
  const clearTimers = () => { clearTimeout(timers.current.limit); clearInterval(timers.current.poll); };

  async function start() {
    if (starting.current || active.current) return;
    starting.current = true;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) { setState('denied'); return; }
      if (lowOnSpace()) { setState('full'); return; }
      await recordingSession(true);
      await recorder.prepareToRecordAsync();
      captured.current = recorder.uri;
      if (!mounted.current) { dropCapture(captured.current); await recordingSession(false); return; }
      recorder.record();
      loudest.current = null;
      startedAt.current = Date.now();
      active.current = true;
      setState('recording');
      timers.current = {
        limit: setTimeout(() => void finish.current(false), maxSeconds * 1000),
        // A call or another app stops the recorder without telling the screen.
        poll: setInterval(() => {
          const status = recorder.getStatus();
          if (!status.isRecording) void finish.current(true); else hear(status.metering);
        }, RECORDER_POLL_MS),
      };
    } catch {
      dropCapture(captured.current);
      setState(lowOnSpace() ? 'full' : 'failed');
      await recordingSession(false).catch(() => undefined);
    } finally {
      starting.current = false;
    }
  }
  /** Ends the recording once, however it ended, and keeps what was captured. */
  async function stop(interrupted: boolean) {
    if (!active.current) return;
    active.current = false;
    clearTimers();
    try {
      // Read before stopping: a stopped recorder says zero.
      // A recorder that reports nothing after an interruption is timed by the clock instead.
      const status = recorder.getStatus();
      hear(status.metering);
      const ms = status.durationMillis || Date.now() - startedAt.current;
      await recorder.stop();
      const uri = recorder.uri;
      if (ms < MIN_KEPT_MS) { dropCapture(captured.current); setState('short'); return; }
      if (!uri) throw new Error('NO_RECORDING');
      onRecorded(keep(uri), Math.min(Math.max(1, Math.round(ms / 1000)), maxSeconds), interrupted);
      setState(interrupted ? 'stopped' : loudest.current !== null && loudest.current < QUIET_DB ? 'quiet' : 'idle');
    } catch {
      dropCapture(captured.current);
      setState(lowOnSpace() ? 'full' : 'failed');
    } finally {
      await recordingSession(false).catch(() => undefined);
    }
  }
  // Timers and the app going away call the newest one.
  const finish = useRef(stop);
  finish.current = stop;
  useEffect(() => {
    mounted.current = true;
    // In the background the phone pauses the recorder and would start it again on return: end it here instead.
    const sub = AppState.addEventListener('change', next => { if (next === 'background') void finish.current(true); });
    return () => {
      sub.remove();
      mounted.current = false;
      clearTimers();
      if (!active.current) return;
      // Left the screen while recording: the microphone is let go and nothing is kept, as the screen said.
      active.current = false;
      try { void recorder.stop().catch(() => undefined).then(() => dropCapture(captured.current)); } catch { dropCapture(captured.current); }
      void recordingSession(false).catch(() => undefined);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { state, start, stop: () => void finish.current(false) };
}

function PhoneRecorder({ nightId, recording, onRecorded, onBusy }: Props) {
  const t = useT('journey');
  const c = usePalette();
  const { state, start, stop } = useTake(uri => keepRecording(uri, nightId), onRecorded, onBusy);

  return <View style={{ gap: 6 }}>
    {state === 'recording' ? <>
      <Text accessibilityLiveRegion="polite" style={{ color: c.ink, fontFamily: fonts.body, fontSize: 16 }}>{t('ownNight.recording')}</Text>
      <Body size={14}>{t('ownNight.leaveDrops')}</Body>
      <TextLink onPress={stop}>{t('ownNight.stop')}</TextLink>
    </> : <View style={[styles.row, { flexWrap: 'wrap' }]}>
      <TextLink onPress={() => void start()}>{t(recording ? 'ownNight.recordAgain' : 'ownNight.record')}</TextLink>
      {recording ? <PlayBack uri={recording} /> : null}
    </View>}
    {state === 'stopped' || state === 'quiet' ? <Text accessibilityLiveRegion="polite" style={{ color: c.ink, fontFamily: fonts.body, fontSize: 16 }}>{t(NOTES[state])}</Text> : null}
    {recording && state !== 'recording' ? <Body size={14}>{t(recordingExists(recording) ? 'ownNight.recordingNote' : 'ownNight.recordingMissing')}</Body> : null}
    {state === 'denied' || state === 'failed' || state === 'short' || state === 'full'
      ? <Text accessibilityRole="alert" style={{ color: c.wine, fontFamily: fonts.body }}>{t(PROBLEMS[state])}</Text> : null}
    {state === 'denied' ? <TextLink onPress={() => void Linking.openSettings()}>{t('reminder.settings.openPhone')}</TextLink> : null}
  </View>;
}

/** Plays a recording through once; a missing or unplayable one is said, never silent. */
export function PlayBack({ uri, maxSeconds, color }: { uri: string; maxSeconds?: number; color?: string }) {
  const t = useT('journey');
  const c = usePalette();
  const voice = useRef<ReturnType<typeof recordingVoice> | null>(null);
  const [problem, setProblem] = useState<'ownNight.recordingMissing' | 'ownNight.playFailed' | null>(null);
  useEffect(() => () => voice.current?.stop(), []);
  async function play() {
    voice.current?.stop();
    setProblem(null);
    if (!recordingExists(uri)) { setProblem('ownNight.recordingMissing'); return; }
    // The app's sound settings first, so the silent switch does not mute it.
    await recordingSession(false).catch(() => undefined);
    const current = recordingVoice(uri, false, maxSeconds);
    voice.current = current;
    await current.say(1).catch(() => setProblem('ownNight.playFailed'));
  }
  return <>
    <TextLink color={color} onPress={() => void play()}>{t('ownNight.playBack')}</TextLink>
    {problem ? <Text accessibilityRole="alert" style={{ color: color ?? c.wine, fontFamily: fonts.body }}>{t(problem)}</Text> : null}
  </>;
}
