// The two whispered sample stories ("Hear one now"). Their audio is rendered apart from the app, so a row is
// offered only once its file answers: an absent file, no audio host or no network shows nothing at all.
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import React, { useEffect, useRef, useState } from 'react';
import { Text } from '../ui/Text';
import { useT } from '../settings';
import { fonts } from '../theme/tokens';
import { Body, Card, Label, usePalette } from '../ui';
import { recordingSession } from './adapters';

export const SAMPLES = ['job', 'home'] as const;
export type SampleName = (typeof SAMPLES)[number];
/** The object key on the audio host, one file per sample and language. */
export const sampleFile = (which: SampleName, lang: 'en' | 'es') => `content/future-self/sample-${which}-${lang}.mp3`;
/** Where a sample plays from; null when no audio host is set. */
export type SampleUrl = (which: SampleName, lang: 'en' | 'es') => string | null;

export function StorySamples({ lang, url, fetcher = fetch }: { lang: 'en' | 'es'; url: SampleUrl; fetcher?: typeof fetch }) {
  const t = useT('journey');
  const c = usePalette();
  const [there, setThere] = useState<SampleName[]>([]);
  const [playing, setPlaying] = useState<SampleName | null>(null);
  const player = useRef<AudioPlayer | null>(null);
  const stop = () => { player.current?.pause(); player.current?.remove(); player.current = null; };
  useEffect(() => stop, []);
  useEffect(() => {
    let live = true;
    void Promise.all(SAMPLES.map(async which => {
      const at = url(which, lang);
      if (!at) return null;
      try { return (await fetcher(at, { method: 'HEAD' })).ok ? which : null; } catch { return null; }
    })).then(found => { if (live) setThere(found.filter((w): w is SampleName => !!w)); });
    return () => { live = false; };
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  async function toggle(which: SampleName) {
    const same = playing === which;
    stop();
    setPlaying(null);
    const at = url(which, lang);
    if (same || !at) return;
    // The app's sound settings first, so the silent switch does not mute it.
    await recordingSession(false).catch(() => undefined);
    const current = createAudioPlayer({ uri: at });
    player.current = current;
    current.addListener('playbackStatusUpdate', status => { if (status.didJustFinish && player.current === current) { stop(); setPlaying(null); } });
    current.play();
    setPlaying(which);
  }

  if (!there.length) return null;
  return <>
    <Label>{t('ownNight.story.samples')}</Label>
    {there.map(which => <Card key={which} role="button" selected={playing === which}
      label={`${t(`ownNight.story.sample.${which}`)}. ${t('ownNight.story.sample.label')}`} onPress={() => void toggle(which)} style={{ minHeight: 52, gap: 2 }}>
      <Text style={{ color: c.ink, fontFamily: fonts.strong, fontSize: 16 }}>{`${playing === which ? '■' : '▶'}  ${t(`ownNight.story.sample.${which}`)}`}</Text>
      <Body size={14}>{t('ownNight.story.sample.label')}</Body>
    </Card>)}
  </>;
}
