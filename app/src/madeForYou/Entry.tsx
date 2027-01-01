import { useRouter } from 'expo-router';
import { rulesAge } from '../model';
import React from 'react';
import { View } from 'react-native';
import { useSettings, useT } from '../settings';
import { Body, Card, Chevron, styles } from '../ui';
import { madeForYouCopy } from './copy';
import { madeForYou } from './switch';

export function MadeForYouEntry() {
  const { settings } = useSettings();
  const { locale } = useT('journey');
  const router = useRouter();
  if (!madeForYou.offered || !settings.age || rulesAge(settings) === 'child') return null;
  return <Card onPress={() => router.push('/made-for-you')}>
    <View style={styles.row}>
      <View style={styles.grow}><Body capped muted={false}>{madeForYouCopy(locale)('title')}</Body></View>
      <Chevron />
    </View>
  </Card>;
}
