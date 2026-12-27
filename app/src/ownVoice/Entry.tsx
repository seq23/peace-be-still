// Her recordings on Nights. A plan shows the card; without one it shows only while recordings are still on the phone.
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { declarations } from '../ownNight/adapters';
import { useCanUse } from '../purchases/provider';
import { useSettings, useT } from '../settings';
import { Body, Card, Chevron, styles } from '../ui';
import { showsOwnVoice } from './gate';

function Way() {
  const t = useT('journey');
  const canUse = useCanUse();
  const router = useRouter();
  const [has, setHas] = useState(false);
  const paid = canUse('ownNight');
  useFocusEffect(useCallback(() => {
    let live = true;
    // A list that cannot be read still shows the way in: the screen behind it says so.
    void declarations.list().then(list => { if (live) setHas(!list || list.length > 0); });
    return () => { live = false; };
  }, []));
  if (!paid && !has) return null;
  return <Card onPress={() => router.push('/own-voice')} label={t('ownVoice.title')}>
    <View style={styles.row}>
      <View style={[styles.grow, { gap: 4 }]}>
        <Body capped muted={false}>{t('ownVoice.title')}</Body>
        {paid && <Body capped size={14}>{t('ownVoice.cardNote')}</Body>}
      </View>
      <Chevron />
    </View>
  </Card>;
}

export function OwnVoiceEntry() {
  const { settings } = useSettings();
  return showsOwnVoice(settings) ? <Way /> : null;
}
