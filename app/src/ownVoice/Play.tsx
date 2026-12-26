// "Start the night" from her recordings: they play in turn over the same quiet bed, with the same gaps, levels and
// fade as a saved night (ownNight/night.ts), each one eased in and out.
import React, { useState } from 'react';
import { bedOutput, recordingExists, recordingVoice } from '../ownNight/adapters';
import type { OwnNightMinutes } from '../ownNight/limits';
import { createNight, type Night } from '../ownNight/night';
import { NightScreen } from '../ownNight/PlayScreen';
import { markFirstValue } from '../reminders';
import { useT } from '../settings';
import { Body } from '../ui';
import type { Declaration } from './declarations';
import { rotationVoice } from './rotation';

type Make = (rows: Declaration[], title: string, onFinish: () => void) => Night;

export function DeclarationPlay({ list, minutes, close, make = makeDeclarationNight }: { list: Declaration[]; minutes: OwnNightMinutes; close: () => void; make?: Make }) {
  const t = useT('journey');
  // Looked for before the night is offered: a recording that is gone is said, never skipped over in silence.
  const [found] = useState(() => list.filter(row => recordingExists(row.recording)));
  const [runner] = useState(() => make(found, t('ownVoice.title'), () => void markFirstValue()));
  return <NightScreen runner={runner} minutes={minutes} close={close} title={t('ownVoice.title')} meta={t('listen.minutes', { minutes })}
    readyText={t('ownVoice.playerNote', { minutes })} missing={found.length ? null : t('ownNight.recordingMissing')}>
    {found.length && found.length < list.length ? <Body muted={false}>{t('ownVoice.someMissing')}</Body> : null}
  </NightScreen>;
}

export function makeDeclarationNight(rows: Declaration[], title: string, onFinish: () => void): Night {
  return createNight({
    bed: bedOutput(title),
    voice: rotationVoice(rows.map(row => recordingVoice(row.recording, true))),
    // The longest one decides when the last saying may start, so none is cut off by the bed's fade.
    sayS: Math.max(0, ...rows.map(row => row.seconds)),
    onFinish,
  });
}
