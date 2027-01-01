// The way in to "Write your own night": 18 and over only (a teen or child never sees it at all), on the Mindset door.
// A free adult sees it marked for a paid plan; the screen behind it explains and offers the existing price screen.
import type { Key } from '../i18n';
import { mayWriteOwnNight } from '../model';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useCanUse } from '../purchases/provider';
import { useSettings, useT } from '../settings';
import { Body, Card, Chevron, Label, styles } from '../ui';
import { canRecord, ownNightSupported, savedNights } from './adapters';
import { isOwnNightPreview } from './api';
import { futureSelf } from './storySwitch';

/** Who is shown the entry at all: adults on the Mindset door, on a binary that has the phone voice and microphone question. */
// Korean and Chinese phones never see it in 1.0.1: the moment is written and read in English or Spanish only
// (store/review notes say so). The route redirects on the same check.
export const showsOwnNight = (settings: { age: string | null; door: string | null; language?: string; saidTeen?: boolean }) =>
  mayWriteOwnNight(settings) && ownNightSupported();

/** "Hear from your future self": off until its switch is on. A story is only ever read in her own voice, so a
 *  phone that cannot record (Android today) is not offered it. */
export const showsStory = (settings: Parameters<typeof showsOwnNight>[0]) =>
  futureSelf.offered && showsOwnNight(settings) && (canRecord() || isOwnNightPreview());

/** A change of door or language hides the way in: say where the saved nights are, so they do not look lost.
 *  A list that cannot be read says nothing. */
function KeptNights() {
  const t = useT('journey');
  const [kept, setKept] = useState(false);
  useEffect(() => { let live = true; void savedNights.list().then(list => { if (live) setKept(!!list?.length); }, () => undefined); return () => { live = false; }; }, []);
  return kept ? <Body capped size={14}>{t('ownNight.kept')}</Body> : null;
}

export function OwnNightEntry() {
  const { settings } = useSettings();
  const t = useT('journey');
  const canUse = useCanUse();
  const router = useRouter();
  if (!showsOwnNight(settings)) return settings.age === 'adult' ? <KeptNights /> : null;
  const open = canUse('ownNight');
  const card = (title: Key, entry: Key, to: '/own-night' | '/own-night?form=story') => <Card onPress={() => router.push(to)} label={`${t(title)}${open ? '' : `, ${t('ownNight.paidLabel')}`}`}>
    <View style={styles.row}>
      <View style={[styles.grow, { gap: 4 }]}>
        {!open && <Label>{t('ownNight.paidLabel')}</Label>}
        <Body capped muted={false}>{t(title)}</Body>
        <Body capped size={14}>{t(entry)}</Body>
      </View>
      <Chevron />
    </View>
  </Card>;
  return <>
    {showsStory(settings) && card('ownNight.story.title', 'ownNight.story.entry', '/own-night?form=story')}
    {card('ownNight.title', 'ownNight.entry', '/own-night')}
  </>;
}
