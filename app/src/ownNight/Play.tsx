// A saved night playing: her moment said softly over the quiet bed with long gaps, quieter each time, then the bed
// fades out at the chosen length. The screen itself is PlayScreen.tsx.
import React, { useState } from 'react';
import { markFirstValue } from '../reminders';
import { useT } from '../settings';
import { bedOutput, phoneVoice, recordingExists, recordingVoice } from './adapters';
import { STORY_RECORDING_MAX_SECONDS } from './limits';
import { createNight, spokenSeconds, type Night } from './night';
import { NightScreen, NightWords } from './PlayScreen';
import type { SavedNight } from './saved';

export function OwnNightPlay({ night, close, make = makeNight }: { night: SavedNight; close: () => void; make?: (night: SavedNight, title: string, onFinish: () => void) => Night }) {
  const t = useT('journey');
  const story = night.form === 'story';
  const title = t(story ? 'ownNight.story.yours' : 'ownNight.player');
  const [runner] = useState(() => make(night, title, () => void markFirstValue()));
  // Her recording is looked for before the night is offered: a file that is gone is said, never skipped over.
  const [missing] = useState(() => night.voice === 'mine' && !!night.recording && !recordingExists(night.recording));
  const voiceLabel = t(night.voice === 'mine' ? 'ownNight.myVoiceLabel' : 'ownNight.phoneVoiceLabel');
  // A story is told once in her own recording: its length is the recording's, and it is always the written-with-AI one.
  return <NightScreen runner={runner} minutes={night.minutes} close={close} tag={t('journey.livingInTheEnd.name')} title={title}
    meta={story ? t('ownNight.story.aiLabel') : [t('listen.minutes', { minutes: night.minutes }), voiceLabel, ...(night.ai ? [t('ownNight.aiLabel')] : [])].join(' · ')}
    readyText={story ? t('ownNight.story.player.note') : t('ownNight.ready', { minutes: night.minutes })} playingText={story ? t('ownNight.story.player.note') : undefined}
    missing={missing ? t('ownNight.recordingMissing') : null}>
    <NightWords>{night.scene}</NightWords>
  </NightScreen>;
}

function makeNight(night: SavedNight, title: string, onFinish: () => void): Night {
  const mine = night.voice === 'mine' && !!night.recording;
  return createNight({
    bed: bedOutput(title),
    voice: mine ? recordingVoice(night.recording!, false, night.form === 'story' ? STORY_RECORDING_MAX_SECONDS : undefined) : phoneVoice(night.scene, night.lang),
    sayS: mine ? night.recordingSeconds ?? 20 : spokenSeconds(night.scene),
    onFinish,
    once: night.form === 'story',
  });
}
