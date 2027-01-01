// The quiet way in, under "Mark as said". Adults only; a free adult is told it comes with a plan.
import { rulesAge } from '../model';
import React from 'react';
import { useCanUse } from '../purchases/provider';
import { useSettings, useT } from '../settings';
import { TextLink } from '../ui';
import { showsOwnVoice } from './gate';

export function OwnVoiceLink({ record, upgrade }: { record: () => void; upgrade: () => void }) {
  const t = useT('journey');
  const { settings } = useSettings();
  const canUse = useCanUse();
  if (!showsOwnVoice({ age: rulesAge(settings) })) return null;
  return canUse('ownNight')
    ? <TextLink onPress={record}>{t('ownVoice.link')}</TextLink>
    : <TextLink onPress={upgrade}>{t('ownVoice.offer')}</TextLink>;
}
