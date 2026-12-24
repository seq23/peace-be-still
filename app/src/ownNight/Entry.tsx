// The way in to "Write your own night": 18 and over only (a teen or child never sees it at all), on the Mindset door.
// A free adult sees it marked for a paid plan; the screen behind it explains and offers the existing price screen.
import { mayWriteOwnNight } from '../model';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useCanUse } from '../purchases/provider';
import { useSettings, useT } from '../settings';
import { Body, Card, Chevron, Label, styles } from '../ui';
import { ownNightSupported, savedNights } from './adapters';

/** Who is shown the entry at all: adults on the Mindset door, on a binary that has the phone voice and microphone question. */
// Korean and Chinese phones never see it in 1.0.1: the moment is written and read in English or Spanish only
// (store/review notes say so). The route redirects on the same check.
export const showsOwnNight = (settings: { age: string | null; door: string | null; language?: string }) =>
  mayWriteOwnNight(settings) && ownNightSupported();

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
  return <Card onPress={() => router.push('/own-night')} label={`${t('ownNight.title')}${open ? '' : `, ${t('ownNight.paidLabel')}`}`}>
    <View style={styles.row}>
      <View style={[styles.grow, { gap: 4 }]}>
        {!open && <Label>{t('ownNight.paidLabel')}</Label>}
        <Body capped muted={false}>{t('ownNight.title')}</Body>
        <Body capped size={14}>{t('ownNight.entry')}</Body>
      </View>
      <Chevron />
    </View>
  </Card>;
}
